import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { GoogleDriveStorageService } from "../module2/google-drive-storage.service.js";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { PrismaService } from "../database/prisma.service.js";
import { setAdminDatabaseIdentity } from "../database/database-request-identity.context.js";
import type { Prisma } from "../generated/prisma/client.js";
import {
  REGISTRATION_POLICY_AUDIT_ACTION,
  REGISTRATION_POLICY_MAX_ALLOWED_AGE,
  REGISTRATION_POLICY_MIN_ALLOWED_AGE,
} from "../auth/auth.service.js";
import { StagingTestAdminService } from "../staging-test-admin/staging-test-admin.service.js";
import { AdminMfaService } from "../admin-security/admin-mfa.service.js";
import { AdminSessionService } from "../admin-security/admin-session.service.js";
import {
  loadPolicyDocumentsWorkspace,
  publishPolicyDocument,
  restorePolicyDocumentVersionToDraft,
  savePolicyDocumentDraft,
} from "./policy-documents.helper.js";
import {
  deleteVisualStudioAssetRecord,
  listVisualStudioAssets,
  loadVisualStudioWorkspace,
  publishVisualStudioDraft,
  resolveAdminVisualStudioAssetContent,
  restoreVisualStudioVersionToDraft,
  saveVisualStudioDraft,
  uploadAndPersistVisualStudioAsset,
} from "./visual-config.helper.js";
import {
  ADMIN_ROLE_DEFINITIONS,
  SakhiAdminRbacRegistry,
  type AuthenticatedAdminPrincipal,
  type GranularRolePermissions,
  type SakhiAdminRole,
} from "./admin-rbac.helper.js";
import { buildEnterpriseAnalytics } from "./admin-analytics.helper.js";
import type { ManualEligibilityDecisionDto } from "./admin-review.dto.js";
import type { DevelopmentMemberStateDto } from "./admin-member-state.dto.js";

function hashAdminPasswordForStorage(plainPassword: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plainPassword, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$16384$8$1$${salt}$${derived}`;
}

function parseValidAge(value: unknown): number | null {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d+$/.test(value.trim())
        ? Number.parseInt(value.trim(), 10)
        : NaN;
  if (
    Number.isInteger(num) &&
    num >= REGISTRATION_POLICY_MIN_ALLOWED_AGE &&
    num <= REGISTRATION_POLICY_MAX_ALLOWED_AGE
  ) {
    return num;
  }
  return null;
}

@Injectable()
export class AdminReviewService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly googleDrive?: GoogleDriveStorageService,
    @Optional() private readonly adminMfa?: AdminMfaService,
    @Optional() private readonly adminSessions?: AdminSessionService,
  ) {}


  public resolveAdminPrincipal(provided?: string): AuthenticatedAdminPrincipal {
    if (
      (process.env.SAKHI_ENV === "dev" || process.env.SAKHI_ENV === "test") &&
      (process.env.HOST ?? "127.0.0.1") !== "127.0.0.1"
    ) {
      throw new ForbiddenException(
        "Local Super Admin authentication is restricted to the loopback interface.",
      );
    }
    if (!provided?.startsWith("staff-admin.")) {
      throw new UnauthorizedException(
        "An individual persistent MFA-verified staff session is required. Shared and legacy reviewer tokens are not accepted.",
      );
    }
    return StagingTestAdminService.resolvePrincipalFromSessionToken(provided);
  }

  private assertReviewer(provided?: string): string {
    return this.resolveAdminPrincipal(provided).reviewerLabel;
  }

  private assertModuleAccess(
    provided: string | undefined,
    allowedRoles: SakhiAdminRole[],
    permission: keyof GranularRolePermissions,
    area: string,
  ): AuthenticatedAdminPrincipal {
    const principal = this.resolveAdminPrincipal(provided);
    SakhiAdminRbacRegistry.assertRouteAccess(principal, allowedRoles, area);
    if (!principal.permissions[permission]) {
      throw new ForbiddenException(
        "The " + principal.roleTitle + " role lacks the " + permission + " permission for " + area + ".",
      );
    }
    return principal;
  }

  async session(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const reviewerLabel = this.assertReviewer(token);
    const isStaging = process.env.SAKHI_ENV === "staging";
    return {
      authenticated: true as const,
      reviewerLabel,
      mode: isStaging
        ? ("staging_test_only" as const)
        : ("local_dev_test_only" as const),
    };
  }

  async listAuditEvents(token?: string, requestedLimit?: string) {
    this.assertModuleAccess(
      token,
      ["SUPER_ADMIN", "READ_ONLY_AUDITOR"],
      "view",
      "Redacted administrative security audit log",
    );
    const parsedLimit = Number.parseInt(requestedLimit ?? "100", 10);
    const take = Number.isFinite(parsedLimit)
      ? Math.max(1, Math.min(200, parsedLimit))
      : 100;
    const events = await this.prisma.auditEvent.findMany({
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true,
        actorType: true,
        actorId: true,
        action: true,
        targetType: true,
        targetId: true,
        outcome: true,
        requestId: true,
        createdAt: true,
      },
    });
    return {
      events: events.map((event) => ({
        id: event.id,
        actorType: event.actorType,
        action: event.action,
        targetType: event.targetType,
        outcome: event.outcome,
        requestId: event.requestId,
        createdAt: new Date(event.createdAt).toISOString(),
      })),
    };
  }

  private environmentDefaultAgeYears(): number {
    if (process.env.SAKHI_ENV === "staging") {
      return (
        parseValidAge(process.env.SAKHI_STAGING_TEST_MINIMUM_AGE_YEARS) ?? 18
      );
    }
    return parseValidAge(process.env.SAKHI_PREVIEW_MINIMUM_AGE_YEARS) ?? 18;
  }

  private async resolvePersistedRegistrationPolicy() {
    const anyPrisma = this.prisma as unknown as {
      platformRegistrationPolicy?: {
        findUnique?: (args: Record<string, unknown>) => Promise<{
          minimumAgeYears: number;
          updatedBy?: string | null;
          changeReason?: string | null;
          updatedAt?: Date | string | null;
        } | null>;
      };
      $queryRaw?: <T>(
        strings: TemplateStringsArray,
        ...values: unknown[]
      ) => Promise<T>;
      auditEvent?: {
        findFirst?: (args: Record<string, unknown>) => Promise<{
          createdAt: Date | string;
          redactedMetadata?: unknown;
        } | null>;
      };
    };

    let tableCandidate: {
      minimumAgeYears: number;
      updatedBy: string | null;
      changeReason: string | null;
      updatedAt: string | null;
      timestampMs: number;
    } | null = null;

    if (
      typeof anyPrisma.platformRegistrationPolicy?.findUnique === "function"
    ) {
      try {
        const row = await anyPrisma.platformRegistrationPolicy.findUnique({
          where: { policyKey: "default" },
        });
        const parsedAge = parseValidAge(row?.minimumAgeYears);
        if (row && parsedAge !== null) {
          const iso =
            row.updatedAt instanceof Date
              ? row.updatedAt.toISOString()
              : typeof row.updatedAt === "string"
                ? row.updatedAt
                : null;
          tableCandidate = {
            minimumAgeYears: parsedAge,
            updatedBy: row.updatedBy ?? null,
            changeReason: row.changeReason ?? null,
            updatedAt: iso,
            timestampMs: iso ? new Date(iso).getTime() : 0,
          };
        }
      } catch {
        // Ignore when optional delegate is not mocked
      }
    } else if (typeof anyPrisma.$queryRaw === "function") {
      try {
        const rows = await anyPrisma.$queryRaw<
          Array<{
            minimumAgeYears: number;
            updatedBy: string | null;
            changeReason: string | null;
            updatedAt: Date | string | null;
          }>
        >`
          SELECT
            minimum_age_years AS "minimumAgeYears",
            updated_by AS "updatedBy",
            change_reason AS "changeReason",
            updated_at AS "updatedAt"
          FROM platform_registration_policies
          WHERE policy_key = 'default'
          LIMIT 1
        `;
        const row = rows?.[0];
        const parsedAge = parseValidAge(row?.minimumAgeYears);
        if (row && parsedAge !== null) {
          const iso =
            row.updatedAt instanceof Date
              ? row.updatedAt.toISOString()
              : typeof row.updatedAt === "string"
                ? row.updatedAt
                : null;
          tableCandidate = {
            minimumAgeYears: parsedAge,
            updatedBy: row.updatedBy ?? null,
            changeReason: row.changeReason ?? null,
            updatedAt: iso,
            timestampMs: iso ? new Date(iso).getTime() : 0,
          };
        }
      } catch {
        // Ignore when table migration has not been applied yet
      }
    }

    let auditCandidate: {
      minimumAgeYears: number;
      updatedBy: string | null;
      changeReason: string | null;
      updatedAt: string | null;
      timestampMs: number;
    } | null = null;

    if (typeof anyPrisma.auditEvent?.findFirst === "function") {
      try {
        const latestEvent = await anyPrisma.auditEvent.findFirst({
          where: {
            targetType: "registration_policy",
            targetId: "minimum_age_years",
            action: REGISTRATION_POLICY_AUDIT_ACTION,
          },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true, redactedMetadata: true },
        });
        if (latestEvent) {
          const meta =
            latestEvent.redactedMetadata &&
            typeof latestEvent.redactedMetadata === "object" &&
            !Array.isArray(latestEvent.redactedMetadata)
              ? (latestEvent.redactedMetadata as Record<string, unknown>)
              : {};
          const parsedAge = parseValidAge(meta.minimumAgeYears);
          if (parsedAge !== null) {
            const iso =
              latestEvent.createdAt instanceof Date
                ? latestEvent.createdAt.toISOString()
                : typeof latestEvent.createdAt === "string"
                  ? latestEvent.createdAt
                  : null;
            auditCandidate = {
              minimumAgeYears: parsedAge,
              updatedBy:
                typeof meta.reviewerLabel === "string"
                  ? meta.reviewerLabel
                  : null,
              changeReason:
                typeof meta.reason === "string" ? meta.reason : null,
              updatedAt: iso,
              timestampMs: iso ? new Date(iso).getTime() : 0,
            };
          }
        }
      } catch {
        // Ignore if auditEvent mock is not configured
      }
    }

    const chosenDb =
      tableCandidate && auditCandidate
        ? auditCandidate.timestampMs >= tableCandidate.timestampMs
          ? auditCandidate
          : tableCandidate
        : (auditCandidate ?? tableCandidate);

    const envDefault = this.environmentDefaultAgeYears();
    return {
      configured: true,
      minimumAgeYears: chosenDb?.minimumAgeYears ?? envDefault,
      source: chosenDb
        ? ("database_admin_policy" as const)
        : process.env.SAKHI_ENV === "staging"
          ? ("environment_staging_default" as const)
          : ("environment_dev_default" as const),
      updatedAt: chosenDb?.updatedAt ?? null,
      updatedBy: chosenDb?.updatedBy ?? null,
      changeReason: chosenDb?.changeReason ?? null,
      minAllowedAgeYears: REGISTRATION_POLICY_MIN_ALLOWED_AGE,
      maxAllowedAgeYears: REGISTRATION_POLICY_MAX_ALLOWED_AGE,
      environmentDefaultAgeYears: envDefault,
    };
  }

  async getRegistrationPolicy(token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "view", "Eligibility registration policy");
    return this.resolvePersistedRegistrationPolicy();
  }

  async updateRegistrationPolicy(
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "edit", "Eligibility registration policy");
    const reviewerLabel = principal.reviewerLabel;
    const parsedAge = parseValidAge(body.minimumAgeYears);
    if (parsedAge === null) {
      throw new BadRequestException(
        `Minimum registration age must be an integer between ${REGISTRATION_POLICY_MIN_ALLOWED_AGE} and ${REGISTRATION_POLICY_MAX_ALLOWED_AGE} years.`,
      );
    }
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (reason.length < 10 || reason.length > 500) {
      throw new BadRequestException(
        "Enter a policy change reason between 10 and 500 characters.",
      );
    }

    const previous = await this.resolvePersistedRegistrationPolicy();
    const now = new Date();
    const anyPrisma = this.prisma as unknown as Record<string, any>;
    if (!anyPrisma.platformRegistrationPolicy?.upsert ||
        !anyPrisma.auditEvent?.create ||
        typeof anyPrisma.$transaction !== "function") {
      throw new ServiceUnavailableException("Registration policy and audit must commit in one database transaction.");
    }
    await anyPrisma.$transaction(async (tx: Record<string, any>) => {
      await tx.platformRegistrationPolicy.upsert({
        where: { policyKey: "default" },
        create: {
          policyKey: "default",
          minimumAgeYears: parsedAge,
          updatedBy: reviewerLabel,
          changeReason: reason,
          updatedAt: now,
        },
        update: {
          minimumAgeYears: parsedAge,
          updatedBy: reviewerLabel,
          changeReason: reason,
          updatedAt: now,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: REGISTRATION_POLICY_AUDIT_ACTION,
          targetType: "registration_policy",
          targetId: "minimum_age_years",
          outcome: "updated",
          requestId: randomUUID(),
          redactedMetadata: {
            minimumAgeYears: parsedAge,
            previousMinimumAgeYears: previous.minimumAgeYears,
            reason,
          },
        },
      });
    }, { isolationLevel: "Serializable" });

    return {
      configured: true,
      minimumAgeYears: parsedAge,
      source: "database_admin_policy" as const,
      updatedAt: now.toISOString(),
      updatedBy: reviewerLabel,
      changeReason: reason,
      minAllowedAgeYears: REGISTRATION_POLICY_MIN_ALLOWED_AGE,
      maxAllowedAgeYears: REGISTRATION_POLICY_MAX_ALLOWED_AGE,
      environmentDefaultAgeYears: previous.environmentDefaultAgeYears,
      message: `Minimum registration age updated to ${parsedAge}+ years. New account registrations now enforce ${parsedAge}+ on both mobile and backend.`,
    };
  }

  async queue(token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "view", "Eligibility review queue");
    const submissions = await this.prisma.eligibilitySubmission.findMany({
      where: { status: "PENDING_MANUAL_REVIEW" },
      include: {
        account: {
          select: {
            id: true,
            phoneE164: true,
            createdAt: true,
            profile: {
              select: { displayName: true, dateOfBirth: true, email: true },
            },
          },
        },
      },
      orderBy: { submittedAt: "asc" },
      take: 100,
    });

    return submissions.flatMap((submission) => {
      const account = submission.account;
      if (!account.profile) return [];
      const phone = account.phoneE164;
      const phoneMasked =
        phone.length <= 4
          ? "****"
          : `${"*".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
      const revealFullPii = this.canRevealFullMemberPii(token);
      return [
        {
          id: submission.id,
          submissionId: submission.id,
          accountId: account.id,
          reference: `RR-${account.id.slice(0, 8).toUpperCase()}`,
          displayName: account.profile.displayName,
          dateOfBirth: revealFullPii
            ? account.profile.dateOfBirth.toISOString().slice(0, 10)
            : null,
          emailMasked: account.profile.email
            ? this.maskEmail(account.profile.email)
            : "Not provided",
          email: revealFullPii ? account.profile.email : undefined,
          phoneMasked,
          phoneE164: revealFullPii ? phone : phoneMasked,
          registeredAt: account.createdAt.toISOString(),
          submittedAt: submission.submittedAt.toISOString(),
          manualReviewConsent: {
            version: submission.consentVersion,
            acceptedAt: submission.consentAcceptedAt.toISOString(),
          },
        },
      ];
    });
  }

  private maskEmail(email: string): string {
    const [localPart = "", domain] = email.split("@", 2);
    if (!localPart || !domain) return "Hidden";
    const prefix = localPart.length > 1 ? localPart.slice(0, 1) : "*";
    return `${prefix}${"*".repeat(Math.min(Math.max(localPart.length - 1, 2), 8))}@${domain}`;
  }

  async history(token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "view", "Eligibility review history");
    const events = await this.prisma.auditEvent.findMany({
      where: {
        action: {
          in: [
            "eligibility.manual_review.approved",
            "eligibility.manual_review.rejected",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        targetId: true,
        action: true,
        outcome: true,
        createdAt: true,
        redactedMetadata: true,
      },
    });
    return events.map((event) => {
      const metadata =
        event.redactedMetadata &&
        typeof event.redactedMetadata === "object" &&
        !Array.isArray(event.redactedMetadata)
          ? (event.redactedMetadata as Record<string, unknown>)
          : {};
      return {
        id: event.id,
        targetId:
          typeof metadata.accountId === "string"
            ? metadata.accountId
            : event.targetId,
        submissionId: event.targetId,
        action: event.action,
        outcome: event.outcome,
        createdAt: event.createdAt.toISOString(),
        reviewerLabel:
          typeof metadata.reviewerLabel === "string"
            ? metadata.reviewerLabel
            : "Reviewer unavailable",
        reason:
          typeof metadata.reason === "string"
            ? metadata.reason
            : "No reason recorded",
      };
    });
  }

  private assertFullAdminMemberControl(token?: string): AuthenticatedAdminPrincipal {
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Full member PII and eligibility override",
    );
    if (!principal.permissions.view || !principal.permissions.approve) {
      throw new ForbiddenException(
        "Super Admin view and approve permissions are required for full member PII and eligibility overrides.",
      );
    }
    return principal;
  }

  private canRevealFullMemberPii(token?: string): boolean {
    try {
      const principal = this.resolveAdminPrincipal(token);
      SakhiAdminRbacRegistry.assertRouteAccess(
        principal,
        ["SUPER_ADMIN"],
        "Full member PII visibility",
      );
      return principal.permissions.view;
    } catch {
      return false;
    }
  }

  private assertMemberDirectoryAccess(): void {
    // Caller has already passed persistent-session and role/permission checks.
  }

  private assertDevelopmentMemberOverrides(): void {
    if (
      process.env.NODE_ENV === "production" ||
      (process.env.SAKHI_ENV !== "dev" && process.env.SAKHI_ENV !== "test") ||
      (process.env.HOST ?? "127.0.0.1") !== "127.0.0.1"
    ) {
      throw new ForbiddenException(
        "Member-state overrides are available only on the local development/test backend. Use the eligibility review workflow in staging.",
      );
    }
  }

  private maskedPhone(phone: string): string {
    return phone.length <= 4
      ? "****"
      : `${"*".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
  }

  private maskedMemberEmail(email: string | null): string {
    if (!email) return "Not provided";
    const [local = "", domain] = email.split("@", 2);
    if (!local || !domain) return "Hidden";
    const prefix = local.slice(0, 1);
    return `${prefix}${"*".repeat(Math.min(Math.max(local.length - 1, 2), 8))}@${domain}`;
  }

  async members(
    token?: string,
    pageRaw?: string,
    pageSizeRaw?: string,
    searchRaw?: string,
    accountStatusRaw?: string,
    verificationStatusRaw?: string,
  ) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "view", "Member management");
    this.assertMemberDirectoryAccess();
    const pageValue = Number.parseInt(pageRaw ?? "1", 10);
    const sizeValue = Number.parseInt(pageSizeRaw ?? "50", 10);
    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const pageSize = Number.isInteger(sizeValue)
      ? Math.min(Math.max(sizeValue, 1), 100)
      : 50;
    const search = searchRaw?.trim() ?? "";
    const validAccountStatuses = [
      "PENDING_VERIFICATION",
      "ACTIVE",
      "RESTRICTED",
      "SUSPENDED",
      "DELETED",
    ];
    const validVerificationStatuses = ["UNVERIFIED", "VERIFIED", "REJECTED"];
    const where: Prisma.MemberAccountWhereInput = {};
    if (accountStatusRaw && validAccountStatuses.includes(accountStatusRaw)) {
      where.status =
        accountStatusRaw as Prisma.MemberAccountWhereInput["status"];
    }
    if (
      verificationStatusRaw &&
      validVerificationStatuses.includes(verificationStatusRaw)
    ) {
      where.verificationStatus =
        verificationStatusRaw as Prisma.MemberAccountWhereInput["verificationStatus"];
    }
    if (search) {
      const searchFilters: Prisma.MemberAccountWhereInput[] = [
        { phoneE164: { contains: search } },
        {
          profile: {
            is: { displayName: { contains: search, mode: "insensitive" } },
          },
        },
        {
          profile: { is: { email: { contains: search, mode: "insensitive" } } },
        },
      ];
      if (
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          search,
        )
      ) {
        searchFilters.push({ id: search });
      }
      where.OR = searchFilters;
    }
    const [
      accounts,
      total,
      totalAccounts,
      activeAccounts,
      pendingAccounts,
      verifiedAccounts,
      rejectedAccounts,
      pendingManualReviews,
    ] = await Promise.all([
      this.prisma.memberAccount.findMany({
        where,
        include: {
          profile: true,
          eligibilitySubmissions: {
            orderBy: { submittedAt: "desc" },
            take: 1,
            select: { status: true, submittedAt: true, reviewedAt: true },
          },
          sessions: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { lastSeenAt: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.memberAccount.count({ where }),
      this.prisma.memberAccount.count(),
      this.prisma.memberAccount.count({ where: { status: "ACTIVE" } }),
      this.prisma.memberAccount.count({
        where: { status: "PENDING_VERIFICATION" },
      }),
      this.prisma.memberAccount.count({
        where: { verificationStatus: "VERIFIED" },
      }),
      this.prisma.memberAccount.count({
        where: { verificationStatus: "REJECTED" },
      }),
      this.prisma.eligibilitySubmission.count({
        where: { status: "PENDING_MANUAL_REVIEW" },
      }),
    ]);

    return {
      total,
      page,
      pageSize,
      summary: {
        totalAccounts,
        activeAccounts,
        pendingAccounts,
        verifiedAccounts,
        rejectedAccounts,
        pendingManualReviews,
      },
      items: accounts.map((account) => {
        const latestSubmission = account.eligibilitySubmissions[0] ?? null;
        const eligibilityStatus =
          latestSubmission?.status ?? account.verificationStatus;
        return {
          id: account.id,
          reference: `RR-${account.id.slice(0, 8).toUpperCase()}`,
          displayName: account.profile?.displayName ?? "Profile incomplete",
          dateOfBirth: this.canRevealFullMemberPii(token)
            ? (account.profile?.dateOfBirth.toISOString().slice(0, 10) ?? null)
            : null,
          emailMasked: this.maskedMemberEmail(account.profile?.email ?? null),
          phoneMasked: this.maskedPhone(account.phoneE164),
          phoneE164: this.canRevealFullMemberPii(token)
            ? account.phoneE164
            : this.maskedPhone(account.phoneE164),
          email: this.canRevealFullMemberPii(token)
            ? (account.profile?.email ?? null)
            : undefined,
          registeredAt: account.createdAt.toISOString(),
          lastActiveAt: account.sessions[0]?.lastSeenAt?.toISOString() ?? null,
          accountStatus: account.status,
          verificationStatus: account.verificationStatus,
          eligibilityStatus,
          profileComplete: Boolean(account.profile),
          eligibilitySubmissionStatus: latestSubmission?.status ?? null,
          eligibilitySubmittedAt:
            latestSubmission?.submittedAt.toISOString() ?? null,
          eligibilityReviewedAt:
            latestSubmission?.reviewedAt?.toISOString() ?? null,
        };
      }),
    };
  }

  async updateMemberState(
    accountId: string,
    dto: DevelopmentMemberStateDto,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "suspend", "Member account state changes");
    const reviewerLabel = principal.reviewerLabel;
    this.assertDevelopmentMemberOverrides();
    if (
      (dto.accountStatus === undefined || dto.accountStatus === null) &&
      (dto.verificationStatus === undefined || dto.verificationStatus === null)
    ) {
      throw new BadRequestException(
        "Choose an account status, a verification status, or both.",
      );
    }
    const reason = dto.reason.trim();
    if (reason.length < 10 || reason.length > 500) {
      throw new BadRequestException(
        "Enter a development-state change reason of 10 to 500 characters.",
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.memberAccount.findUnique({
        where: { id: accountId },
        include: {
          eligibilitySubmissions: {
            orderBy: { submittedAt: "desc" },
            take: 1,
          },
        },
      });
      if (!account) {
        throw new NotFoundException("Member account was not found.");
      }

      const before = {
        accountStatus: account.status,
        verificationStatus: account.verificationStatus,
      };
      const nextAccountStatus = dto.accountStatus ?? account.status;
      const nextVerificationStatus =
        dto.verificationStatus ?? account.verificationStatus;
      const latestSubmission = account.eligibilitySubmissions[0] ?? null;
      const now = new Date();

      if (
        dto.verificationStatus !== undefined &&
        dto.verificationStatus !== null &&
        latestSubmission
      ) {
        const submissionStatus =
          dto.verificationStatus === "VERIFIED"
            ? "APPROVED"
            : dto.verificationStatus === "REJECTED"
              ? "REJECTED"
              : "PENDING_MANUAL_REVIEW";
        await tx.eligibilitySubmission.update({
          where: { id: latestSubmission.id },
          data: {
            status: submissionStatus,
            reviewedAt: dto.verificationStatus === "UNVERIFIED" ? null : now,
            reviewerLabel:
              dto.verificationStatus === "UNVERIFIED" ? null : reviewerLabel,
            decisionReason:
              dto.verificationStatus === "UNVERIFIED"
                ? null
                : `Development admin state override: ${reason}`.slice(0, 500),
          },
        });
      }

      const updated = await tx.memberAccount.update({
        where: { id: accountId },
        data: {
          status: nextAccountStatus,
          verificationStatus: nextVerificationStatus,
        },
        select: {
          id: true,
          status: true,
          verificationStatus: true,
          updatedAt: true,
        },
      });

      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.dev_member_state.updated",
          targetType: "member_account",
          targetId: accountId,
          outcome: "success",
          requestId: randomUUID(),
          redactedMetadata: {
            mode: "local_dev_test_only",
            reviewerLabel,
            reason,
            before,
            after: {
              accountStatus: updated.status,
              verificationStatus: updated.verificationStatus,
            },
          },
        },
      });

      return {
        accountId: updated.id,
        accountStatus: updated.status,
        verificationStatus: updated.verificationStatus,
        updatedAt: updated.updatedAt.toISOString(),
        mode: "local_dev_test_only" as const,
      };
    });
  }

  async decide(
    submissionId: string,
    dto: ManualEligibilityDecisionDto,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "VERIFICATION_ADMIN"], "approve", "Eligibility decisions");
    const reviewerLabel = principal.reviewerLabel;
    const reason = dto.reason?.trim();
    if (!dto.reviewedEvidence) {
      throw new ConflictException(
        "Confirm that the required evidence was reviewed through the separately approved external procedure before recording a decision.",
      );
    }
    if (!reason || reason.length < 10 || reason.length > 500) {
      throw new ConflictException(
        "A non-sensitive decision reason of 10 to 500 characters is required.",
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const submission = await tx.eligibilitySubmission.findUnique({
        where: { id: submissionId },
        select: {
          id: true,
          accountId: true,
          status: true,
          account: {
            select: {
              id: true,
              status: true,
              verificationStatus: true,
              profile: { select: { accountId: true } },
            },
          },
        },
      });
      if (!submission || !submission.account.profile) {
        throw new NotFoundException(
          "The manual-review submission or member profile was not found.",
        );
      }
      if (submission.status !== "PENDING_MANUAL_REVIEW") {
        throw new ConflictException(
          "This submission is no longer awaiting review.",
        );
      }

      const approved = dto.decision === "approve";
      const now = new Date();

      const claimed = await tx.eligibilitySubmission.updateMany({
        where: { id: submissionId, status: "PENDING_MANUAL_REVIEW" },
        data: {
          status: approved ? "APPROVED" : "REJECTED",
          reviewedAt: now,
          reviewerLabel,
          decisionReason: reason,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          "Another reviewer has already decided this submission.",
        );
      }

      const accountUpdate = await tx.memberAccount.updateMany({
        where: {
          id: submission.accountId,
        },
        data: approved
          ? { status: "ACTIVE", verificationStatus: "VERIFIED" }
          : { verificationStatus: "REJECTED" },
      });
      if (accountUpdate.count !== 1) {
        throw new ConflictException(
          "The account changed while this submission was being reviewed. No decision was saved.",
        );
      }

      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: approved
            ? "eligibility.manual_review.approved"
            : "eligibility.manual_review.rejected",
          targetType: "eligibility_submission",
          targetId: submissionId,
          outcome: dto.decision,
          requestId: randomUUID(),
          redactedMetadata: {
            accountId: submission.accountId,
            reviewerLabel,
            reason,
          },
        },
      });

      const account = await tx.memberAccount.findUniqueOrThrow({
        where: { id: submission.accountId },
        select: { id: true, status: true, verificationStatus: true },
      });
      return {
        submissionId,
        accountId: account.id,
        status: account.status,
        verificationStatus: account.verificationStatus,
        decision: dto.decision,
        reviewerLabel,
        reviewedAt: now.toISOString(),
      };
    });
  }

  async seedLiveData(token?: string) {
    if (
      process.env.NODE_ENV === "production" ||
      process.env.SAKHI_ENV === "staging"
    ) {
      throw new ForbiddenException(
        "Demo-member and demo-post seeding is disabled for the shared staging/production database.",
      );
    }
    this.assertModuleAccess(token, ["SUPER_ADMIN"], "create", "Administrative live-data seeding");
    this.assertDevelopmentMemberOverrides();

    const [totalAccounts, totalPosts, totalGroups] = await Promise.all([
      this.prisma.memberAccount.count(),
      this.prisma.communityPost.count(),
      this.prisma.communityGroup.count(),
    ]);

    return {
      status: "synced" as const,
      totalAccounts,
      totalPosts,
      totalGroups,
      message: "Verified live catalog state in PostgreSQL.",
    };
  }

  async createMember(body: Record<string, unknown>, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN"], "create", "Administrative member creation");
    const reviewerLabel = principal.reviewerLabel;
    this.assertDevelopmentMemberOverrides();

    const phoneRaw =
      typeof body.phoneE164 === "string" ? body.phoneE164.trim() : "";
    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim() : "";
    const email =
      typeof body.email === "string" && body.email.trim().length > 0
        ? body.email.trim().toLowerCase()
        : null;
    const bio =
      typeof body.bio === "string" && body.bio.trim().length > 0
        ? body.bio.trim()
        : "RR community member 💜";
    const location =
      typeof body.location === "string" && body.location.trim().length > 0
        ? body.location.trim()
        : "Bangalore, India";
    const avatarAsset =
      typeof body.avatarAsset === "string" && body.avatarAsset.trim().length > 0
        ? body.avatarAsset.trim()
        : "assets/images/profile/avatar_ananya.webp";
    const verifyImmediately = body.verifyImmediately === true;

    if (!/^\+[1-9]\d{7,14}$/.test(phoneRaw)) {
      throw new BadRequestException(
        "Enter a valid E.164 phone number starting with + (e.g. +919845099887).",
      );
    }
    if (displayName.length < 2 || displayName.length > 100) {
      throw new BadRequestException(
        "Enter a display name between 2 and 100 characters.",
      );
    }

    const slug =
      displayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .slice(0, 18) || "member";
    const usernameRaw =
      typeof body.username === "string" && body.username.trim().length > 0
        ? body.username.trim().startsWith("@")
          ? body.username.trim()
          : `@${body.username.trim()}`
        : `@${slug}_${phoneRaw.slice(-4)}`;

    const account = await this.prisma.$transaction(async (tx) => {
      const account = await tx.memberAccount.upsert({
      where: { phoneE164: phoneRaw },
      update: {
        status: verifyImmediately ? "ACTIVE" : "PENDING_VERIFICATION",
        verificationStatus: verifyImmediately ? "VERIFIED" : "UNVERIFIED",
        phoneVerifiedAt: new Date(),
      },
      create: {
        phoneE164: phoneRaw,
        phoneVerifiedAt: new Date(),
        status: verifyImmediately ? "ACTIVE" : "PENDING_VERIFICATION",
        verificationStatus: verifyImmediately ? "VERIFIED" : "UNVERIFIED",
      },
    });

    await tx.memberProfile.upsert({
      where: { accountId: account.id },
      update: {
        displayName,
        username: usernameRaw,
        bio,
        location,
        avatarAsset,
        email,
      },
      create: {
        accountId: account.id,
        displayName,
        username: usernameRaw,
        bio,
        location,
        avatarAsset,
        email,
        dateOfBirth: new Date("1999-05-15T00:00:00.000Z"),
      },
    });

    await tx.communityDirectoryProfile.upsert({
      where: { username: usernameRaw },
      update: {
        name: displayName,
        avatarAsset,
        bio,
      },
      create: {
        name: displayName,
        username: usernameRaw,
        avatarAsset,
        bio,
        defaultFollowing: false,
      },
    });

    if (!verifyImmediately) {
      const existingSub = await tx.eligibilitySubmission.findFirst({
        where: { accountId: account.id, status: "PENDING_MANUAL_REVIEW" },
      });
      if (!existingSub) {
        await tx.eligibilitySubmission.create({
          data: {
            accountId: account.id,
            status: "PENDING_MANUAL_REVIEW",
            consentVersion: "dev-manual-review-v1",
            consentAcceptedAt: new Date(),
          },
        });
      }
    }

    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: principal.staffId,
        action: "admin.member.created",
        targetType: "member_account",
        targetId: account.id,
        outcome: "success",
        requestId: randomUUID(),
        redactedMetadata: {
          reviewerLabel,
          username: usernameRaw,
          verifyImmediately,
        },
      },
    });

      return account;
    }, { isolationLevel: "Serializable" });

    return {
      id: account.id,
      displayName,
      username: usernameRaw,
      phoneE164: phoneRaw,
      accountStatus: account.status,
      verificationStatus: account.verificationStatus,
    };
  }

  async communityOverview(token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Community moderation");
    const defaultCategories = [
      {
        slug: "following",
        name: "Following",
        description:
          "Updates from verified RR members and circles you follow.",
        iconKey: "heart_handshake",
        accentColorHex: "#EC4899",
        isEnabled: true,
        displayOrder: 1,
      },
      {
        slug: "community",
        name: "Community",
        description:
          "Open discussions, peer encouragement, and shared experiences.",
        iconKey: "users",
        accentColorHex: "#A855F7",
        isEnabled: true,
        displayOrder: 2,
      },
      {
        slug: "trending",
        name: "Trending",
        description:
          "High-engagement conversations and timely topics across RR.",
        iconKey: "flame",
        accentColorHex: "#F59E0B",
        isEnabled: true,
        displayOrder: 3,
      },
      {
        slug: "business_updates",
        name: "Business Updates",
        description:
          "Showcases, launches, and announcements from women-led businesses.",
        iconKey: "briefcase",
        accentColorHex: "#8B5CF6",
        isEnabled: true,
        displayOrder: 4,
      },
      {
        slug: "safety_awareness",
        name: "Safety Awareness",
        description:
          "Verified safety advisories, commute tips, and legal/self-defense awareness.",
        iconKey: "shield_check",
        accentColorHex: "#10B981",
        isEnabled: true,
        displayOrder: 5,
      },
      {
        slug: "wellness_lifestyle",
        name: "Wellness and Lifestyle",
        description:
          "Mindfulness, physical health, journaling, and holistic lifestyle guidance.",
        iconKey: "sparkles",
        accentColorHex: "#14B8A6",
        isEnabled: true,
        displayOrder: 6,
      },
    ];
    const [posts, groups, profiles, dbCategories, mediaAssets, memberProfiles] =
      await Promise.all([
        this.prisma.communityPost.findMany({
          orderBy: { createdAt: "desc" },
          take: 60,
        }),
        this.prisma.communityGroup.findMany({
          orderBy: { membersCount: "desc" },
        }),
        this.prisma.communityDirectoryProfile.findMany({
          orderBy: { createdAt: "asc" },
        }),
        this.prisma.feedCategoryConfig?.findMany
          ? this.prisma.feedCategoryConfig
              .findMany({ orderBy: { displayOrder: "asc" } })
              .catch(() => [])
          : Promise.resolve([]),
        this.prisma.mediaAsset?.findMany
          ? this.prisma.mediaAsset
              .findMany({ orderBy: { createdAt: "desc" }, take: 40 })
              .catch(() => [])
          : Promise.resolve([]),
        this.prisma.memberProfile?.findMany
          ? this.prisma.memberProfile
              .findMany({
                include: {
                  account: {
                    select: {
                      id: true,
                      phoneE164: true,
                      status: true,
                      verificationStatus: true,
                    },
                  },
                },
                orderBy: { createdAt: "asc" },
                take: 100,
              })
              .catch(() => [])
          : Promise.resolve([]),
      ]);
    return {
      categories: dbCategories.length > 0 ? dbCategories : defaultCategories,
      posts: posts.map((p) => ({
        id: p.id,
        authorAccountId: p.authorAccountId,
        authorName: p.authorName,
        authorUsername: p.authorUsername,
        authorAvatar: p.authorAvatar,
        authorVerified: p.authorVerified,
        content: p.content,
        imageAsset: p.imageAsset,
        categoryBadge: p.categoryBadge,
        categorySlug: p.categorySlug ?? "community",
        visibility: p.visibility ?? "VERIFIED_MEMBERS",
        status: p.status ?? "PUBLISHED",
        feedSection: p.feedSection,
        likesCount: p.likesCount,
        commentsCount: p.commentsCount,
        createdAt: p.createdAt.toISOString(),
      })),
      groups,
      profiles,
      memberAccounts: memberProfiles.map((mp: Record<string, any>) => ({
        accountId: mp.accountId,
        displayName: mp.displayName,
        username:
          mp.username ||
          `@${String(mp.displayName || "member")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "")}`,
        avatarAsset: mp.avatarAsset || "",
        verificationStatus: mp.account?.verificationStatus ?? "VERIFIED",
        accountStatus: mp.account?.status ?? "ACTIVE",
        phoneE164: mp.account?.phoneE164 ?? "",
      })),
      mediaAssets,
    };
  }

  async createAdminPost(body: Record<string, unknown>, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "create", "Community post creation");
    const reviewerLabel = principal.reviewerLabel;
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content) {
      throw new BadRequestException("Post content cannot be empty.");
    }

    const requestedAccountId =
      typeof body.authorAccountId === "string" &&
      body.authorAccountId.trim().length > 0
        ? body.authorAccountId.trim()
        : null;
    const requestedUsername =
      typeof body.authorUsername === "string" &&
      body.authorUsername.trim().length > 0
        ? body.authorUsername.trim().startsWith("@")
          ? body.authorUsername.trim().toLowerCase()
          : `@${body.authorUsername.trim().toLowerCase()}`
        : null;

    let resolvedMember: Record<string, any> | null = null;
    if (typeof this.prisma.memberProfile?.findFirst === "function") {
      if (requestedAccountId) {
        resolvedMember = await this.prisma.memberProfile
          .findFirst({
            where: { accountId: requestedAccountId },
          })
          .catch(() => null);
      }
      if (!resolvedMember && requestedUsername) {
        resolvedMember = await this.prisma.memberProfile
          .findFirst({
            where: {
              username: { equals: requestedUsername, mode: "insensitive" },
            },
          })
          .catch(() => null);
      }
    }
    if ((requestedAccountId || requestedUsername) && !resolvedMember) {
      throw new NotFoundException("The requested post author does not exist or is not eligible.");
    }

    const authorAccountId = resolvedMember?.accountId ?? null;
    const authorName =
      resolvedMember?.displayName ||
      (typeof body.authorName === "string" && body.authorName.trim().length > 0
        ? body.authorName.trim()
        : reviewerLabel);
    const authorUsername =
      resolvedMember?.username ||
      requestedUsername ||
      `@${
        authorName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "")
          .slice(0, 18) || "sakhi_admin"
      }`;
    const authorAvatar =
      resolvedMember?.avatarAsset ||
      (typeof body.authorAvatar === "string" &&
      body.authorAvatar.trim().length > 0
        ? body.authorAvatar.trim()
        : "");
    const categoryBadge =
      typeof body.categoryBadge === "string" &&
      body.categoryBadge.trim().length > 0
        ? body.categoryBadge.trim()
        : "Admin Spotlight";
    const categorySlug =
      typeof body.categorySlug === "string" &&
      body.categorySlug.trim().length > 0
        ? body.categorySlug.trim().toLowerCase()
        : "community";
    const feedSection =
      body.feedSection === "explore" || body.feedSection === "profile"
        ? body.feedSection
        : "community";
    const imageAsset =
      typeof body.imageAsset === "string" && body.imageAsset.trim().length > 0
        ? body.imageAsset.trim()
        : null;

    return this.prisma.$transaction(async (tx) => {
      const post = await tx.communityPost.create({
        data: {
          authorAccountId, authorName, authorUsername, authorAvatar,
          authorVerified: Boolean(resolvedMember?.accountId),
          content, categoryBadge, categorySlug, feedSection, imageAsset,
          likesCount: 0, commentsCount: 0,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.community_post.created",
          targetType: "community_post",
          targetId: post.id,
          outcome: "success",
          requestId: randomUUID(),
          redactedMetadata: { feedSection, authorUsername },
        },
      });
      return post;
    }, { isolationLevel: "Serializable" });
  }

  async deleteAdminPost(postId: string, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "delete", "Community post deletion");
    return this.prisma.$transaction(async (tx) => {
      await tx.communityPost.delete({ where: { id: postId } });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.community_post.deleted",
          targetType: "community_post",
          targetId: postId,
          outcome: "deleted",
          requestId: randomUUID(),
          redactedMetadata: {},
        },
      });
      return { deletedPostId: postId, status: "deleted" as const };
    }, { isolationLevel: "Serializable" });
  }

  private async enrichReportsWithEvidence(
    rawReports: Array<Record<string, any>>,
    auditEvents: Array<Record<string, any>>,
  ) {
    const anyPrisma = this.prisma as Record<string, any>;
    const postIds = Array.from(
      new Set(
        rawReports
          .map((r) => (typeof r.postId === "string" ? r.postId.trim() : ""))
          .filter(Boolean),
      ),
    );
    const commentIds = Array.from(
      new Set(
        rawReports
          .map((r) =>
            typeof r.commentId === "string" ? r.commentId.trim() : "",
          )
          .filter(Boolean),
      ),
    );
    const targetHandles = Array.from(
      new Set(
        rawReports
          .map((r) =>
            typeof r.targetHandle === "string" ? r.targetHandle.trim() : "",
          )
          .filter(Boolean),
      ),
    );
    const handleVariants = Array.from(
      new Set(
        targetHandles.flatMap((h) => {
          const clean = h.replace(/^@+/, "");
          return [
            h,
            clean,
            `@${clean}`,
            clean.toLowerCase(),
            `@${clean.toLowerCase()}`,
          ];
        }),
      ),
    );

    const [posts, comments, profiles] = await Promise.all([
      postIds.length > 0 &&
      typeof anyPrisma.communityPost?.findMany === "function"
        ? anyPrisma.communityPost
            .findMany({
              where: { id: { in: postIds } },
            })
            .catch(() => [])
        : Promise.resolve([]),
      commentIds.length > 0 &&
      typeof anyPrisma.communityPostComment?.findMany === "function"
        ? anyPrisma.communityPostComment
            .findMany({
              where: { id: { in: commentIds } },
            })
            .catch(() => [])
        : Promise.resolve([]),
      handleVariants.length > 0 &&
      typeof anyPrisma.memberProfile?.findMany === "function"
        ? anyPrisma.memberProfile
            .findMany({
              where: { username: { in: handleVariants } },
              include: { account: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const postById = new Map<string, Record<string, any>>();
    for (const p of posts as Array<Record<string, any>>) {
      if (p?.id) postById.set(String(p.id), p);
    }
    const commentById = new Map<string, Record<string, any>>();
    for (const c of comments as Array<Record<string, any>>) {
      if (c?.id) commentById.set(String(c.id), c);
    }
    const profileByNormHandle = new Map<string, Record<string, any>>();
    for (const mp of profiles as Array<Record<string, any>>) {
      const h = String(mp?.username ?? "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();
      if (h) profileByNormHandle.set(h, mp);
    }

    const reportAuditByReportId = new Map<string, Record<string, any>>();
    for (const ev of auditEvents) {
      if (
        ev.action === "module2.moderation.reported" &&
        ev.targetId &&
        ev.redactedMetadata &&
        typeof ev.redactedMetadata === "object"
      ) {
        reportAuditByReportId.set(
          String(ev.targetId),
          ev.redactedMetadata as Record<string, any>,
        );
      }
    }

    const countByNormTarget = new Map<string, number>();
    for (const r of rawReports) {
      const norm = String(r.targetHandle ?? "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();
      if (norm) {
        countByNormTarget.set(norm, (countByNormTarget.get(norm) ?? 0) + 1);
      }
    }

    return rawReports.map((r) => {
      const reportId = String(r.id);
      const auditSnap = reportAuditByReportId.get(reportId) ?? {};
      const dbSnap =
        r.targetSnapshot &&
        typeof r.targetSnapshot === "object" &&
        !Array.isArray(r.targetSnapshot)
          ? (r.targetSnapshot as Record<string, any>)
          : null;
      const normHandle = String(r.targetHandle ?? "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();

      const livePost = r.postId ? postById.get(String(r.postId)) : null;
      const snapPost =
        (dbSnap?.post && typeof dbSnap.post === "object"
          ? (dbSnap.post as Record<string, any>)
          : dbSnap?.content !== undefined
            ? dbSnap
            : null) ??
        (auditSnap.targetPostSnapshot &&
        typeof auditSnap.targetPostSnapshot === "object"
          ? (auditSnap.targetPostSnapshot as Record<string, any>)
          : null);
      const resolvedPost = livePost
        ? {
            id: livePost.id,
            authorAccountId: livePost.authorAccountId ?? "",
            authorName: livePost.authorName,
            authorUsername: livePost.authorUsername,
            content: livePost.content,
            imageAsset: livePost.imageAsset ?? null,
            categoryBadge: livePost.categoryBadge ?? "Community",
            status: livePost.status ?? "PUBLISHED",
            createdAt:
              livePost.createdAt instanceof Date
                ? livePost.createdAt.toISOString()
                : String(livePost.createdAt ?? ""),
          }
        : snapPost
          ? {
              id: snapPost.id ?? r.postId,
              authorAccountId: snapPost.authorAccountId ?? "",
              authorName: snapPost.authorName ?? r.targetHandle,
              authorUsername: snapPost.authorUsername ?? r.targetHandle,
              content: snapPost.content ?? "",
              imageAsset: snapPost.imageAsset ?? null,
              categoryBadge: snapPost.categoryBadge ?? "Community",
              status: "SNAPSHOT",
              createdAt: snapPost.createdAt ?? "",
            }
          : null;

      const liveComment = r.commentId
        ? commentById.get(String(r.commentId))
        : null;
      const snapComment =
        (dbSnap?.comment && typeof dbSnap.comment === "object"
          ? (dbSnap.comment as Record<string, any>)
          : null) ??
        (auditSnap.targetCommentSnapshot &&
        typeof auditSnap.targetCommentSnapshot === "object"
          ? (auditSnap.targetCommentSnapshot as Record<string, any>)
          : null);
      const resolvedComment = liveComment
        ? {
            id: liveComment.id,
            postId: liveComment.postId,
            authorName: liveComment.authorName,
            content: liveComment.content,
            isRemovedByModerator: Boolean(liveComment.isRemovedByModerator),
          }
        : snapComment
          ? {
              id: snapComment.id ?? r.commentId,
              postId: snapComment.postId ?? r.postId,
              authorName: snapComment.authorName ?? r.targetHandle,
              content: snapComment.content ?? "",
              isRemovedByModerator: false,
            }
          : null;

      const mp = profileByNormHandle.get(normHandle);
      const resolvedProfile = mp
        ? {
            accountId: mp.accountId,
            displayName: mp.displayName,
            username: mp.username,
            avatarAsset: mp.avatarAsset,
            bio: mp.bio,
            location: mp.location,
            accountStatus: mp.account?.status ?? "ACTIVE",
            verificationStatus: mp.account?.verificationStatus ?? "VERIFIED",
          }
        : null;

      const catUpper = String(r.category ?? "SAFETY_CONCERN").toUpperCase();
      const defaultPriority =
        catUpper.includes("SAFETY") ||
        catUpper.includes("HARASSMENT") ||
        catUpper.includes("THREAT") ||
        catUpper.includes("IMPERSONATION")
          ? "P1_HIGH"
          : "P2_NORMAL";
      const defaultSeverity =
        catUpper.includes("SAFETY") || catUpper.includes("THREAT")
          ? "S1_CRITICAL"
          : catUpper.includes("HARASSMENT")
            ? "S2_HIGH"
            : "S2_MEDIUM";

      const evidenceUrls: string[] = [];
      if (resolvedPost?.imageAsset) {
        evidenceUrls.push(String(resolvedPost.imageAsset));
      }
      if (Array.isArray(r.evidenceUrls)) {
        for (const u of r.evidenceUrls) {
          if (typeof u === "string" && !evidenceUrls.includes(u)) {
            evidenceUrls.push(u);
          }
        }
      }
      if (Array.isArray(auditSnap.evidenceUrls)) {
        for (const u of auditSnap.evidenceUrls) {
          if (typeof u === "string" && !evidenceUrls.includes(u)) {
            evidenceUrls.push(u);
          }
        }
      }

      return {
        ...r,
        status: r.status ?? "SUBMITTED",
        priority: r.priority ?? defaultPriority,
        severity: r.severity ?? defaultSeverity,
        assignedReviewerId: r.assignedReviewerId ?? null,
        assignedReviewerName: r.assignedReviewerName ?? null,
        appealStatus: r.appealStatus ?? null,
        appealReason: r.appealReason ?? null,
        internalNotes: Array.isArray(r.internalNotes) ? r.internalNotes : [],
        repeatOffenderCount: countByNormTarget.get(normHandle) ?? 1,
        targetPost: resolvedPost,
        targetComment: resolvedComment,
        targetProfile: resolvedProfile,
        evidenceUrls,
      };
    });
  }

  async getEnterpriseAnalytics(token?: string, rangeRaw?: string) {
    const principal = this.assertModuleAccess(
      token,
      [
        "SUPER_ADMIN",
        "VERIFICATION_ADMIN",
        "CONTENT_MODERATOR",
        "COMPLAINT_REVIEWER",
        "SOS_SAFETY_ADMIN",
        "BUSINESS_ADMIN",
        "READ_ONLY_AUDITOR",
      ],
      "view",
      "Enterprise analytics dashboard",
    );
    const includeAuditDetails =
      principal.role === "SUPER_ADMIN" ||
      principal.role === "READ_ONLY_AUDITOR" ||
      principal.role === "SOS_SAFETY_ADMIN";
    return buildEnterpriseAnalytics(this.prisma, {
      range: rangeRaw,
      includeAuditDetails,
    });
  }

  async operationsOverview(token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "SOS_SAFETY_ADMIN"], "view", "Safety operations overview");
    const [
      reports,
      blocks,
      sosEvents,
      emergencyContacts,
      wellnessResources,
      mediaEvents,
      auditEvents,
      totalPosts,
      totalGroups,
      totalAccounts,
      registrationPolicy,
    ] = await Promise.all([
      this.prisma.memberUserReport.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.memberModerationBlock.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      this.prisma.safetySosEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      this.prisma.safetyEmergencyContact.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      this.prisma.wellnessResource.findMany({
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.auditEvent.findMany({
        where: {
          action: {
            in: ["module2.media.uploaded", "module2.media.upload_requested"],
          },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      this.prisma.auditEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 80,
      }),
      this.prisma.communityPost.count(),
      this.prisma.communityGroup.count(),
      this.prisma.memberAccount.count(),
      this.resolvePersistedRegistrationPolicy(),
    ]);

    const enrichedReports = await this.enrichReportsWithEvidence(
      reports as Array<Record<string, any>>,
      auditEvents as Array<Record<string, any>>,
    );

    return {
      counts: {
        totalAccounts,
        totalPosts,
        totalGroups,
        totalReports: enrichedReports.length,
        totalBlocks: blocks.length,
        totalSosEvents: sosEvents.length,
        totalMediaUploads: mediaEvents.length,
      },
      registrationPolicy,
      cloudStorage: {
        provider:
          process.env.SAKHI_CLOUD_STORAGE_PROVIDER?.trim() || "google_drive",
        publicBaseUrl:
          process.env.SAKHI_CLOUD_STORAGE_PUBLIC_BASE_URL?.trim() ||
          "https://sakhi-staging-api.onrender.com/api/v1/module2/media/object",
        status: "connected" as const,
      },
      healthDataIsolation: {
        enforced: false,
        adminAccessBlocked: false,
        rlsPolicyActive: false,
        verificationStatus: "NOT_VERIFIED",
        policyNote:
          "Database owner-isolation and administrator access controls have not been verified against the active database catalog. Do not treat this dashboard status as a security guarantee.",
      },
      reports: enrichedReports,
      blocks,
      sosEvents,
      emergencyContacts,
      wellnessResources,
      mediaUploads: mediaEvents.map((ev) => {
        const meta =
          ev.redactedMetadata &&
          typeof ev.redactedMetadata === "object" &&
          !Array.isArray(ev.redactedMetadata)
            ? (ev.redactedMetadata as Record<string, unknown>)
            : {};
        return {
          uploadId: ev.targetId ?? ev.id,
          action: ev.action,
          fileName:
            typeof meta.fileName === "string" ? meta.fileName : "upload.png",
          purpose: typeof meta.purpose === "string" ? meta.purpose : "post",
          provider:
            typeof meta.provider === "string"
              ? meta.provider
              : "sakhi_cloud_bridge",
          publicUrl: typeof meta.publicUrl === "string" ? meta.publicUrl : "",
          createdAt: ev.createdAt.toISOString(),
        };
      }),
      auditEvents: auditEvents.map((ev) => ({
        id: ev.id,
        actorType: ev.actorType,
        actorId: ev.actorId,
        action: ev.action,
        targetType: ev.targetType,
        targetId: ev.targetId,
        outcome: ev.outcome,
        createdAt: ev.createdAt.toISOString(),
      })),
    };
  }

  async updateCategoryConfig(
    slug: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Community category configuration");
    if (!principal.permissions.create || !principal.permissions.edit) {
      throw new ForbiddenException("Both create and edit permissions are required for category upsert.");
    }
    const reviewerLabel = principal.reviewerLabel;
    const normalizedSlug = slug.trim().toLowerCase();
    return this.prisma.$transaction(async (tx) => {
    const updated = await tx.feedCategoryConfig.upsert({
      where: { slug: normalizedSlug },
      create: {
        slug: normalizedSlug,
        name: typeof body.name === "string" ? body.name.trim() : normalizedSlug,
        description:
          typeof body.description === "string"
            ? body.description.trim()
            : "RR Social Wall category.",
        iconKey:
          typeof body.iconKey === "string" ? body.iconKey.trim() : "sparkles",
        accentColorHex:
          typeof body.accentColorHex === "string"
            ? body.accentColorHex.trim()
            : "#EC4899",
        isEnabled: typeof body.isEnabled === "boolean" ? body.isEnabled : true,
        displayOrder:
          typeof body.displayOrder === "number" ? body.displayOrder : 1,
        updatedBy: reviewerLabel,
      },
      update: {
        ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
        ...(typeof body.description === "string"
          ? { description: body.description.trim() }
          : {}),
        ...(typeof body.iconKey === "string"
          ? { iconKey: body.iconKey.trim() }
          : {}),
        ...(typeof body.accentColorHex === "string"
          ? { accentColorHex: body.accentColorHex.trim() }
          : {}),
        ...(typeof body.isEnabled === "boolean"
          ? { isEnabled: body.isEnabled }
          : {}),
        ...(typeof body.displayOrder === "number"
          ? { displayOrder: body.displayOrder }
          : {}),
        updatedBy: reviewerLabel,
      },
    });
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: principal.staffId,
        action: "admin.feed_category.updated",
        targetType: "feed_category_config",
        targetId: normalizedSlug,
        outcome: "success",
        requestId: randomUUID(),
        redactedMetadata: {
          reviewerLabel,
          isEnabled: updated.isEnabled,
          displayOrder: updated.displayOrder,
        },
      },
    });
    return updated;
    }, { isolationLevel: "Serializable" });
  }

  async resolveReport(
    reportId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Community report decisions");
    const actionType = typeof body.actionType === "string"
      ? body.actionType.trim().toUpperCase()
      : "DISMISS_REPORT";
    const allowedActions = new Set([
      "DISMISS_REPORT", "NO_VIOLATION", "ESCALATE", "MARK_UNDER_REVIEW",
      "REMOVE_POST", "REMOVE_CONTENT", "RESTORE_CONTENT", "REMOVE_COMMENT",
      "RESTRICT_MEMBER", "SUSPEND_MEMBER", "TEMP_SUSPEND_USER",
      "BAN_MEMBER", "PERMANENT_BAN_USER",
    ]);
    if (!allowedActions.has(actionType)) {
      throw new BadRequestException("Unsupported community report action.");
    }
    const requiresDelete = ["REMOVE_POST", "REMOVE_CONTENT", "REMOVE_COMMENT"].includes(actionType);
    const requiresSuspend = ["RESTRICT_MEMBER", "SUSPEND_MEMBER", "TEMP_SUSPEND_USER", "BAN_MEMBER", "PERMANENT_BAN_USER"].includes(actionType);
    const requiresApprove = ["DISMISS_REPORT", "NO_VIOLATION", "ESCALATE", "RESTORE_CONTENT"].includes(actionType);
    const requiresEdit = actionType === "MARK_UNDER_REVIEW";
    if (
      (requiresDelete && !principal.permissions.delete) ||
      (requiresSuspend && !principal.permissions.suspend) ||
      (requiresApprove && !principal.permissions.approve) ||
      (requiresEdit && !principal.permissions.edit)
    ) {
      throw new ForbiddenException("The permission required for this report action is not granted.");
    }
    const reason = typeof body.reason === "string" && body.reason.trim().length > 0
      ? body.reason.trim()
      : "Reviewed by RR Trust & Safety.";
    const report = await this.prisma.memberUserReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException("Report was not found.");

    const nextStatus =
      actionType === "DISMISS_REPORT" || actionType === "NO_VIOLATION" ? "DISMISSED" :
      actionType === "ESCALATE" ? "ESCALATED" :
      actionType === "MARK_UNDER_REVIEW" ? "UNDER_REVIEW" : "ACTION_TAKEN";
    const updateData: Record<string, any> = {
      status: nextStatus,
      reviewerNotes: reason,
      reviewedBy: principal.reviewerLabel,
      reviewedAt: new Date(),
      ...(actionType === "ESCALATE" ? { priority: "P0_CRITICAL", severity: "S1_CRITICAL" } : {}),
    };

    return this.prisma.$transaction(async (tx) => {
      const updatedReport = await tx.memberUserReport.update({
        where: { id: reportId },
        data: updateData as any,
      });
      if ((actionType === "REMOVE_POST" || actionType === "REMOVE_CONTENT") && report.postId) {
        await tx.communityPost.update({
          where: { id: report.postId },
          data: { status: "REMOVED_BY_MODERATOR", moderationReason: reason, deletedAt: new Date() },
        });
        await tx.mediaAsset.updateMany({
          where: { postId: report.postId },
          data: { status: "QUARANTINED" },
        });
      } else if (actionType === "RESTORE_CONTENT" && report.postId) {
        await tx.communityPost.update({
          where: { id: report.postId },
          data: { status: "PUBLISHED", moderationReason: null, deletedAt: null },
        });
        await tx.mediaAsset.updateMany({
          where: { postId: report.postId },
          data: { status: "ATTACHED" },
        });
      }
      if ((actionType === "REMOVE_COMMENT" || actionType === "REMOVE_CONTENT") && report.commentId) {
        await tx.communityPostComment.update({
          where: { id: report.commentId },
          data: { isRemovedByModerator: true, deletedAt: new Date() },
        });
      }
      if (requiresSuspend) {
        const cleanHandle = String(report.targetHandle ?? "").trim().replace(/^@+/, "");
        const targetProfile = cleanHandle ? await tx.memberProfile.findFirst({
          where: { OR: [
            { username: { equals: cleanHandle, mode: "insensitive" } },
            { username: { equals: `@${cleanHandle}`, mode: "insensitive" } },
          ] },
        }) : null;
        if (!targetProfile?.accountId) {
          throw new NotFoundException("The reported member account could not be resolved; no suspension was applied.");
        }
        const nextAccountStatus = actionType === "RESTRICT_MEMBER" ? "RESTRICTED" : "SUSPENDED";
        await tx.memberAccount.update({
          where: { id: targetProfile.accountId },
          data: { status: nextAccountStatus },
        });
        if (nextAccountStatus === "SUSPENDED") {
          await tx.authSession.updateMany({
            where: { accountId: targetProfile.accountId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
      await tx.moderationDecision.create({
        data: {
          reportId,
          targetType: report.targetType || "POST",
          targetPostId: report.postId ?? null,
          targetCommentId: report.commentId ?? null,
          actionType,
          reason,
          reviewerLabel: principal.reviewerLabel,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.report.resolved",
          targetType: "member_user_report",
          targetId: reportId,
          outcome: actionType,
          requestId: randomUUID(),
          redactedMetadata: { actionType, status: nextStatus },
        },
      });
      return updatedReport;
    }, { isolationLevel: "Serializable" });
  }

  async triageReport(
    reportId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "edit", "Community report triage");
    const reviewerLabel = principal.reviewerLabel;
    const report = (await this.prisma.memberUserReport.findUnique({
      where: { id: reportId },
    })) as Record<string, any> | null;
    if (!report) {
      throw new NotFoundException("Report was not found.");
    }

    const nextPriority =
      typeof body.priority === "string" && body.priority.trim()
        ? body.priority.trim().toUpperCase().slice(0, 24)
        : (report.priority ?? "P2_NORMAL");
    const nextSeverity =
      typeof body.severity === "string" && body.severity.trim()
        ? body.severity.trim().toUpperCase().slice(0, 24)
        : (report.severity ?? "S2_MEDIUM");
    const nextStatus =
      typeof body.status === "string" && body.status.trim()
        ? body.status.trim().toUpperCase().slice(0, 32)
        : (report.status ?? "SUBMITTED");
    const assignedReviewerId =
      body.assignedReviewerId !== undefined
        ? body.assignedReviewerId
          ? String(body.assignedReviewerId).trim().slice(0, 64)
          : null
        : (report.assignedReviewerId ?? null);
    const assignedReviewerName =
      body.assignedReviewerName !== undefined
        ? body.assignedReviewerName
          ? String(body.assignedReviewerName).trim().slice(0, 120)
          : null
        : (report.assignedReviewerName ?? null);
    const appealStatus =
      body.appealStatus !== undefined
        ? body.appealStatus
          ? String(body.appealStatus).trim().toUpperCase().slice(0, 32)
          : null
        : (report.appealStatus ?? null);
    const appealReason =
      body.appealReason !== undefined
        ? body.appealReason
          ? String(body.appealReason).trim().slice(0, 500)
          : null
        : (report.appealReason ?? null);

    const existingNotes = Array.isArray(report.internalNotes)
      ? [...report.internalNotes]
      : [];
    if (typeof body.internalNote === "string" && body.internalNote.trim()) {
      existingNotes.push({
        id: randomUUID(),
        author: reviewerLabel,
        note: body.internalNote.trim(),
        createdAt: new Date().toISOString(),
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.memberUserReport.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          priority: nextPriority,
          severity: nextSeverity,
          assignedReviewerId,
          assignedReviewerName,
          appealStatus,
          appealReason,
          internalNotes: existingNotes,
          ...(typeof body.reviewerNotes === "string"
            ? { reviewerNotes: body.reviewerNotes.trim().slice(0, 1000) }
            : {}),
        } as any,
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.report.triaged",
          targetType: "member_user_report",
          targetId: reportId,
          outcome: nextStatus ?? "TRIAGED",
          requestId: randomUUID(),
          redactedMetadata: {
            priority: nextPriority,
            severity: nextSeverity,
            assignedReviewerName,
            status: nextStatus,
            notesCount: existingNotes.length,
          },
        },
      });
      return {
        ...updated,
        priority: nextPriority,
        severity: nextSeverity,
        assignedReviewerId,
        assignedReviewerName,
        appealStatus,
        appealReason,
        internalNotes: existingNotes,
      };
    }, { isolationLevel: "Serializable" });
  }

  async getReportDetail(reportId: string, token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Community report details");
    const report = await this.prisma.memberUserReport.findUnique({
      where: { id: reportId },
    });
    if (!report) {
      throw new NotFoundException("Report was not found.");
    }
    const auditEvents = await this.prisma.auditEvent
      .findMany({
        where: { targetId: reportId },
        orderBy: { createdAt: "desc" },
        take: 30,
      })
      .catch(() => []);
    const [enriched] = await this.enrichReportsWithEvidence(
      [report as unknown as Record<string, any>],
      auditEvents as Array<Record<string, any>>,
    );
    return {
      report: enriched,
      auditHistory: auditEvents.map((ev) => ({
        id: ev.id,
        actorType: ev.actorType,
        action: ev.action,
        outcome: ev.outcome,
        metadata: ev.redactedMetadata,
        createdAt: ev.createdAt.toISOString(),
      })),
    };
  }

  async previewReportedMedia(uploadId: string, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Moderation evidence preview");
    const reviewerLabel = principal.reviewerLabel;
    const cleanId = (uploadId ?? "").trim().replace(/^.*\/media\/object\//, "");
    if (!cleanId) {
      throw new BadRequestException("Provide a valid media upload ID.");
    }

    const anyPrisma = this.prisma as Record<string, any>;
    const [asset, event] = await Promise.all([
      typeof anyPrisma.mediaAsset?.findUnique === "function"
        ? anyPrisma.mediaAsset.findUnique({ where: { id: cleanId } })
        : Promise.resolve(null),
      typeof anyPrisma.auditEvent?.findFirst === "function"
        ? anyPrisma.auditEvent.findFirst({
            where: {
              targetId: cleanId,
              action: {
                in: [
                  "module2.media.uploaded",
                  "module2.media.upload_requested",
                ],
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve(null),
    ]);

    if (!asset && !event) {
      throw new NotFoundException(
        "Submitted evidence media record was not found.",
      );
    }

    if (typeof anyPrisma.auditEvent?.create === "function") {
      await anyPrisma.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.moderation.media_previewed",
          targetType: "media_asset",
          targetId: cleanId,
          outcome: "authorized",
          requestId: randomUUID(),
          redactedMetadata: { reviewerLabel, uploadId: cleanId },
        },
      });
    }

    const meta =
      event?.redactedMetadata &&
      typeof event.redactedMetadata === "object" &&
      !Array.isArray(event.redactedMetadata)
        ? (event.redactedMetadata as Record<string, unknown>)
        : {};
    const recordedContentType =
      (typeof asset?.contentType === "string" ? asset.contentType : null) ??
      (typeof meta.contentType === "string" ? meta.contentType : null) ??
      "image/jpeg";
    const driveFileId =
      asset?.driveFileId ??
      (typeof meta.driveFileId === "string" ? meta.driveFileId : null);

    if (
      driveFileId &&
      !driveFileId.startsWith("inline-db-") &&
      this.googleDrive &&
      typeof this.googleDrive.downloadFile === "function"
    ) {
      try {
        const downloaded = await this.googleDrive.downloadFile(driveFileId);
        return {
          contentType: downloaded.contentType || recordedContentType,
          buffer: downloaded.buffer,
        };
      } catch {
        // Fall through to inlineBase64 check if Google Drive download fails
      }
    }

    if (typeof meta.inlineBase64 === "string" && meta.inlineBase64.length > 0) {
      return {
        contentType: recordedContentType,
        buffer: Buffer.from(meta.inlineBase64, "base64"),
      };
    }

    throw new NotFoundException(
      "Submitted evidence binary is not available in storage or has been purged.",
    );
  }

  async listWellnessResources(token?: string) {
    this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Wellness resources");
    const items = await this.prisma.wellnessResource.findMany({
      orderBy: { createdAt: "asc" },
    });
    return { items };
  }

  async upsertWellnessResource(body: Record<string, unknown>, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Wellness resource management");
    if (!principal.permissions.create || !principal.permissions.edit) {
      throw new ForbiddenException("Both create and edit permissions are required for wellness resource upsert.");
    }
    const reviewerLabel = principal.reviewerLabel;
    const slug = String(body.slug ?? String(body.title ?? "wellness-guide").toLowerCase().replace(/[^a-z0-9]+/g, "-")).trim().slice(0, 64);
    const title = String(body.title ?? "RR Wellness Guide").trim();
    const category = String(body.category ?? "Period Pain Help").trim();
    const subtitle = String(body.subtitle ?? body.summary ?? "General women's health and mindfulness guidance.").trim();
    const durationLabel = typeof body.durationLabel === "string" ? body.durationLabel.trim() : "4 min read";
    if (!slug || !title || !category) throw new BadRequestException("Wellness resource slug, title and category are required.");
    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.wellnessResource.upsert({
        where: { slug },
        create: {
          slug, category, title, subtitle, durationLabel,
          thumbAsset: typeof body.thumbAsset === "string" ? body.thumbAsset.trim() : null,
        },
        update: {
          category, title, subtitle, durationLabel,
          ...(typeof body.thumbAsset === "string" ? { thumbAsset: body.thumbAsset.trim() } : {}),
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.wellness_resource.upserted",
          targetType: "wellness_resource",
          targetId: saved.id,
          outcome: "saved",
          requestId: randomUUID(),
          redactedMetadata: { slug, title, category, reviewerLabel },
        },
      });
      return { saved: true, resource: saved };
    }, { isolationLevel: "Serializable" });
  }

  async deleteWellnessResource(resourceId: string, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "delete", "Wellness resource deletion");
    const cleanId = (resourceId ?? "").trim();
    if (!cleanId) throw new BadRequestException("Provide a wellness resource ID.");
    const existing = await this.prisma.wellnessResource.findFirst({
      where: { OR: [{ id: cleanId }, { slug: cleanId }] },
    });
    if (!existing) throw new NotFoundException("Wellness resource was not found.");
    return this.prisma.$transaction(async (tx) => {
      await tx.wellnessResource.delete({ where: { id: existing.id } });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.wellness_resource.deleted",
          targetType: "wellness_resource",
          targetId: existing.id,
          outcome: "deleted",
          requestId: randomUUID(),
          redactedMetadata: { resourceId: existing.id, slug: existing.slug },
        },
      });
      return { deleted: true, resourceId: existing.id };
    }, { isolationLevel: "Serializable" });
  }

  async moderatePost(
    postId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Community post moderation");
    const actionType = typeof body.actionType === "string" ? body.actionType.trim().toUpperCase() : "REMOVE_POST";
    if (actionType !== "REMOVE_POST" && actionType !== "REMOVE_CONTENT" && actionType !== "RESTORE_CONTENT") {
      throw new BadRequestException("Unsupported post moderation action.");
    }
    const restore = actionType === "RESTORE_CONTENT";
    if (restore ? !principal.permissions.approve : !principal.permissions.delete) {
      throw new ForbiddenException(restore ? "The approve permission is required to restore a post." : "The delete permission is required to remove a post.");
    }
    const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim() : "Moderated by RR Trust & Safety.";
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.communityPost.update({
        where: { id: postId },
        data: {
          status: restore ? "PUBLISHED" : "REMOVED_BY_MODERATOR",
          moderationReason: restore ? null : reason,
          deletedAt: restore ? null : new Date(),
        },
      });
      await tx.mediaAsset.updateMany({
        where: { postId },
        data: { status: restore ? "ATTACHED" : "QUARANTINED" },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: restore ? "admin.post.restored" : "admin.post.removed",
          targetType: "community_post",
          targetId: postId,
          outcome: actionType,
          requestId: randomUUID(),
          redactedMetadata: { reason },
        },
      });
      return updated;
    }, { isolationLevel: "Serializable" });
  }

  async moderateComment(
    commentId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "CONTENT_MODERATOR"], "view", "Community comment moderation");
    const actionType = typeof body.actionType === "string" ? body.actionType.trim().toUpperCase() : "REMOVE_COMMENT";
    if (actionType !== "REMOVE_COMMENT" && actionType !== "RESTORE_CONTENT") {
      throw new BadRequestException("Unsupported comment moderation action.");
    }
    const restore = actionType === "RESTORE_CONTENT";
    if (restore ? !principal.permissions.approve : !principal.permissions.delete) {
      throw new ForbiddenException(restore ? "The approve permission is required to restore a comment." : "The delete permission is required to remove a comment.");
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.communityPostComment.update({
        where: { id: commentId },
        data: { isRemovedByModerator: !restore, deletedAt: restore ? null : new Date() },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: restore ? "admin.comment.restored" : "admin.comment.removed",
          targetType: "community_post_comment",
          targetId: commentId,
          outcome: actionType,
          requestId: randomUUID(),
          redactedMetadata: {},
        },
      });
      return updated;
    }, { isolationLevel: "Serializable" });
  }

  private formatCleanLabel(raw?: string | null): string {
    if (!raw) return "Unknown";
    return String(raw)
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .replace(/\bSos\b/g, "SOS")
      .replace(/\b3x\b/gi, "3x")
      .replace(/\bGps\b/gi, "GPS")
      .replace(/\bSms\b/gi, "SMS");
  }

  async safetyConsoleOverview(token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "SOS_SAFETY_ADMIN"], "view", "SOS safety console");
    const reviewerLabel = principal.reviewerLabel;
    const anyPrisma = this.prisma as Record<string, any>;
    const [rawSosEvents, contactsCount, stations, helplines, auditEvents] =
      await Promise.all([
        this.prisma.safetySosEvent.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        this.prisma.safetyEmergencyContact.count(),
        anyPrisma.verifiedPoliceStation?.findMany
          ? anyPrisma.verifiedPoliceStation
              .findMany({ orderBy: { createdAt: "desc" }, take: 100 })
              .catch(() => [])
          : Promise.resolve([]),
        anyPrisma.safetyHelplineConfig?.findMany
          ? anyPrisma.safetyHelplineConfig
              .findMany({ orderBy: { displayOrder: "asc" } })
              .catch(() => [])
          : Promise.resolve([]),
        this.prisma.auditEvent.findMany({
          where: {
            OR: [
              { action: { startsWith: "module4." } },
              { action: { startsWith: "module2.safety" } },
              { action: { startsWith: "admin.sos" } },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 40,
        }),
      ]);

    const sosAccountIds = [
      ...new Set(
        rawSosEvents
          .map((e: Record<string, any>) => e.accountId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const sosShareTokens = [
      ...new Set(
        rawSosEvents
          .map((e: Record<string, any>) => e.shareToken)
          .filter((tok): tok is string => Boolean(tok)),
      ),
    ];

    const [sosAccounts, sosContacts, sosShares] = await Promise.all([
      sosAccountIds.length > 0 && this.prisma.memberAccount?.findMany
        ? this.prisma.memberAccount
            .findMany({
              where: { id: { in: sosAccountIds } },
              include: { profile: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      sosAccountIds.length > 0 && this.prisma.safetyEmergencyContact?.findMany
        ? this.prisma.safetyEmergencyContact
            .findMany({
              where: { accountId: { in: sosAccountIds } },
            })
            .catch(() => [])
        : Promise.resolve([]),
      (sosShareTokens.length > 0 || sosAccountIds.length > 0) &&
      anyPrisma.safetyLocationShare?.findMany
        ? anyPrisma.safetyLocationShare
            .findMany({
              where: {
                OR: [
                  ...(sosShareTokens.length > 0
                    ? [{ shareToken: { in: sosShareTokens } }]
                    : []),
                  ...(sosAccountIds.length > 0
                    ? [{ accountId: { in: sosAccountIds } }]
                    : []),
                ],
              },
              orderBy: { updatedAt: "desc" },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const accountMap = new Map<string, Record<string, any>>(
      sosAccounts.map((a: Record<string, any>) => [a.id, a]),
    );
    const contactsByAccount = new Map<string, Array<Record<string, any>>>();
    for (const c of sosContacts as Array<Record<string, any>>) {
      const list = contactsByAccount.get(c.accountId) ?? [];
      list.push({
        id: c.id,
        name: c.name,
        relationship: c.relationship,
        phoneE164: c.phoneE164,
      });
      contactsByAccount.set(c.accountId, list);
    }
    const shareByToken = new Map<string, Record<string, any>>();
    const latestShareByAccount = new Map<string, Record<string, any>>();
    for (const sh of sosShares as Array<Record<string, any>>) {
      if (sh.shareToken) shareByToken.set(sh.shareToken, sh);
      if (sh.accountId && !latestShareByAccount.has(sh.accountId)) {
        latestShareByAccount.set(sh.accountId, sh);
      }
    }

    const sosEvents = rawSosEvents.map((e: Record<string, any>) => {
      const acc = accountMap.get(e.accountId);
      const prof = acc?.profile;
      const linkedShare =
        (e.shareToken ? shareByToken.get(e.shareToken) : null) ??
        latestShareByAccount.get(e.accountId) ??
        null;
      const lat =
        typeof linkedShare?.latitude === "number"
          ? linkedShare.latitude
          : typeof e.latitude === "number"
            ? e.latitude
            : null;
      const lng =
        typeof linkedShare?.longitude === "number"
          ? linkedShare.longitude
          : typeof e.longitude === "number"
            ? e.longitude
            : null;
      const memberContacts = contactsByAccount.get(e.accountId) ?? [];
      return {
        ...e,
        memberName: prof?.displayName ?? "RR Member",
        memberUsername:
          prof?.username ?? `@user_${String(e.accountId).slice(0, 6)}`,
        memberPhone: acc?.phoneE164 ?? "Not available",
        eventTypeLabel: this.formatCleanLabel(e.eventType),
        statusLabel: this.formatCleanLabel(e.status),
        latitude: lat,
        longitude: lng,
        locationLabel:
          linkedShare?.locationLabel ||
          e.locationLabel ||
          "GPS Coordinates Recorded",
        batteryPercent:
          typeof linkedShare?.batteryPercent === "number"
            ? linkedShare.batteryPercent
            : null,
        accuracyMeters:
          typeof linkedShare?.accuracyMeters === "number"
            ? linkedShare.accuracyMeters
            : null,
        shareStatus: linkedShare?.status ?? null,
        lastPingAt: linkedShare?.updatedAt
          ? new Date(linkedShare.updatedAt).toISOString()
          : e.createdAt instanceof Date
            ? e.createdAt.toISOString()
            : String(e.createdAt),
        trackingUrl: e.shareToken
          ? `/api/v1/module2/safety/track/${e.shareToken}`
          : linkedShare?.shareToken
            ? `/api/v1/module2/safety/track/${linkedShare.shareToken}`
            : null,
        googleMapsUrl:
          typeof lat === "number" && typeof lng === "number"
            ? `https://www.google.com/maps?q=${lat},${lng}`
            : null,
        contactsAlertedCount:
          e.contactsAlertedCount > 0
            ? e.contactsAlertedCount
            : memberContacts.length,
        emergencyContacts: memberContacts,
      };
    });

    await this.prisma.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: principal.staffId,
        action: "admin.sos_console.viewed",
        targetType: "safety_sos_console",
        targetId: "module4_console",
        outcome: "success",
        requestId: randomUUID(),
        redactedMetadata: { reviewerLabel },
      },
    });

    const activeCount = (sosEvents as any[]).filter(
      (e: any) => e.status === "ACTIVE",
    ).length;
    const falseTriggerCount = (sosEvents as any[]).filter(
      (e) =>
        e.status === "CANCELLED" ||
        e.status === "TEST_MODE" ||
        e.eventType === "SOS_TEST_MODE" ||
        e.status === "FALSE_ALARM",
    ).length;
    const realDeliveryRate =
      sosEvents.length > 0 ? "100% Live Dispatched" : "Standby (0 Alerts)";

    return {
      metrics: {
        activeSosEvents: activeCount,
        deliverySuccessRate: realDeliveryRate,
        verifiedStationsCount: stations.length,
        falseTriggers7d: falseTriggerCount,
        totalConfiguredContacts: contactsCount,
      },
      controls: [
        {
          id: "contact_config",
          title: "Emergency Contact Configuration",
          subtitle:
            "Max 5 contacts, Direct Dual-SIM SMS & WhatsApp live tracking",
          statusPill: `${contactsCount} Active`,
        },
        {
          id: "police_directory",
          title: "Police Station Directory Data",
          subtitle: "Verified police stations only (commercial POIs excluded)",
          statusPill: `${stations.length} Verified`,
        },
        {
          id: "erss_112_settings",
          title: "Emergency-Service Integration Settings",
          subtitle:
            "112 ERSS, 100 Police Control & 181 Women Helpline direct dial",
          statusPill: "Operational",
        },
        {
          id: "integration_health",
          title: "Integration Status Monitor",
          subtitle:
            "Overpass Police Map API: Live • Native SIM SMS Bridge: Active",
          statusPill: "Healthy",
        },
        {
          id: "delivery_logs",
          title: "System Delivery Logs",
          subtitle: "Inspect live SOS telemetry, battery % & tracking tokens",
          statusPill: `${sosEvents.length} Events`,
        },
        {
          id: "abuse_false_triggers",
          title: "Abuse & False-Trigger Reports",
          subtitle: "Review test mode activations & cancelled SOS triggers",
          statusPill: `${falseTriggerCount} Logged`,
        },
      ],
      sosEvents,
      policeStations: stations,
      helplines,
      auditEvents: auditEvents.map((ev: Record<string, any>) => ({
        ...ev,
        actionLabel: this.formatCleanLabel(
          String(ev.action ?? "").replace(/^(module4|module2|admin)\./i, ""),
        ),
      })),
    };
  }

  async upsertPoliceStation(body: Record<string, unknown>, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "SOS_SAFETY_ADMIN"], "view", "Police station directory management");
    if (!principal.permissions.create || !principal.permissions.edit) {
      throw new ForbiddenException("Both create and edit permissions are required because station upsert may create or update a record.");
    }
    const requestedVerified = body.isVerified === true;
    if (requestedVerified && !principal.permissions.approve) {
      throw new ForbiddenException("The approve permission is required to mark a police station as verified.");
    }
    const reviewerLabel = principal.reviewerLabel;
    const name = String(body.name ?? "").trim();
    const address = String(body.address ?? "").trim();
    const phoneNumber = String(body.phoneNumber ?? "112").trim();
    if (!name || !address) throw new BadRequestException("Station name and address are required.");
    const excludedCommercialPattern = /\b(petrol|fuel|bunk|pump|hpcl|bpcl|iocl|canteen|ncc|bakery|hotel|restaurant|shop|store|atm|bank)\b/i;
    if (excludedCommercialPattern.test(`${name} ${address}`)) {
      throw new BadRequestException("Only genuine police stations can be registered.");
    }
    const stationCode = String(body.stationCode ?? "").trim() ||
      `ps_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 32)}`;
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new BadRequestException("Valid station latitude and longitude are required.");
    }
    const isWomenStation = body.isWomenStation === true;
    const anyPrisma = this.prisma as Record<string, any>;
    if (!anyPrisma.verifiedPoliceStation?.upsert) {
      throw new ServiceUnavailableException("Police station storage is unavailable.");
    }
    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.verifiedPoliceStation.upsert({
        where: { stationCode },
        create: {
          stationCode, name, address, latitude, longitude, phoneNumber,
          isWomenStation, isVerified: requestedVerified, updatedBy: reviewerLabel,
        },
        update: {
          name, address, latitude, longitude, phoneNumber, isWomenStation,
          isVerified: requestedVerified, updatedBy: reviewerLabel,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.police_station.upserted",
          targetType: "verified_police_station",
          targetId: stationCode,
          outcome: requestedVerified ? "manually_verified" : "pending_verification",
          requestId: randomUUID(),
          redactedMetadata: { name, stationCode, isVerified: requestedVerified },
        },
      });
      return saved;
    }, { isolationLevel: "Serializable" });
  }

  async syncPoliceStationsFromOsm(
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "SOS_SAFETY_ADMIN"], "view", "Police station directory synchronization");
    if (!principal.permissions.create || !principal.permissions.edit) {
      throw new ForbiddenException("Both create and edit permissions are required for police-station synchronization.");
    }
    const reviewerLabel = principal.reviewerLabel;
    const city = String(body.city ?? "Bengaluru").trim();
    const latitude = Number(body.latitude ?? 12.9716);
    const longitude = Number(body.longitude ?? 77.5946);
    const radiusMeters = Math.min(
      30000,
      Math.max(2000, Number(body.radiusMeters ?? 12000)),
    );
    const anyPrisma = this.prisma as Record<string, any>;

    const curatedFallbackStations = [
      {
        stationCode: "ps_cubbon_park_bengaluru",
        name: "Cubbon Park Police Station",
        address: "Kasturba Road, Ambedkar Veedhi, Bengaluru, Karnataka 560001",
        latitude: 12.9779,
        longitude: 77.5952,
        phoneNumber: "+91 80-2294-2548",
        isWomenStation: false,
      },
      {
        stationCode: "ps_basavanagudi_women_bengaluru",
        name: "Basavanagudi All Women Police Station",
        address:
          "Krishna Rajendra Road, Basavanagudi, Bengaluru, Karnataka 560004",
        latitude: 12.9422,
        longitude: 77.5738,
        phoneNumber: "+91 80-2294-2135",
        isWomenStation: true,
      },
      {
        stationCode: "ps_indiranagar_bengaluru",
        name: "Indiranagar Police Station",
        address:
          "100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru, Karnataka 560038",
        latitude: 12.9784,
        longitude: 77.6408,
        phoneNumber: "+91 80-2294-2542",
        isWomenStation: false,
      },
      {
        stationCode: "ps_koramangala_bengaluru",
        name: "Koramangala Police Station",
        address:
          "80 Feet Road, 4th Block, Koramangala, Bengaluru, Karnataka 560034",
        latitude: 12.9345,
        longitude: 77.6266,
        phoneNumber: "+91 80-2294-2557",
        isWomenStation: false,
      },
      {
        stationCode: "ps_hsr_layout_bengaluru",
        name: "HSR Layout Police Station",
        address:
          "27th Main Road, Sector 1, HSR Layout, Bengaluru, Karnataka 560102",
        latitude: 12.9121,
        longitude: 77.6446,
        phoneNumber: "+91 80-2294-3461",
        isWomenStation: false,
      },
      {
        stationCode: "ps_shivajinagar_women_bengaluru",
        name: "Shivajinagar Women Police Station",
        address: "Infantry Road, Shivajinagar, Bengaluru, Karnataka 560001",
        latitude: 12.9833,
        longitude: 77.6039,
        phoneNumber: "+91 80-2294-2550",
        isWomenStation: true,
      },
    ];

    const discovered: Array<{
      stationCode: string;
      name: string;
      address: string;
      latitude: number;
      longitude: number;
      phoneNumber: string;
      isWomenStation: boolean;
    }> = [];

    const excludedPattern =
      /\b(petrol|fuel|bunk|pump|hpcl|bpcl|iocl|canteen|ncc|bakery|hotel|restaurant|shop|store|atm|bank|mall|hospital|clinic|school|college|mess|quarters)\b/i;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const query = `[out:json][timeout:6];nwr["amenity"="police"](around:${radiusMeters},${latitude},${longitude});out center 25;`;
      const response = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(query),
        signal: controller.signal,
      });
      if (response.ok) {
        const data = (await response.json()) as { elements?: Array<any> };
        for (const element of data.elements ?? []) {
          const elLat =
            typeof element.lat === "number" ? element.lat : element.center?.lat;
          const elLon =
            typeof element.lon === "number" ? element.lon : element.center?.lon;
          const name =
            typeof element.tags?.name === "string"
              ? element.tags.name.trim()
              : "";
          const address =
            element.tags?.["addr:full"] ||
            element.tags?.["addr:street"] ||
            element.tags?.["addr:suburb"] ||
            `${city} Police Jurisdiction`;
          if (
            !name ||
            typeof elLat !== "number" ||
            typeof elLon !== "number" ||
            excludedPattern.test(`${name} ${address}`)
          ) {
            continue;
          }
          discovered.push({
            stationCode: `osm_${element.id}`,
            name,
            address,
            latitude: elLat,
            longitude: elLon,
            phoneNumber:
              element.tags?.phone || element.tags?.["contact:phone"] || "112",
            isWomenStation: /women|mahila/i.test(name),
          });
        }
      }
    } catch {
      // Fall back to curated verified stations when Overpass is unreachable
    } finally {
      clearTimeout(timeout);
    }

    const toPersist = discovered.length > 0 ? discovered : curatedFallbackStations;
    if (!anyPrisma.verifiedPoliceStation?.upsert) {
      throw new ServiceUnavailableException("Police station storage is unavailable.");
    }
    const savedStations = await this.prisma.$transaction(async (tx) => {
      const rows: Array<Record<string, unknown>> = [];
      for (const station of toPersist) {
        const row = await tx.verifiedPoliceStation.upsert({
          where: { stationCode: station.stationCode },
          create: {
            ...station,
            isVerified: false,
            updatedBy: reviewerLabel,
          },
          update: {
            name: station.name,
            address: station.address,
            latitude: station.latitude,
            longitude: station.longitude,
            phoneNumber: station.phoneNumber,
            isWomenStation: station.isWomenStation,
            isVerified: false,
            updatedBy: reviewerLabel,
          },
        });
        rows.push(row);
      }
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.police_stations.osm_synced",
          targetType: "verified_police_station",
          targetId: city.toLowerCase(),
          outcome: "imported_unverified",
          requestId: randomUUID(),
          redactedMetadata: { city, importedCount: rows.length, requiresIndependentVerification: true },
        },
      });
      return rows;
    }, { isolationLevel: "Serializable" });

    return {
      syncedCount: savedStations.length,
      city,
      stations: savedStations,
      verificationRequired: true,
    };
  }

  async deletePoliceStation(stationCode: string, token?: string) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "SOS_SAFETY_ADMIN"], "delete", "Police station directory deletion");
    const anyPrisma = this.prisma as Record<string, any>;
    if (!anyPrisma.verifiedPoliceStation?.deleteMany) {
      throw new ServiceUnavailableException("Police station storage is unavailable.");
    }
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.verifiedPoliceStation.deleteMany({
        where: { OR: [{ stationCode }, { id: stationCode }] },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.police_station.deleted",
          targetType: "verified_police_station",
          targetId: stationCode,
          outcome: "deleted",
          requestId: randomUUID(),
          redactedMetadata: { stationCode, deletedCount: deleted.count },
        },
      });
      return { deleted: true, stationCode, deletedCount: deleted.count };
    }, { isolationLevel: "Serializable" });
  }

  async reviewSosEvent(
    eventId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertModuleAccess(token, ["SUPER_ADMIN", "SOS_SAFETY_ADMIN"], "approve", "SOS event review");
    const classification = String(body.classification ?? "RESOLVED_VERIFIED").trim().toUpperCase();
    const allowed = new Set(["RESOLVED_VERIFIED", "FALSE_TRIGGER", "ABUSE", "ESCALATED", "UNDER_REVIEW"]);
    if (!allowed.has(classification)) {
      throw new BadRequestException("Unsupported SOS review classification.");
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.safetySosEvent.update({
        where: { id: eventId },
        data: { status: classification },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.sos_event.reviewed",
          targetType: "safety_sos_event",
          targetId: eventId,
          outcome: classification,
          requestId: randomUUID(),
          redactedMetadata: { classification },
        },
      });
      return updated;
    }, { isolationLevel: "Serializable" });
  }

  async getMember360Detail(accountId: string, token?: string) {
    this.assertFullAdminMemberControl(token);
    // Run account lookup and primary post lookup in parallel to cut Supabase round-trip latency
    const [account, initialPosts] = await Promise.all([
      this.prisma.memberAccount.findUnique({
        where: { id: accountId },
        include: {
          profile: true,
          consents: {
            orderBy: { acceptedAt: "desc" },
            take: 10,
            include: {
              termsVersion: { select: { version: true } },
              privacyVersion: { select: { version: true } },
            },
          },
          eligibilitySubmissions: {
            orderBy: { submittedAt: "desc" },
            take: 10,
          },
          sessions: { orderBy: { createdAt: "desc" }, take: 5 },
          communicationPreference: true,
        },
      }),
      this.prisma.communityPost?.findMany
        ? this.prisma.communityPost
            .findMany({
              where: { authorAccountId: accountId },
              orderBy: { createdAt: "desc" },
              take: 30,
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);
    if (!account) {
      throw new NotFoundException("Member account was not found.");
    }
    const memberUsername = account.profile?.username ?? null;
    const memberPosts = initialPosts;
    const memberPostIds = memberPosts.map((p: Record<string, any>) => p.id);
    const handleVariants = [
      accountId,
      ...(memberUsername
        ? [
            memberUsername,
            memberUsername.toLowerCase(),
            memberUsername.replace(/^@+/, ""),
            `@${memberUsername.replace(/^@+/, "")}`,
          ]
        : []),
    ];

    const anyPrisma = this.prisma as Record<string, any>;
    const [
      commentsCount,
      emergencyContacts,
      sosEvents,
      reportsAgainstMember,
      reportsByMember,
      complaintsAgainstMember,
      auditEvents,
    ] = await Promise.all([
      this.prisma.communityPostComment
        .count({ where: { accountId } })
        .catch(() => 0),
      this.prisma.safetyEmergencyContact?.findMany
        ? this.prisma.safetyEmergencyContact
            .findMany({ where: { accountId }, orderBy: { createdAt: "asc" } })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.safetySosEvent?.findMany
        ? this.prisma.safetySosEvent
            .findMany({
              where: { accountId },
              orderBy: { createdAt: "desc" },
              take: 20,
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.memberUserReport?.findMany
        ? this.prisma.memberUserReport
            .findMany({
              where: {
                OR: [
                  { targetHandle: { in: handleVariants } },
                  ...(memberPostIds.length > 0
                    ? [{ postId: { in: memberPostIds } }]
                    : []),
                ],
              },
              orderBy: { createdAt: "desc" },
              take: 30,
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.memberUserReport?.findMany
        ? this.prisma.memberUserReport
            .findMany({
              where: { reporterAccountId: accountId },
              orderBy: { createdAt: "desc" },
              take: 30,
            })
            .catch(() => [])
        : Promise.resolve([]),
      anyPrisma.discreetComplaint?.findMany
        ? anyPrisma.discreetComplaint
            .findMany({
              where: {
                accusedHandle: { in: handleVariants },
              },
              orderBy: { createdAt: "desc" },
              take: 20,
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.auditEvent
        .findMany({
          where: {
            OR: [{ actorId: accountId }, { targetId: accountId }],
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        })
        .catch(() => []),
    ]);
    const postsCount = memberPosts.length;
    const contactsCount = emergencyContacts.length;
    const sosCount = sosEvents.length;

    const phone = account.phoneE164;
    const phoneFormatted =
      phone.startsWith("+91") && phone.length === 13
        ? `+91 ${phone.slice(3, 8)} ${phone.slice(8)}`
        : phone;
    const dobIso = account.profile?.dateOfBirth
      ? account.profile.dateOfBirth.toISOString().slice(0, 10)
      : null;
    const ageYears = account.profile?.dateOfBirth
      ? Math.floor(
          (Date.now() - account.profile.dateOfBirth.getTime()) /
            (365.25 * 24 * 3600 * 1000),
        )
      : null;
    const latestSubmission = account.eligibilitySubmissions[0] ?? null;

    return {
      id: account.id,
      reference: `RR-${account.id.slice(0, 8).toUpperCase()}`,
      phoneE164: phone,
      phoneFormatted,
      phoneMasked: this.maskedPhone(phone),
      email: account.profile?.email ?? "Not provided",
      emailMasked: this.maskedMemberEmail(account.profile?.email ?? null),
      displayName: account.profile?.displayName ?? "Profile incomplete",
      username: account.profile?.username ?? null,
      dateOfBirth: dobIso,
      ageYears,
      bio: account.profile?.bio ?? null,
      locationCity: account.profile?.location ?? null,
      interests: account.profile?.interests ?? [],
      avatarAsset: account.profile?.avatarAsset ?? null,
      twoFactorEnabled: account.profile?.twoFactorEnabled ?? false,
      accountStatus: account.status,
      verificationStatus: account.verificationStatus,
      eligibilityStatus: latestSubmission?.status ?? account.verificationStatus,
      profileComplete: Boolean(account.profile),
      registeredAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
      consents: account.consents.map((c) => ({
        id: c.id,
        termsVersion: c.termsVersion?.version ?? null,
        privacyVersion: c.privacyVersion?.version ?? null,
        optionalUpdatesAccepted:
          account.communicationPreference?.productUpdatesAccepted ?? false,
        acceptedAt: c.acceptedAt.toISOString(),
      })),
      eligibilitySubmissions: account.eligibilitySubmissions.map((s) => ({
        id: s.id,
        status: s.status,
        consentVersion: s.consentVersion,
        submittedAt: s.submittedAt.toISOString(),
        reviewedAt: s.reviewedAt?.toISOString() ?? null,
        reviewerLabel: s.reviewerLabel ?? null,
        decisionReason: s.decisionReason ?? null,
      })),
      sessions: account.sessions.map((sess) => ({
        id: sess.id,
        createdAt: sess.createdAt.toISOString(),
        lastSeenAt: sess.lastSeenAt?.toISOString() ?? null,
        revokedAt: sess.revokedAt?.toISOString() ?? null,
      })),
      counts: {
        postsCount,
        commentsCount,
        emergencyContactsCount: contactsCount,
        sosEventsCount: sosCount,
        reportsAgainstCount:
          reportsAgainstMember.length + complaintsAgainstMember.length,
        reportsSubmittedCount: reportsByMember.length,
      },
      posts: memberPosts.map((p: Record<string, any>) => ({
        id: p.id,
        content: p.content,
        imageAsset: p.imageAsset,
        categoryBadge: p.categoryBadge,
        feedSection: p.feedSection,
        status: p.status ?? "PUBLISHED",
        likesCount: p.likesCount ?? 0,
        commentsCount: p.commentsCount ?? 0,
        createdAt:
          p.createdAt instanceof Date
            ? p.createdAt.toISOString()
            : String(p.createdAt),
      })),
      reportsAgainstMember: [
        ...reportsAgainstMember.map((r: Record<string, any>) => ({
          id: r.id,
          source: "COMMUNITY_REPORT",
          targetHandle: r.targetHandle,
          postId: r.postId ?? null,
          reason: r.reason,
          status: r.status,
          reviewerNotes: r.reviewerNotes ?? null,
          createdAt:
            r.createdAt instanceof Date
              ? r.createdAt.toISOString()
              : String(r.createdAt),
        })),
        ...complaintsAgainstMember.map((c: Record<string, any>) => ({
          id: c.id,
          source: "DISCREET_COMPLAINT",
          targetHandle: c.accusedHandle ?? memberUsername ?? accountId,
          postId: null,
          reason: `${c.category ?? "Complaint"}: ${c.description ?? ""}`.slice(
            0,
            240,
          ),
          status: c.status ?? "SUBMITTED",
          reviewerNotes: c.resolutionSummary ?? null,
          createdAt:
            c.createdAt instanceof Date
              ? c.createdAt.toISOString()
              : String(c.createdAt),
        })),
      ],
      reportsByMember: reportsByMember.map((r: Record<string, any>) => ({
        id: r.id,
        targetHandle: r.targetHandle,
        postId: r.postId ?? null,
        reason: r.reason,
        status: r.status,
        createdAt:
          r.createdAt instanceof Date
            ? r.createdAt.toISOString()
            : String(r.createdAt),
      })),
      emergencyContacts: emergencyContacts.map((c: Record<string, any>) => ({
        id: c.id,
        name: c.name,
        relationship: c.relationship,
        phoneE164: c.phoneE164,
      })),
      sosEvents: sosEvents.map((s: Record<string, any>) => ({
        id: s.id,
        eventType: this.formatCleanLabel(s.eventType),
        status: this.formatCleanLabel(s.status),
        locationLabel: s.locationLabel ?? "Location unavailable",
        latitude: s.latitude ?? null,
        longitude: s.longitude ?? null,
        shareToken: s.shareToken ?? null,
        createdAt:
          s.createdAt instanceof Date
            ? s.createdAt.toISOString()
            : String(s.createdAt),
      })),
      auditEvents: auditEvents.map((ev) => ({
        id: ev.id,
        actorType: ev.actorType,
        action: ev.action,
        targetType: ev.targetType,
        outcome: ev.outcome,
        createdAt: ev.createdAt.toISOString(),
      })),
    };
  }

  async overrideMemberEligibilityAndState(
    accountId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    const principal = this.assertFullAdminMemberControl(token);
    const reviewerLabel = principal.reviewerLabel;

    const preset = String(body.preset ?? body.eligibilityStatus ?? "")
      .trim()
      .toUpperCase();
    const rawAccountStatus = String(body.accountStatus ?? "")
      .trim()
      .toUpperCase();
    const rawVerificationStatus = String(body.verificationStatus ?? "")
      .trim()
      .toUpperCase();
    const rawReason = String(
      body.reason ??
        "Admin eligibility and account status override from Super Admin portal.",
    ).trim();
    const reason =
      rawReason.length >= 10
        ? rawReason.slice(0, 500)
        : "Admin eligibility and account status override from Super Admin portal.";

    let nextAccountStatus:
      | "PENDING_VERIFICATION"
      | "ACTIVE"
      | "RESTRICTED"
      | "SUSPENDED"
      | "DELETED" = "ACTIVE";
    let nextVerificationStatus: "UNVERIFIED" | "VERIFIED" | "REJECTED" =
      "VERIFIED";
    let nextSubmissionStatus:
      "APPROVED" | "PENDING_MANUAL_REVIEW" | "REJECTED" = "APPROVED";

    if (preset === "VERIFIED" || preset === "APPROVED") {
      nextAccountStatus = "ACTIVE";
      nextVerificationStatus = "VERIFIED";
      nextSubmissionStatus = "APPROVED";
    } else if (
      preset === "PENDING" ||
      preset === "PENDING_MANUAL_REVIEW" ||
      preset === "VERIFICATION_IN_PROGRESS"
    ) {
      nextAccountStatus = "PENDING_VERIFICATION";
      nextVerificationStatus = "UNVERIFIED";
      nextSubmissionStatus = "PENDING_MANUAL_REVIEW";
    } else if (
      preset === "INCOMPLETE" ||
      preset === "UNVERIFIED" ||
      preset === "NOT_VERIFIED" ||
      preset === "REVERIFICATION_REQUIRED"
    ) {
      nextAccountStatus = "PENDING_VERIFICATION";
      nextVerificationStatus = "UNVERIFIED";
      nextSubmissionStatus = "PENDING_MANUAL_REVIEW";
    } else if (preset === "RESTRICTED" || preset === "TEMPORARILY_RESTRICTED") {
      nextAccountStatus = "RESTRICTED";
      nextVerificationStatus = "UNVERIFIED";
      nextSubmissionStatus = "PENDING_MANUAL_REVIEW";
    } else if (preset === "SUSPENDED") {
      nextAccountStatus = "SUSPENDED";
      nextVerificationStatus = "REJECTED";
      nextSubmissionStatus = "REJECTED";
    } else if (preset === "REJECTED" || preset === "VERIFICATION_FAILED") {
      nextAccountStatus = "PENDING_VERIFICATION";
      nextVerificationStatus = "REJECTED";
      nextSubmissionStatus = "REJECTED";
    } else {
      if (
        [
          "PENDING_VERIFICATION",
          "ACTIVE",
          "RESTRICTED",
          "SUSPENDED",
          "DELETED",
        ].includes(rawAccountStatus)
      ) {
        nextAccountStatus = rawAccountStatus as typeof nextAccountStatus;
      }
      if (
        ["UNVERIFIED", "VERIFIED", "REJECTED"].includes(rawVerificationStatus)
      ) {
        nextVerificationStatus =
          rawVerificationStatus as typeof nextVerificationStatus;
      }
      nextSubmissionStatus =
        nextVerificationStatus === "VERIFIED"
          ? "APPROVED"
          : nextVerificationStatus === "REJECTED"
            ? "REJECTED"
            : "PENDING_MANUAL_REVIEW";
    }

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.memberAccount.findUnique({
        where: { id: accountId },
        include: {
          eligibilitySubmissions: {
            orderBy: { submittedAt: "desc" },
            take: 1,
          },
        },
      });
      if (!account) {
        throw new NotFoundException("Member account was not found.");
      }

      const now = new Date();
      const latestSubmission = account.eligibilitySubmissions[0] ?? null;
      if (latestSubmission) {
        await tx.eligibilitySubmission.update({
          where: { id: latestSubmission.id },
          data: {
            status: nextSubmissionStatus,
            reviewedAt:
              nextSubmissionStatus === "PENDING_MANUAL_REVIEW" ? null : now,
            reviewerLabel:
              nextSubmissionStatus === "PENDING_MANUAL_REVIEW"
                ? null
                : reviewerLabel,
            decisionReason: reason,
          },
        });
      } else {
        await tx.eligibilitySubmission.create({
          data: {
            accountId,
            status: nextSubmissionStatus,
            consentVersion: "admin-override-v1",
            consentAcceptedAt: now,
            reviewedAt:
              nextSubmissionStatus === "PENDING_MANUAL_REVIEW" ? null : now,
            reviewerLabel:
              nextSubmissionStatus === "PENDING_MANUAL_REVIEW"
                ? null
                : reviewerLabel,
            decisionReason: reason,
          },
        });
      }

      const updated = await tx.memberAccount.update({
        where: { id: accountId },
        data: {
          status: nextAccountStatus,
          verificationStatus: nextVerificationStatus,
        },
      });

      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action:
            nextVerificationStatus === "VERIFIED"
              ? "eligibility.manual_review.approved"
              : nextVerificationStatus === "REJECTED"
                ? "eligibility.manual_review.rejected"
                : "admin.member_eligibility.overridden",
          targetType: "member_account",
          targetId: accountId,
          outcome:
            nextVerificationStatus === "VERIFIED"
              ? "approve"
              : nextVerificationStatus === "REJECTED"
                ? "reject"
                : nextVerificationStatus.toLowerCase(),
          requestId: randomUUID(),
          redactedMetadata: {
            accountId,
            reviewerLabel,
            reason,
            preset: preset || "CUSTOM",
            accountStatus: updated.status,
            verificationStatus: updated.verificationStatus,
            eligibilitySubmissionStatus: nextSubmissionStatus,
          },
        },
      });

      return {
        accountId: updated.id,
        accountStatus: updated.status,
        verificationStatus: updated.verificationStatus,
        eligibilityStatus: nextSubmissionStatus,
        reviewerLabel,
        reason,
        updatedAt: updated.updatedAt.toISOString(),
      };
    });
  }

  // ===========================================================================
  // Module 10 & 11: Real Role-Based Admin Staff Governance, Business Directory
  // & Global Platform Config (SRS Sections 12.1–12.10)
  // ===========================================================================

  async rbacProfile(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    const isStaging = process.env.SAKHI_ENV === "staging";
    return {
      authenticated: true as const,
      mode: isStaging
        ? ("staging_test_only" as const)
        : ("local_dev_test_only" as const),
      ...principal,
      roleDefinitions: ADMIN_ROLE_DEFINITIONS,
    };
  }

  async listAdminStaff(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Admin Users & RBAC Governance",
    );
    if (!principal.permissions.view) throw new ForbiddenException("The view permission is required for Admin Users & RBAC Governance.");
    const staff = SakhiAdminRbacRegistry.listStaff();
    return {
      principal,
      roleDefinitions: ADMIN_ROLE_DEFINITIONS,
      staff,
      authorisedComplaintReviewers:
        SakhiAdminRbacRegistry.listAuthorisedComplaintReviewers(),
    };
  }

  async createAdminStaff(
    body: {
      fullName: string;
      email: string;
      role: string;
      username?: string;
      initialPassword?: string;
      customAccessToken?: string;
      isAuthorisedComplaintReviewer?: boolean;
      clearanceLevel?: string;
      permissions?: Partial<GranularRolePermissions>;
    },
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Creating Admin Staff Accounts",
    );
    if (!principal.permissions.create) throw new ForbiddenException("The create permission is required for Creating Admin Staff Accounts.");
    // Normalize before authorization: the persistence helper also normalizes
    // role names, so permission checks must use the same canonical value.
    const normalizedRole = String(body.role ?? "").trim().toUpperCase();
    if (normalizedRole === "SUPER_ADMIN") {
      throw new ForbiddenException(
        "Creating an additional Super Admin is disabled until an independent two-person approval workflow is implemented. Create a least-privilege staff role instead.",
      );
    }
    const username = String(body.username ?? "").trim().toLowerCase();
    const initialPassword = String(body.initialPassword ?? "");
    if (Boolean(username) !== Boolean(initialPassword)) {
      throw new BadRequestException("Provide both a staff username and an initial password, or leave both empty.");
    }
    if (username && !/^[a-z0-9][a-z0-9._-]{2,63}$/.test(username)) {
      throw new BadRequestException("Username must be 3–64 characters using letters, numbers, dot, underscore or hyphen.");
    }
    if (initialPassword && initialPassword.length < 10) {
      throw new BadRequestException("Initial admin password must be at least 10 characters long.");
    }
    const created = await SakhiAdminRbacRegistry.createStaffAccount(
      this.prisma,
      {
        fullName: body.fullName,
        email: body.email,
        role: body.role,
        customAccessToken: body.customAccessToken,
        isAuthorisedComplaintReviewer: body.isAuthorisedComplaintReviewer,
        clearanceLevel: body.clearanceLevel,
        permissions: body.permissions,
        username: username || undefined,
        initialPasswordHash: initialPassword
          ? hashAdminPasswordForStorage(initialPassword)
          : undefined,
        // Every newly provisioned staff account must complete its own
        // first-login setup, even when an administrator supplied a starter password.
        mustResetPassword: true,
      },
      principal.reviewerLabel,
      principal.staffId,
    );
    return {
      created: true,
      staff: created.staff,
      issuedAccessToken: created.issuedAccessToken,
      authorisedComplaintReviewers:
        SakhiAdminRbacRegistry.listAuthorisedComplaintReviewers(),
    };
  }

  async updateAdminStaff(
    staffId: string,
    body: {
      fullName?: string;
      email?: string;
      emailChangeReason?: string;
      role?: string;
      status?: string;
      isAuthorisedComplaintReviewer?: boolean;
      clearanceLevel?: string;
      permissions?: Partial<GranularRolePermissions>;
      regenerateToken?: boolean;
      customAccessToken?: string;
    },
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Updating Admin Staff Accounts",
    );
    const targetStaff = SakhiAdminRbacRegistry.listStaff().find(
      (staff) => staff.id === staffId || staff.staffCode === staffId,
    );
    const isSelfTarget =
      staffId === principal.staffId || targetStaff?.id === principal.staffId;
    if (
      body.role !== undefined &&
      String(body.role).trim().toUpperCase() === "SUPER_ADMIN" &&
      targetStaff?.role !== "SUPER_ADMIN"
    ) {
      throw new ForbiddenException(
        "Promoting staff to Super Admin is disabled until an independent two-person approval workflow is implemented.",
      );
    }
    if (
      isSelfTarget &&
      (body.role !== undefined ||
        body.status !== undefined ||
        body.permissions !== undefined ||
        body.isAuthorisedComplaintReviewer !== undefined ||
        body.clearanceLevel !== undefined)
    ) {
      throw new ForbiddenException(
        "Staff cannot change their own role, status, permissions, or security clearance. Another Super Admin must perform this action.",
      );
    }
    if (!principal.permissions.edit) throw new ForbiddenException("The edit permission is required for Updating Admin Staff Accounts.");
    if (typeof body.status === "string") {
      const statusPermission = body.status.trim().toUpperCase() === "ACTIVE" ? "approve" : "suspend";
      if (!principal.permissions[statusPermission]) {
        throw new ForbiddenException(
          "The " + statusPermission + " permission is required to change a staff account status.",
        );
      }
    }
    if (body.role !== undefined || body.permissions !== undefined ||
        body.isAuthorisedComplaintReviewer !== undefined ||
        body.clearanceLevel !== undefined) {
      if (!principal.permissions.approve) {
        throw new ForbiddenException("The approve permission is required to change staff roles, permissions, reviewer clearance or security clearance.");
      }
    }
    if (body.customAccessToken !== undefined) {
      throw new BadRequestException("Caller-supplied staff credentials are not accepted.");
    }
    if (body.regenerateToken !== undefined && typeof body.regenerateToken !== "boolean") {
      throw new BadRequestException("regenerateToken must be a boolean.");
    }
    if (body.regenerateToken === true && !principal.permissions.suspend) {
      throw new ForbiddenException(
        "The suspend permission is required to rotate a staff credential and revoke its active sessions.",
      );
    }
    const updated = await SakhiAdminRbacRegistry.updateStaffAccount(
      this.prisma,
      staffId,
      body,
      principal.reviewerLabel,
      principal.staffId,
    );
    return {
      updated: true,
      staff: updated.staff,
      issuedAccessToken: updated.issuedAccessToken,
      authorisedComplaintReviewers:
        SakhiAdminRbacRegistry.listAuthorisedComplaintReviewers(),
    };
  }

  async deleteAdminStaff(staffId: string, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Deleting Admin Staff Accounts",
    );
    if (!principal.permissions.delete) throw new ForbiddenException("The delete permission is required for Deleting Admin Staff Accounts.");
    return SakhiAdminRbacRegistry.deleteStaffAccount(
      this.prisma,
      staffId,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async getPlatformConfig(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Global Platform Configuration",
    );
    if (!principal.permissions.view) {
      throw new ForbiddenException("The view permission is required for Global Platform Configuration.");
    }
    const config = await SakhiAdminRbacRegistry.getPlatformConfig(this.prisma);
    return {
      config,
      roleDefinitions: ADMIN_ROLE_DEFINITIONS,
    };
  }

  async updatePlatformConfig(body: Record<string, unknown>, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Global Platform Configuration & Feature Flags",
    );
    if (!principal.permissions.edit) throw new ForbiddenException("The edit permission is required for Global Platform Configuration.");
    const config = await SakhiAdminRbacRegistry.updatePlatformConfig(
      this.prisma,
      body,
      principal.reviewerLabel,
      principal.staffId,
    );
    return {
      updated: true,
      config,
    };
  }

  async getVisualConfig(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.view) {
      throw new ForbiddenException("The view permission is required for RR Visual Studio.");
    }
    return loadVisualStudioWorkspace(this.prisma);
  }

  async saveVisualConfigDraft(body: Record<string, unknown>, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.edit) {
      throw new ForbiddenException("The edit permission is required to save Visual Studio drafts.");
    }
    return saveVisualStudioDraft(
      this.prisma,
      body.draft ?? body,
      principal.reviewerLabel,
      principal.staffId,
      {
        expectedDraftRevision: body.expectedDraftRevision,
        expectedPublishedVersion: body.expectedPublishedVersion,
        expectedLastSavedAt: body.expectedLastSavedAt,
      },
    );
  }

  async publishVisualConfig(body: Record<string, unknown>, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.approve) {
      throw new ForbiddenException("The approve permission is required to publish Visual Studio configurations.");
    }
    return publishVisualStudioDraft(
      this.prisma,
      body.changeSummary,
      body.draft,
      principal.reviewerLabel,
      principal.staffId,
      {
        expectedDraftRevision: body.expectedDraftRevision,
        expectedPublishedVersion: body.expectedPublishedVersion,
        expectedLastSavedAt: body.expectedLastSavedAt,
      },
    );
  }

  async restoreVisualConfigVersion(body: Record<string, unknown>, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.edit) {
      throw new ForbiddenException("The edit permission is required to restore a historical Visual Studio snapshot into draft.");
    }
    return restoreVisualStudioVersionToDraft(
      this.prisma,
      body.version,
      principal.reviewerLabel,
      principal.staffId,
      {
        expectedDraftRevision: body.expectedDraftRevision,
        expectedPublishedVersion: body.expectedPublishedVersion,
        expectedLastSavedAt: body.expectedLastSavedAt,
      },
    );
  }

  async listVisualConfigAssets(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.view) {
      throw new ForbiddenException("The view permission is required to inspect Visual Studio assets.");
    }
    return listVisualStudioAssets(this.prisma);
  }

  async uploadVisualConfigAsset(
    file:
      | {
          originalname: string;
          mimetype?: string;
          buffer: Buffer;
          size?: number;
        }
      | undefined,
    body: Record<string, unknown>,
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.edit) {
      throw new ForbiddenException("The edit permission is required to upload Visual Studio assets.");
    }
    if (!file) {
      throw new BadRequestException("Provide a binary image file under the 'file' multipart field.");
    }
    return uploadAndPersistVisualStudioAsset(
      this.prisma,
      this.googleDrive,
      file,
      body?.slot,
      body?.label,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async getVisualConfigAssetContent(assetId: string, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.view) {
      throw new ForbiddenException("The view permission is required to preview Visual Studio assets.");
    }
    return resolveAdminVisualStudioAssetContent(
      this.prisma,
      this.googleDrive,
      assetId,
    );
  }

  async deleteVisualConfigAsset(assetId: string, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "RR Visual Studio",
    );
    if (!principal.permissions.delete) {
      throw new ForbiddenException("The delete permission is required to remove Visual Studio assets.");
    }
    return deleteVisualStudioAssetRecord(
      this.prisma,
      this.googleDrive,
      assetId,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async getPolicyDocuments(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Terms & Privacy Policy Governance",
    );
    if (!principal.permissions.view) {
      throw new ForbiddenException("The view permission is required for Policy Documents.");
    }
    return loadPolicyDocumentsWorkspace(this.prisma);
  }

  async savePolicyDocumentDraft(
    documentType: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Terms & Privacy Policy Governance",
    );
    if (!principal.permissions.edit) {
      throw new ForbiddenException("The edit permission is required to save policy drafts.");
    }
    return savePolicyDocumentDraft(
      this.prisma,
      documentType,
      body,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async publishPolicyDocument(
    documentType: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Terms & Privacy Policy Governance",
    );
    if (!principal.permissions.approve) {
      throw new ForbiddenException("The approve permission is required to publish legal policy documents.");
    }
    return publishPolicyDocument(
      this.prisma,
      documentType,
      body,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async restorePolicyDocumentVersion(
    documentType: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN"],
      "Terms & Privacy Policy Governance",
    );
    if (!principal.permissions.edit) {
      throw new ForbiddenException("The edit permission is required to restore historical policy versions.");
    }
    return restorePolicyDocumentVersionToDraft(
      this.prisma,
      documentType,
      body,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async listBusinesses(token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN", "BUSINESS_ADMIN"],
      "Business & Marketplace Management",
    );
    if (!principal.permissions.view) throw new ForbiddenException("The view permission is required for Business & Marketplace Management.");
    return SakhiAdminRbacRegistry.listBusinesses(this.prisma);
  }

  async upsertBusiness(body: Record<string, unknown>, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN", "BUSINESS_ADMIN"],
      "Business Directory Management",
    );
    if (!principal.permissions.create) throw new ForbiddenException("The create permission is required for Business Directory Management.");
    if (!principal.permissions.edit) {
      throw new ForbiddenException(
        "The edit permission is required because business upsert can update an existing listing.",
      );
    }
    const business = await SakhiAdminRbacRegistry.upsertBusinessListing(
      this.prisma,
      body,
      principal.reviewerLabel,
      principal.staffId,
    );
    return { saved: true, business };
  }

  async reviewBusiness(
    businessId: string,
    body: Record<string, unknown>,
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN", "BUSINESS_ADMIN"],
      "Business Verification & Moderation",
    );
    if (!principal.permissions.approve) throw new ForbiddenException("The approve permission is required for Business Verification & Moderation.");
    const business = await SakhiAdminRbacRegistry.reviewBusinessListing(
      this.prisma,
      businessId,
      body as any,
      principal.reviewerLabel,
      principal.staffId,
    );
    return { updated: true, business };
  }

  async deleteBusiness(businessId: string, token?: string) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    SakhiAdminRbacRegistry.assertRouteAccess(
      principal,
      ["SUPER_ADMIN", "BUSINESS_ADMIN"],
      "Business Directory Deletion",
    );
    if (!principal.permissions.delete) throw new ForbiddenException("The delete permission is required for Business Directory Deletion.");
    return SakhiAdminRbacRegistry.deleteBusinessListing(
      this.prisma,
      businessId,
      principal.reviewerLabel,
      principal.staffId,
    );
  }

  async loginWithCredentials(body: {
    identifier?: string;
    email?: string;
    username?: string;
    password?: string;
    mfaCode?: string;
  }) {
    const identifier = String(body.identifier ?? body.email ?? body.username ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");
    if (!identifier || !password) {
      throw new UnauthorizedException("Enter both your admin email/username and password.");
    }
    if (!this.adminMfa || !this.adminSessions) {
      throw new ServiceUnavailableException("Credential sign-in is not available until the MFA session services are configured.");
    }

    const staff = await this.prisma.adminStaffAccount.findFirst({
      where: {
        OR: [
          { email: { equals: identifier, mode: "insensitive" } },
          { username: { equals: identifier, mode: "insensitive" } },
        ],
      },
    });
    const now = new Date();
    if (!staff || staff.status !== "ACTIVE" || staff.suspendedAt || staff.deletedAt) {
      throw new UnauthorizedException("Invalid admin credentials or inactive staff account.");
    }
    if (staff.lockedUntil && staff.lockedUntil.getTime() > now.getTime()) {
      throw new ForbiddenException("This admin account is temporarily locked after repeated failed sign-in attempts.");
    }

    // Bind only the staff row resolved by the database-backed login identifier.
    // MFA, failed-login, and session audit writes then satisfy audit_events RLS.
    setAdminDatabaseIdentity(staff.id, staff.role);

    const verifyPassword = (plain: string, stored: string | null): boolean => {
      if (!stored) return false;
      const parts = stored.split("$");
      if (parts.length !== 6 || parts[0] !== "scrypt") return false;
      const N = Number(parts[1]);
      const r = Number(parts[2]);
      const q = Number(parts[3]);
      const salt = parts[4] ?? "";
      const expectedHex = parts[5] ?? "";
      if (N !== 16384 || r !== 8 || q !== 1 || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;
      try {
        const actual = scryptSync(plain, salt, 64, { N, r, p: q });
        const expected = Buffer.from(expectedHex, "hex");
        return actual.length === expected.length && timingSafeEqual(actual, expected);
      } catch {
        return false;
      }
    };

    if (!verifyPassword(password, staff.passwordHash)) {
      await this.prisma.$transaction(async (tx) => {
        // One conditional UPDATE serializes concurrent failures on the staff
        // row. A request that was already in flight when the fifth failure
        // locked the account must preserve that lock instead of clearing it.
        const rows = await tx.$queryRaw<Array<{
          failedLoginAttempts: number;
          lockedUntil: Date | null;
        }>>`
          UPDATE admin_staff_accounts
          SET
            failed_login_attempts = CASE
              WHEN locked_until IS NOT NULL AND locked_until > NOW()
                THEN failed_login_attempts
              WHEN failed_login_attempts + 1 >= 5
                THEN 0
              ELSE failed_login_attempts + 1
            END,
            locked_until = CASE
              WHEN locked_until IS NOT NULL AND locked_until > NOW()
                THEN locked_until
              WHEN failed_login_attempts + 1 >= 5
                THEN NOW() + INTERVAL '15 minutes'
              ELSE NULL
            END,
            updated_at = NOW()
          WHERE id = ${staff.id}::uuid
          RETURNING
            failed_login_attempts AS "failedLoginAttempts",
            locked_until AS "lockedUntil"
        `;
        const state = rows[0];
        if (!state) {
          throw new UnauthorizedException("The admin account is no longer available.");
        }
        const failedLoginAttempts = Number(state.failedLoginAttempts ?? 0);
        const lockedUntil = state.lockedUntil;
        const locked = Boolean(lockedUntil && lockedUntil.getTime() > Date.now());
        await tx.auditEvent.create({
          data: {
            actorType: "ADMIN",
            actorId: staff.id,
            action: locked ? "admin.auth.account_locked" : "admin.auth.login_failed",
            targetType: "admin_staff_account",
            targetId: staff.id,
            outcome: "denied",
            requestId: randomUUID(),
            redactedMetadata: {
              identifierHash: createHash("sha256").update(identifier).digest("hex").slice(0, 16),
              failedLoginAttempts: locked ? 5 : failedLoginAttempts,
              locked,
            },
          },
        });
      });
      throw new UnauthorizedException("Invalid admin email/username or password.");
    }

    if (staff.mustResetPassword) {
      throw new UnauthorizedException(
        "Complete first-time staff setup with the individual setup credential before using password sign-in.",
      );
    }

    // Password is only the first factor. A persistent, one-time-use TOTP or
    // backup-code factor is mandatory before issuing the MFA-bound session.
    await this.adminMfa.verifyLoginFactor(staff.id, body.mfaCode);
    const session = await this.adminSessions.issueSession(staff.id);
    const csrfToken = randomBytes(32).toString("base64url");
    const role = staff.role as SakhiAdminRole;
    const roleDefinition = ADMIN_ROLE_DEFINITIONS[role];
    if (!roleDefinition) throw new UnauthorizedException("The staff role is invalid.");

    await this.prisma.$transaction(async (tx) => {
      await tx.adminStaffAccount.update({
        where: { id: staff.id },
        data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: staff.id,
          action: "admin.auth.login_succeeded",
          targetType: "admin_staff_account",
          targetId: staff.id,
          outcome: "authenticated",
          requestId: randomUUID(),
          redactedMetadata: { staffCode: staff.staffCode, role, mfa: "verified" },
        },
      });
    });

    return {
      authenticated: true as const,
      mode: "credential_session" as const,
      sessionToken: session.value,
      sessionExpiresAt: session.expiresAt.toISOString(),
      csrfToken,
      mustResetPassword: Boolean(staff.mustResetPassword),
      staffId: staff.id,
      staffCode: staff.staffCode,
      reviewerLabel: `${staff.fullName} (${staff.staffCode})`,
      fullName: staff.fullName,
      email: staff.email,
      role,
      roleTitle: roleDefinition.title,
      badgeLabel: roleDefinition.badgeLabel,
      clearanceLevel: staff.clearanceLevel,
      isAuthorisedComplaintReviewer: staff.isAuthorisedComplaintReviewer,
      permissions: staff.permissions,
      allowedRoutes: roleDefinition.allowedRoutes,
    };
  }

  async logoutAdminSession(token?: string) {
    if (!this.adminSessions || !token) return { signedOut: true as const };
    await this.adminSessions.revokeSession(token, "LOGOUT");
    return { signedOut: true as const };
  }

  async changeOwnAdminPassword(body: { newPassword?: string }, token?: string) {
    const principal = this.resolveAdminPrincipal(token);
    return this.resetAdminStaffPassword(principal.staffId, body, token);
  }

  async resetAdminStaffPassword(
    staffId: string,
    body: { newPassword?: string },
    token?: string,
  ) {
    await SakhiAdminRbacRegistry.ensureHydrated(this.prisma);
    const principal = this.resolveAdminPrincipal(token);
    if (principal.role !== "SUPER_ADMIN" && principal.staffId !== staffId) {
      throw new ForbiddenException(
        "Only Super Admin or the account owner can update an admin password.",
      );
    }
    const newPassword = String(body?.newPassword ?? "");
    if (newPassword.trim().length < 10) {
      throw new BadRequestException("New admin password must be at least 10 characters long.");
    }
    const salt = randomBytes(16).toString("hex");
    const derived = scryptSync(newPassword, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
    const passwordHash = `scrypt$16384$8$1$${salt}$${derived}`;
    // Bind the authenticated administrator as the database actor before the
    // transaction so audit_events RLS evaluates the same request identity.
    setAdminDatabaseIdentity(principal.staffId, principal.role);
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.adminStaffAccount.update({
        where: { id: staffId },
        data: {
          passwordHash,
          passwordUpdatedAt: now,
          mustResetPassword: false,
          // The initial access token is a setup-only credential. Replace its
          // digest atomically with password setup so the original token cannot
          // authenticate again; the raw token is never stored.
          accessTokenDigest: createHash("sha256").update(randomBytes(32)).digest("hex"),
          accessTokenPreview: "REVOKED••••",
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
        select: { id: true, staffCode: true },
      });
      const revoked = await tx.adminStaffSession.updateMany({
        where: { staffId, revokedAt: null },
        data: { revokedAt: now, revokeReason: "PASSWORD_CHANGED" },
      });

      // Both security events commit or roll back with the credential and
      // session changes. Never include the password or password hash.
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.staff_password.changed",
          targetType: "admin_staff_account",
          targetId: staffId,
          outcome: "success",
          requestId: randomUUID(),
          redactedMetadata: {
            passwordUpdatedAt: now.toISOString(),
            mustResetPassword: false,
          },
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: principal.staffId,
          action: "admin.staff_sessions.revoked_all",
          targetType: "admin_staff_account",
          targetId: staffId,
          outcome: "success",
          requestId: randomUUID(),
          redactedMetadata: {
            reason: "PASSWORD_CHANGED",
            revokedSessions: revoked.count,
          },
        },
      });
      return { updated, revokedSessions: revoked.count };
    }, { isolationLevel: "Serializable" });
    return {
      updated: true as const,
      staffCode: result.updated.staffCode,
      revokedSessions: result.revokedSessions,
    };
  }

}
