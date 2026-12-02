import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import type { PrismaService } from "../database/prisma.service.js";

export const POLICY_DOCUMENTS_CONFIG_KEY = "policy_documents_v1";

export type ManagedPolicyDocumentType = "TERMS" | "PRIVACY";

export interface PolicyDocumentDraft {
  title: string;
  versionLabel: string;
  summary: string;
  bodyMarkdown: string;
  updatedAt: string;
  updatedBy: string;
}

export interface PolicyDocumentPublishedRecord {
  policyDocumentVersionId: string | null;
  documentType: ManagedPolicyDocumentType;
  version: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  contentHash: string;
  effectiveAt: string;
  publishedBy: string;
  changeNotes: string;
  status: "PUBLISHED" | "RETIRED";
}

export interface PolicyDocumentWorkspace {
  documentType: ManagedPolicyDocumentType;
  draft: PolicyDocumentDraft;
  published: PolicyDocumentPublishedRecord;
  draftRevision: number;
  history: PolicyDocumentPublishedRecord[];
}

export interface PolicyDocumentsWorkspaceResponse {
  documents: Record<ManagedPolicyDocumentType, PolicyDocumentWorkspace>;
}

const DEFAULT_TERMS_BODY = `# Terms and Conditions

Welcome to Sakhi — a women-focused safety, community, and wellness platform. By creating an account or using the Sakhi mobile application, you agree to these Terms and Conditions.

## 1. Eligibility & Safe Community Standards
- Sakhi is a dedicated women-only safety and community space. Members must satisfy the configured minimum registration age and complete female eligibility verification where required.
- Harassment, impersonation, hate speech, non-consensual content sharing, doxxing, or misuse of SOS alerts are strictly prohibited and may result in immediate account suspension or permanent removal.

## 2. Emergency SOS & Safety Features
- SOS alerts, live location sharing, and verified helpline shortcuts are provided as assistive safety tools and depend on device battery, GPS availability, and telecom/network connectivity.
- In any immediate life-threatening emergency, always contact local emergency services (112 ERSS / 100 Police / 181 Women Helpline) directly.

## 3. User Content & Moderation
- You retain ownership of posts, comments, and business listings you publish, while granting Sakhi a limited license to host and display that content within the visibility settings you choose.
- Reported content may be reviewed by authorized Sakhi Trust & Safety moderators in accordance with platform policies.

## 4. Discreet Complaints & Confidentiality
- Confidential safety and workplace/harassment complaints submitted through Safe Voice are restricted to authorized complaint reviewers under role-based access controls.

## 5. Policy Updates
- We may update these Terms periodically. Published versions carry a version identifier, effective timestamp, and cryptographic SHA-256 digest for audit transparency.`;

const DEFAULT_PRIVACY_BODY = `# Privacy Policy

Sakhi is designed with privacy, dignity, and data minimization at its core, aligned with India's Digital Personal Data Protection (DPDP) principles.

## 1. Information We Collect
- **Account & Verification Data:** Mobile phone number (for OTP authentication), display name, username, date of birth (age verification), and optional email address.
- **Safety Data (Opt-In):** Emergency contacts, SOS activation telemetry, and live location coordinates shared strictly during active safety sessions.
- **Community Content:** Posts, comments, saves, and women-led business directory listings you choose to share.

## 2. Sensitive Data Boundaries
- **Aadhaar / OTP Isolation:** Raw 12-digit Aadhaar numbers and one-time passcodes are never stored in plain text or exposed to administrators.
- **Wellness Privacy:** Personal menstrual cycle logs and private wellness entries remain strictly isolated to your account.

## 3. Media & Binary Storage
- Uploaded profile photos, community media, and official branding assets are validated for binary format and stored in access-controlled cloud storage with integrity checksums.

## 4. Your Rights & Account Control
- You may review active sessions, manage privacy and notification preferences, block or mute accounts, and request account deletion from the in-app Settings screen.

## 5. Contact & Grievance Officer
- For privacy inquiries or data-rights requests, contact the Sakhi Trust & Privacy team through the in-app support channel.`;

export function computePolicyContentHash(title: string, bodyMarkdown: string): string {
  return createHash("sha256")
    .update(`${title.trim()}\n\n${bodyMarkdown.trim()}`, "utf8")
    .digest("hex");
}

function buildDefaultDocumentWorkspace(
  documentType: ManagedPolicyDocumentType,
): PolicyDocumentWorkspace {
  const isTerms = documentType === "TERMS";
  const title = isTerms ? "Sakhi Terms and Conditions" : "Sakhi Privacy Policy";
  const summary = isTerms
    ? "Baseline terms governing eligibility, SOS safety features, and community conduct."
    : "Baseline privacy notice covering DPDP data minimization, safety data, and member rights.";
  const bodyMarkdown = isTerms ? DEFAULT_TERMS_BODY : DEFAULT_PRIVACY_BODY;
  const contentHash = computePolicyContentHash(title, bodyMarkdown);
  const effectiveAt = "2026-01-01T00:00:00.000Z";

  const published: PolicyDocumentPublishedRecord = {
    policyDocumentVersionId: null,
    documentType,
    version: "v1.0",
    title,
    summary,
    bodyMarkdown,
    contentHash,
    effectiveAt,
    publishedBy: "Sakhi Baseline",
    changeNotes: "Initial Sakhi baseline legal document",
    status: "PUBLISHED",
  };

  return {
    documentType,
    draft: {
      title,
      versionLabel: "v1.1",
      summary,
      bodyMarkdown,
      updatedAt: effectiveAt,
      updatedBy: "Sakhi Baseline",
    },
    published,
    draftRevision: 1,
    history: [published],
  };
}

function defaultPolicyDocumentsState(): PolicyDocumentsWorkspaceResponse {
  return {
    documents: {
      TERMS: buildDefaultDocumentWorkspace("TERMS"),
      PRIVACY: buildDefaultDocumentWorkspace("PRIVACY"),
    },
  };
}

export function assertManagedPolicyDocumentType(raw: unknown): ManagedPolicyDocumentType {
  const normalized = String(raw ?? "").trim().toUpperCase();
  if (normalized === "TERMS" || normalized === "PRIVACY") {
    return normalized;
  }
  throw new BadRequestException("Policy document type must be TERMS or PRIVACY.");
}

function sanitizePolicyText(value: unknown, fieldName: string, minLen: number, maxLen: number): string {
  if (typeof value !== "string") {
    throw new BadRequestException(`${fieldName} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    throw new BadRequestException(
      `${fieldName} must be between ${minLen} and ${maxLen} characters.`,
    );
  }
  return trimmed;
}

function sanitizeVersionLabel(value: unknown): string {
  const raw = sanitizePolicyText(value, "versionLabel", 2, 64);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/.test(raw)) {
    throw new BadRequestException(
      "Version label must be 2–64 characters using letters, numbers, dots, underscores, or hyphens (e.g., v2.0 or 2026.12).",
    );
  }
  return raw;
}

function parseOptionalRevision(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d+$/.test(value.trim())
        ? Number.parseInt(value.trim(), 10)
        : NaN;
  if (!Number.isInteger(num) || num < 1) {
    throw new BadRequestException("expectedDraftRevision must be a positive integer.");
  }
  return num;
}

function isSerializationConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  return (
    err.code === "P2034" ||
    err.code === "40001" ||
    (typeof err.message === "string" && /could not serialize access|write conflict/i.test(err.message))
  );
}

function suggestNextVersionLabel(currentVersion: string): string {
  const semver = /^v?(\d+)\.(\d+)$/i.exec(currentVersion.trim());
  if (semver) {
    return `v${semver[1]}.${Number.parseInt(semver[2]!, 10) + 1}`;
  }
  const simple = /^v?(\d+)$/i.exec(currentVersion.trim());
  if (simple) {
    return `v${Number.parseInt(simple[1]!, 10) + 1}.0`;
  }
  return `${currentVersion.slice(0, 50)}-next`;
}

async function readPolicyDocumentsStateFromClient(
  client: Record<string, any>,
): Promise<PolicyDocumentsWorkspaceResponse> {
  const defaults = defaultPolicyDocumentsState();
  if (!client?.platformConfigSetting?.findUnique) {
    return defaults;
  }
  const row = await client.platformConfigSetting.findUnique({
    where: { configKey: POLICY_DOCUMENTS_CONFIG_KEY },
  });
  if (!row) return defaults;

  const flags = (row.featureFlags ?? {}) as Record<string, any>;
  const docs = (flags.documents ?? {}) as Record<string, any>;

  const mergeOne = (type: ManagedPolicyDocumentType): PolicyDocumentWorkspace => {
    const fallback = defaults.documents[type];
    const stored = docs[type];
    if (!stored || typeof stored !== "object") return fallback;
    const draft = stored.draft && typeof stored.draft === "object"
      ? {
          title: typeof stored.draft.title === "string" && stored.draft.title.trim() ? stored.draft.title : fallback.draft.title,
          versionLabel: typeof stored.draft.versionLabel === "string" && stored.draft.versionLabel.trim() ? stored.draft.versionLabel : fallback.draft.versionLabel,
          summary: typeof stored.draft.summary === "string" ? stored.draft.summary : fallback.draft.summary,
          bodyMarkdown: typeof stored.draft.bodyMarkdown === "string" && stored.draft.bodyMarkdown.trim() ? stored.draft.bodyMarkdown : fallback.draft.bodyMarkdown,
          updatedAt: typeof stored.draft.updatedAt === "string" ? stored.draft.updatedAt : fallback.draft.updatedAt,
          updatedBy: typeof stored.draft.updatedBy === "string" ? stored.draft.updatedBy : fallback.draft.updatedBy,
        }
      : fallback.draft;
    const published = stored.published && typeof stored.published === "object"
      ? (stored.published as PolicyDocumentPublishedRecord)
      : fallback.published;
    const history = Array.isArray(stored.history) && stored.history.length > 0
      ? (stored.history as PolicyDocumentPublishedRecord[])
      : [published];
    const draftRevision =
      typeof stored.draftRevision === "number" && stored.draftRevision >= 1
        ? stored.draftRevision
        : 1;
    return {
      documentType: type,
      draft,
      published,
      draftRevision,
      history,
    };
  };

  return {
    documents: {
      TERMS: mergeOne("TERMS"),
      PRIVACY: mergeOne("PRIVACY"),
    },
  };
}

export async function loadPolicyDocumentsWorkspace(
  prisma: PrismaService,
): Promise<PolicyDocumentsWorkspaceResponse> {
  const anyPrisma = prisma as unknown as Record<string, any>;
  try {
    return await readPolicyDocumentsStateFromClient(anyPrisma);
  } catch {
    return defaultPolicyDocumentsState();
  }
}

export async function getPublishedPolicyDocuments(prisma: PrismaService) {
  const state = await loadPolicyDocumentsWorkspace(prisma);
  return {
    terms: state.documents.TERMS.published,
    privacy: state.documents.PRIVACY.published,
  };
}

async function runPolicyTransaction<T>(
  prisma: PrismaService,
  operation: (tx: Record<string, any>) => Promise<T>,
): Promise<T> {
  const anyPrisma = prisma as unknown as Record<string, any>;
  if (
    !anyPrisma?.platformConfigSetting?.upsert ||
    !anyPrisma?.auditEvent?.create ||
    typeof anyPrisma.$transaction !== "function"
  ) {
    throw new ServiceUnavailableException(
      "Policy document persistence requires database transaction support.",
    );
  }
  try {
    return await anyPrisma.$transaction(
      async (tx: Record<string, any>) => operation(tx),
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    if (isSerializationConflict(err)) {
      throw new ConflictException(
        "A concurrent policy document update occurred in another session. Reload the latest policy documents and try again.",
      );
    }
    throw err;
  }
}

async function persistPolicyState(
  tx: Record<string, any>,
  state: PolicyDocumentsWorkspaceResponse,
  actorLabel: string,
): Promise<void> {
  await tx.platformConfigSetting.upsert({
    where: { configKey: POLICY_DOCUMENTS_CONFIG_KEY },
    update: {
      featureFlags: { documents: state.documents },
      updatedBy: actorLabel,
    },
    create: {
      configKey: POLICY_DOCUMENTS_CONFIG_KEY,
      featureFlags: { documents: state.documents },
      mediaUploadLimits: {},
      businessCategories: [],
      updatedBy: actorLabel,
    },
  });
}

export async function savePolicyDocumentDraft(
  prisma: PrismaService,
  rawType: unknown,
  body: Record<string, unknown>,
  actorLabel: string,
  actorStaffId?: string,
): Promise<PolicyDocumentsWorkspaceResponse> {
  const documentType = assertManagedPolicyDocumentType(rawType);
  const title = sanitizePolicyText(body.title, "title", 3, 140);
  const versionLabel = sanitizeVersionLabel(body.versionLabel);
  const summary =
    typeof body.summary === "string" ? body.summary.trim().slice(0, 300) : "";
  const bodyMarkdown = sanitizePolicyText(body.bodyMarkdown, "bodyMarkdown", 20, 40_000);
  const expectedDraftRevision = parseOptionalRevision(body.expectedDraftRevision);

  return runPolicyTransaction(prisma, async (tx) => {
    const state = await readPolicyDocumentsStateFromClient(tx);
    const currentDoc = state.documents[documentType];
    if (
      expectedDraftRevision !== undefined &&
      expectedDraftRevision !== currentDoc.draftRevision
    ) {
      throw new ConflictException(
        `${documentType} policy draft conflict: expected revision #${expectedDraftRevision}, but revision #${currentDoc.draftRevision} was saved in another session. Reload before saving.`,
      );
    }

    const nowIso = new Date().toISOString();
    const nextDoc: PolicyDocumentWorkspace = {
      ...currentDoc,
      draft: {
        title,
        versionLabel,
        summary,
        bodyMarkdown,
        updatedAt: nowIso,
        updatedBy: actorLabel,
      },
      draftRevision: currentDoc.draftRevision + 1,
    };

    const nextState: PolicyDocumentsWorkspaceResponse = {
      documents: {
        ...state.documents,
        [documentType]: nextDoc,
      },
    };

    await persistPolicyState(tx, nextState, actorLabel);
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: actorStaffId ?? null,
        action: "policy_document.draft.saved",
        targetType: "policy_document_version",
        targetId: `${documentType}:${versionLabel}`,
        outcome: "updated",
        requestId: randomUUID(),
        redactedMetadata: {
          documentType,
          versionLabel,
          draftRevision: nextDoc.draftRevision,
          contentHash: computePolicyContentHash(title, bodyMarkdown),
        },
      },
    });
    return nextState;
  });
}

export async function publishPolicyDocument(
  prisma: PrismaService,
  rawType: unknown,
  body: Record<string, unknown>,
  actorLabel: string,
  actorStaffId?: string,
): Promise<PolicyDocumentsWorkspaceResponse> {
  const documentType = assertManagedPolicyDocumentType(rawType);
  const expectedDraftRevision = parseOptionalRevision(body.expectedDraftRevision);
  const changeNotes =
    typeof body.changeNotes === "string" && body.changeNotes.trim().length > 0
      ? body.changeNotes.trim().slice(0, 300)
      : "Published updated legal policy document";

  return runPolicyTransaction(prisma, async (tx) => {
    const state = await readPolicyDocumentsStateFromClient(tx);
    const currentDoc = state.documents[documentType];
    if (
      expectedDraftRevision !== undefined &&
      expectedDraftRevision !== currentDoc.draftRevision
    ) {
      throw new ConflictException(
        `${documentType} policy conflict: expected revision #${expectedDraftRevision}, but revision #${currentDoc.draftRevision} is active. Reload before publishing.`,
      );
    }

    const title =
      body.title !== undefined
        ? sanitizePolicyText(body.title, "title", 3, 140)
        : currentDoc.draft.title;
    const version =
      body.versionLabel !== undefined
        ? sanitizeVersionLabel(body.versionLabel)
        : sanitizeVersionLabel(currentDoc.draft.versionLabel);
    const summary =
      typeof body.summary === "string"
        ? body.summary.trim().slice(0, 300)
        : currentDoc.draft.summary;
    const bodyMarkdown =
      body.bodyMarkdown !== undefined
        ? sanitizePolicyText(body.bodyMarkdown, "bodyMarkdown", 20, 40_000)
        : currentDoc.draft.bodyMarkdown;

    if (currentDoc.history.some((h) => h.version.toLowerCase() === version.toLowerCase())) {
      throw new ConflictException(
        `Policy version "${version}" for ${documentType} already exists in published history. Increment the version label (e.g., ${suggestNextVersionLabel(version)}) before publishing.`,
      );
    }

    const contentHash = computePolicyContentHash(title, bodyMarkdown);
    const now = new Date();
    const nowIso = now.toISOString();

    let policyDocumentVersionId: string | null = null;
    if (
      typeof tx.policyDocumentVersion?.updateMany === "function" &&
      typeof tx.policyDocumentVersion?.upsert === "function"
    ) {
      const hasSavepoint = typeof tx.$executeRawUnsafe === "function";
      if (hasSavepoint) {
        await tx.$executeRawUnsafe("SAVEPOINT sakhi_policy_doc_mirror");
      }
      try {
        await tx.policyDocumentVersion.updateMany({
          where: { documentType, status: "PUBLISHED" },
          data: { status: "RETIRED" },
        });
        const dbRow = await tx.policyDocumentVersion.upsert({
          where: {
            documentType_version: {
              documentType,
              version,
            },
          },
          update: {
            status: "PUBLISHED",
            contentHash,
            effectiveAt: now,
          },
          create: {
            documentType,
            version,
            status: "PUBLISHED",
            contentHash,
            effectiveAt: now,
          },
        });
        policyDocumentVersionId = dbRow?.id ?? null;
        if (hasSavepoint) {
          await tx.$executeRawUnsafe("RELEASE SAVEPOINT sakhi_policy_doc_mirror");
        }
      } catch (mirrorErr) {
        const errCode =
          mirrorErr && typeof mirrorErr === "object"
            ? String((mirrorErr as { code?: unknown }).code ?? "")
            : "";
        const errMsg = mirrorErr instanceof Error ? mirrorErr.message : String(mirrorErr ?? "");
        const isPrivilegeDenied =
          errCode === "42501" ||
          /permission denied for table policy_document_versions/i.test(errMsg);
        if (isPrivilegeDenied) {
          if (hasSavepoint) {
            await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT sakhi_policy_doc_mirror");
            await tx.$executeRawUnsafe("RELEASE SAVEPOINT sakhi_policy_doc_mirror");
          }
          policyDocumentVersionId = null;
        } else {
          throw mirrorErr;
        }
      }
    }

    const publishedRecord: PolicyDocumentPublishedRecord = {
      policyDocumentVersionId,
      documentType,
      version,
      title,
      summary,
      bodyMarkdown,
      contentHash,
      effectiveAt: nowIso,
      publishedBy: actorLabel,
      changeNotes,
      status: "PUBLISHED",
    };

    const retiredHistory = currentDoc.history.map((item) => ({
      ...item,
      status: "RETIRED" as const,
    }));

    const nextDoc: PolicyDocumentWorkspace = {
      documentType,
      draft: {
        title,
        versionLabel: suggestNextVersionLabel(version),
        summary,
        bodyMarkdown,
        updatedAt: nowIso,
        updatedBy: actorLabel,
      },
      published: publishedRecord,
      draftRevision: currentDoc.draftRevision + 1,
      history: [publishedRecord, ...retiredHistory].slice(0, 30),
    };

    const nextState: PolicyDocumentsWorkspaceResponse = {
      documents: {
        ...state.documents,
        [documentType]: nextDoc,
      },
    };

    await persistPolicyState(tx, nextState, actorLabel);
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: actorStaffId ?? null,
        action: "policy_document.published",
        targetType: "policy_document_version",
        targetId: policyDocumentVersionId ?? `${documentType}:${version}`,
        outcome: "published",
        requestId: randomUUID(),
        redactedMetadata: {
          documentType,
          version,
          contentHash,
          changeNotes,
          draftRevision: nextDoc.draftRevision,
        },
      },
    });

    return nextState;
  });
}

export async function restorePolicyDocumentVersionToDraft(
  prisma: PrismaService,
  rawType: unknown,
  body: Record<string, unknown>,
  actorLabel: string,
  actorStaffId?: string,
): Promise<PolicyDocumentsWorkspaceResponse> {
  const documentType = assertManagedPolicyDocumentType(rawType);
  const targetVersion = sanitizeVersionLabel(body.version);
  const expectedDraftRevision = parseOptionalRevision(body.expectedDraftRevision);

  return runPolicyTransaction(prisma, async (tx) => {
    const state = await readPolicyDocumentsStateFromClient(tx);
    const currentDoc = state.documents[documentType];
    if (
      expectedDraftRevision !== undefined &&
      expectedDraftRevision !== currentDoc.draftRevision
    ) {
      throw new ConflictException(
        `${documentType} policy conflict: expected revision #${expectedDraftRevision}, but revision #${currentDoc.draftRevision} is active. Reload before restoring.`,
      );
    }

    const found = currentDoc.history.find((h) => h.version === targetVersion);
    if (!found) {
      throw new NotFoundException(
        `Historical ${documentType} policy version "${targetVersion}" was not found.`,
      );
    }

    const nowIso = new Date().toISOString();
    const nextDoc: PolicyDocumentWorkspace = {
      ...currentDoc,
      draft: {
        title: found.title,
        versionLabel: suggestNextVersionLabel(currentDoc.published.version),
        summary: found.summary,
        bodyMarkdown: found.bodyMarkdown,
        updatedAt: nowIso,
        updatedBy: actorLabel,
      },
      draftRevision: currentDoc.draftRevision + 1,
    };

    const nextState: PolicyDocumentsWorkspaceResponse = {
      documents: {
        ...state.documents,
        [documentType]: nextDoc,
      },
    };

    await persistPolicyState(tx, nextState, actorLabel);
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: actorStaffId ?? null,
        action: "policy_document.version.restored_to_draft",
        targetType: "policy_document_version",
        targetId: `${documentType}:${targetVersion}`,
        outcome: "restored",
        requestId: randomUUID(),
        redactedMetadata: {
          documentType,
          restoredFromVersion: targetVersion,
          draftRevision: nextDoc.draftRevision,
        },
      },
    });
    return nextState;
  });
}
