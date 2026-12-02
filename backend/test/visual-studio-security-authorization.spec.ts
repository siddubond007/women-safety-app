import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminReviewController } from "../src/admin-review/admin-review.controller.js";
import { AdminReviewService } from "../src/admin-review/admin-review.service.js";
import {
  ADMIN_ROLE_DEFINITIONS,
  SakhiAdminRbacRegistry,
  type AuthenticatedAdminPrincipal,
  type SakhiAdminRole,
} from "../src/admin-review/admin-rbac.helper.js";
import {
  DEFAULT_VISUAL_CONFIG,
  deleteVisualStudioAssetRecord,
  saveVisualStudioDraft,
  uploadAndPersistVisualStudioAsset,
  validateAndSanitizeVisualConfig,
} from "../src/admin-review/visual-config.helper.js";
import { AdminStaffSessionGuard } from "../src/admin-security/admin-staff-session.guard.js";
import { Module2Controller } from "../src/module2/module2.controller.js";
import { StagingTestAdminService } from "../src/staging-test-admin/staging-test-admin.service.js";

const SESSION = "staff-admin.stage8-security-session-token";
const SAMPLE_ASSET_ID = "11111111-2222-4333-8444-555555555555";
const NON_SUPER_ADMIN_ROLES: SakhiAdminRole[] = [
  "VERIFICATION_ADMIN",
  "CONTENT_MODERATOR",
  "COMPLAINT_REVIEWER",
  "SOS_SAFETY_ADMIN",
  "BUSINESS_ADMIN",
  "READ_ONLY_AUDITOR",
];

function makePrincipal(
  role: SakhiAdminRole,
  overrides: Partial<AuthenticatedAdminPrincipal> = {},
): AuthenticatedAdminPrincipal {
  return {
    staffId: "2d5fce37-6aab-4cb4-8a6c-6a2d07f87e91",
    staffCode: "#SEC-001",
    reviewerLabel: `Security Test (${role})`,
    fullName: `Security Test (${role})`,
    email: `${role.toLowerCase()}@example.test`,
    role,
    roleTitle: role,
    badgeLabel: role,
    clearanceLevel: "TEST",
    isAuthorisedComplaintReviewer: role === "COMPLAINT_REVIEWER" || role === "SUPER_ADMIN",
    permissions: {
      view: true,
      create: true,
      edit: true,
      approve: true,
      suspend: true,
      export: true,
      delete: true,
    },
    allowedRoutes: ADMIN_ROLE_DEFINITIONS[role].allowedRoutes,
    ...overrides,
  };
}

function buildSyntheticPng(width: number, height: number): Buffer {
  const header = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write("IHDR", 12, "ascii");
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  header[24] = 8;
  header[25] = 6;
  return Buffer.concat([header, Buffer.alloc(128, 0x42)]);
}

function makeHttpContext(request: Record<string, unknown>) {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as any;
}

describe("Stage 8 — Visual Studio & Policy Documents security and RBAC authorization", () => {
  const savedEnv = { ...process.env };

  afterEach(() => {
    vi.restoreAllMocks();
    SakhiAdminRbacRegistry.resetForTesting();
    process.env = { ...savedEnv };
  });

  it("restricts /visual-studio and /legal-policies routes exclusively to SUPER_ADMIN in role definitions", () => {
    expect(ADMIN_ROLE_DEFINITIONS.SUPER_ADMIN.allowedRoutes).toContain("/visual-studio");
    expect(ADMIN_ROLE_DEFINITIONS.SUPER_ADMIN.allowedRoutes).toContain("/legal-policies");

    for (const role of NON_SUPER_ADMIN_ROLES) {
      expect(ADMIN_ROLE_DEFINITIONS[role].allowedRoutes).not.toContain("/visual-studio");
      expect(ADMIN_ROLE_DEFINITIONS[role].allowedRoutes).not.toContain("/legal-policies");
    }
  });

  it("rejects all 6 non-Super-Admin roles with 403 Forbidden across all 12 Visual Studio and Policy Document endpoints", async () => {
    vi.spyOn(SakhiAdminRbacRegistry, "ensureHydrated").mockResolvedValue(undefined);
    const service = new AdminReviewService({} as any);
    const sampleFile = {
      originalname: "logo.png",
      mimetype: "image/png",
      buffer: buildSyntheticPng(128, 128),
      size: 161,
    };

    for (const role of NON_SUPER_ADMIN_ROLES) {
      // Even if broad boolean flags were granted, non-SUPER_ADMIN role MUST be denied server-side
      vi.spyOn(StagingTestAdminService, "resolvePrincipalFromSessionToken").mockReturnValue(
        makePrincipal(role),
      );

      await expect(service.getVisualConfig(SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.saveVisualConfigDraft({ draft: DEFAULT_VISUAL_CONFIG }, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.publishVisualConfig({ changeSummary: "Attempt" }, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.restoreVisualConfigVersion({ version: 1 }, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.listVisualConfigAssets(SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.uploadVisualConfigAsset(sampleFile, { slot: "brand.logo" }, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.getVisualConfigAssetContent(SAMPLE_ASSET_ID, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.deleteVisualConfigAsset(SAMPLE_ASSET_ID, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.getPolicyDocuments(SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.savePolicyDocumentDraft("TERMS", { title: "Terms", bodyMarkdown: "Body" }, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.publishPolicyDocument("TERMS", { title: "Terms", bodyMarkdown: "Body" }, SESSION)).rejects.toThrow(ForbiddenException);
      await expect(service.restorePolicyDocumentVersion("TERMS", { version: "v1.0" }, SESSION)).rejects.toThrow(ForbiddenException);
    }
  });

  it("enforces granular view/edit/approve/delete permissions even for SUPER_ADMIN principals", async () => {
    vi.spyOn(SakhiAdminRbacRegistry, "ensureHydrated").mockResolvedValue(undefined);
    const service = new AdminReviewService({} as any);
    const sampleFile = {
      originalname: "logo.png",
      mimetype: "image/png",
      buffer: buildSyntheticPng(128, 128),
      size: 161,
    };

    // view = false blocks all 4 read endpoints
    vi.spyOn(StagingTestAdminService, "resolvePrincipalFromSessionToken").mockReturnValue(
      makePrincipal("SUPER_ADMIN", {
        permissions: {
          view: false,
          create: true,
          edit: true,
          approve: true,
          suspend: true,
          export: true,
          delete: true,
        },
      }),
    );
    await expect(service.getVisualConfig(SESSION)).rejects.toThrow(/view permission/i);
    await expect(service.listVisualConfigAssets(SESSION)).rejects.toThrow(/view permission/i);
    await expect(service.getVisualConfigAssetContent(SAMPLE_ASSET_ID, SESSION)).rejects.toThrow(/view permission/i);
    await expect(service.getPolicyDocuments(SESSION)).rejects.toThrow(/view permission/i);

    // edit = false blocks draft saves, restores, and asset uploads
    vi.spyOn(StagingTestAdminService, "resolvePrincipalFromSessionToken").mockReturnValue(
      makePrincipal("SUPER_ADMIN", {
        permissions: {
          view: true,
          create: true,
          edit: false,
          approve: true,
          suspend: true,
          export: true,
          delete: true,
        },
      }),
    );
    await expect(service.saveVisualConfigDraft({ draft: DEFAULT_VISUAL_CONFIG }, SESSION)).rejects.toThrow(/edit permission/i);
    await expect(service.restoreVisualConfigVersion({ version: 1 }, SESSION)).rejects.toThrow(/edit permission/i);
    await expect(service.uploadVisualConfigAsset(sampleFile, { slot: "brand.logo" }, SESSION)).rejects.toThrow(/edit permission/i);
    await expect(service.savePolicyDocumentDraft("TERMS", {}, SESSION)).rejects.toThrow(/edit permission/i);
    await expect(service.restorePolicyDocumentVersion("TERMS", { version: "v1.0" }, SESSION)).rejects.toThrow(/edit permission/i);

    // approve = false blocks publishing visual config and legal policies
    vi.spyOn(StagingTestAdminService, "resolvePrincipalFromSessionToken").mockReturnValue(
      makePrincipal("SUPER_ADMIN", {
        permissions: {
          view: true,
          create: true,
          edit: true,
          approve: false,
          suspend: true,
          export: true,
          delete: true,
        },
      }),
    );
    await expect(service.publishVisualConfig({ changeSummary: "Try publish" }, SESSION)).rejects.toThrow(/approve permission/i);
    await expect(service.publishPolicyDocument("PRIVACY", {}, SESSION)).rejects.toThrow(/approve permission/i);

    // delete = false blocks deleting stored visual assets
    vi.spyOn(StagingTestAdminService, "resolvePrincipalFromSessionToken").mockReturnValue(
      makePrincipal("SUPER_ADMIN", {
        permissions: {
          view: true,
          create: true,
          edit: true,
          approve: true,
          suspend: true,
          export: true,
          delete: false,
        },
      }),
    );
    await expect(service.deleteVisualConfigAsset(SAMPLE_ASSET_ID, SESSION)).rejects.toThrow(/delete permission/i);
  });

  it("rejects missing, empty, or legacy shared tokens with 401 Unauthorized across Visual Studio and Policy endpoints", async () => {
    vi.spyOn(SakhiAdminRbacRegistry, "ensureHydrated").mockResolvedValue(undefined);
    const service = new AdminReviewService({} as any);

    for (const badToken of [undefined, "", "legacy-reviewer-token", "Bearer raw-jwt"]) {
      await expect(service.getVisualConfig(badToken)).rejects.toThrow(UnauthorizedException);
      await expect(service.saveVisualConfigDraft({}, badToken)).rejects.toThrow(UnauthorizedException);
      await expect(service.publishVisualConfig({}, badToken)).rejects.toThrow(UnauthorizedException);
      await expect(service.getPolicyDocuments(badToken)).rejects.toThrow(UnauthorizedException);
      await expect(service.publishPolicyDocument("TERMS", {}, badToken)).rejects.toThrow(UnauthorizedException);
    }
  });

  it("enforces HttpOnly cookie, allowed Origin, timing-safe CSRF, and password-reset lockout in AdminStaffSessionGuard", async () => {
    process.env.SAKHI_ENV = "staging";
    process.env.NODE_ENV = "production";
    process.env.SAKHI_ADMIN_CORS_ORIGIN = "https://sakhi-staging-admin.onrender.com";

    const validCsrf = "a".repeat(64);
    const activeSuperAdmin = {
      id: "2d5fce37-6aab-4cb4-8a6c-6a2d07f87e91",
      staffCode: "#SA-001",
      fullName: "Master Admin",
      email: "master@sakhi.test",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      accessTokenDigest: "f".repeat(64),
      accessTokenPreview: "REDACTED",
      isAuthorisedComplaintReviewer: true,
      clearanceLevel: "LEVEL_4_MASTER_GOVERNANCE",
      permissions: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        suspend: true,
        export: true,
        delete: true,
      },
      mustResetPassword: false,
      createdBy: "Bootstrap",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const sessionsMock = {
      validateSession: vi.fn().mockResolvedValue({ staff: activeSuperAdmin }),
    };
    const guard = new AdminStaffSessionGuard(sessionsMock as any);

    // 1. Header-only token rejected in staging (requires HttpOnly cookie)
    await expect(
      guard.canActivate(
        makeHttpContext({
          method: "POST",
          originalUrl: "/api/v1/admin-review/visual-config/publish",
          headers: {
            "x-sakhi-staging-admin-session": SESSION,
            origin: "https://sakhi-staging-admin.onrender.com",
            "x-sakhi-csrf": validCsrf,
          },
        }),
      ),
    ).rejects.toThrow(/HttpOnly session cookie/i);

    // 2. Disallowed Origin rejected on cookie-authenticated mutation
    await expect(
      guard.canActivate(
        makeHttpContext({
          method: "POST",
          originalUrl: "/api/v1/admin-review/visual-config/assets",
          headers: {
            cookie: `sakhi_admin_session=${SESSION}; sakhi_admin_csrf=${validCsrf}`,
            origin: "https://evil-attacker.example",
            "x-sakhi-csrf": validCsrf,
          },
        }),
      ),
    ).rejects.toThrow(/origin is not allowed/i);

    // 3. Missing or mismatched CSRF token rejected on PUT/POST/DELETE
    await expect(
      guard.canActivate(
        makeHttpContext({
          method: "PUT",
          originalUrl: "/api/v1/admin-review/policy-documents/TERMS/draft",
          headers: {
            cookie: `sakhi_admin_session=${SESSION}; sakhi_admin_csrf=${validCsrf}`,
            origin: "https://sakhi-staging-admin.onrender.com",
            "x-sakhi-csrf": "b".repeat(64),
          },
        }),
      ),
    ).rejects.toThrow(/CSRF token is missing or invalid/i);

    // 4. Short CSRF token (< 32 bytes) rejected even if matching
    await expect(
      guard.canActivate(
        makeHttpContext({
          method: "DELETE",
          originalUrl: `/api/v1/admin-review/visual-config/assets/${SAMPLE_ASSET_ID}`,
          headers: {
            cookie: `sakhi_admin_session=${SESSION}; sakhi_admin_csrf=short-csrf`,
            origin: "https://sakhi-staging-admin.onrender.com",
            "x-sakhi-csrf": "short-csrf",
          },
        }),
      ),
    ).rejects.toThrow(/CSRF token is missing or invalid/i);

    // 5. Valid HttpOnly cookie + allowed Origin + matching 64-char CSRF passes
    const validRequest: Record<string, any> = {
      method: "POST",
      originalUrl: "/api/v1/admin-review/visual-config/publish",
      headers: {
        cookie: `sakhi_admin_session=${SESSION}; sakhi_admin_csrf=${validCsrf}`,
        origin: "https://sakhi-staging-admin.onrender.com",
        "x-sakhi-csrf": validCsrf,
      },
    };
    await expect(guard.canActivate(makeHttpContext(validRequest))).resolves.toBe(true);
    expect(validRequest.headers["x-sakhi-staging-admin-session"]).toBe(SESSION);

    // 6. Account with mustResetPassword = true is blocked (403) from Visual Studio
    sessionsMock.validateSession.mockResolvedValueOnce({
      staff: { ...activeSuperAdmin, mustResetPassword: true },
    });
    await expect(
      guard.canActivate(
        makeHttpContext({
          method: "GET",
          originalUrl: "/api/v1/admin-review/visual-config",
          headers: {
            cookie: `sakhi_admin_session=${SESSION}; sakhi_admin_csrf=${validCsrf}`,
          },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("blocks XSS protocols, mixed-case base64 URLs, and deletion of assets still referenced by an active draft", async () => {
    // Reject mixed-case DATA: base64 payload
    expect(() =>
      validateAndSanitizeVisualConfig({
        branding: { logoUrl: "DaTa:image/png;base64,iVBORw0KGgoAAAANSUhEUg==" },
      }),
    ).toThrow(/Inline base64 data URLs are not permitted/i);

    // Reject javascript:, vbscript:, http://, and protocol-relative //evil.com CTA URLs
    for (const maliciousUrl of [
      "javascript:alert(1)",
      "vbscript:msgbox(1)",
      "http://insecure.example/promo",
      "//evil.example/redirect",
      "/safe/../../escape",
    ]) {
      expect(() =>
        validateAndSanitizeVisualConfig({
          adSpaces: [
            {
              id: "ad-xss",
              placement: "login_bottom",
              title: "Promo",
              ctaUrl: maliciousUrl,
              enabled: true,
              displayOrder: 0,
            },
          ],
        }),
      ).toThrow(BadRequestException);
    }

    // Verify deleting an asset referenced ONLY in the active draft throws 409 Conflict
    const configRows = new Map<string, Record<string, any>>();
    const prisma = {
      platformConfigSetting: {
        findUnique: vi.fn(async ({ where }: { where: { configKey: string } }) => {
          return configRows.get(where.configKey) ?? null;
        }),
        upsert: vi.fn(async ({ where, update, create }: any) => {
          const existing = configRows.get(where.configKey);
          const next = existing ? { ...existing, ...update, updatedAt: new Date() } : { ...create, updatedAt: new Date() };
          configRows.set(where.configKey, next);
          return next;
        }),
      },
      auditEvent: {
        create: vi.fn(async ({ data }: any) => data),
      },
      $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(prisma)),
    } as any;

    const drive = {
      uploadVisualStudioAsset: vi.fn(async (params: any) => ({
        driveFileId: `drive-${params.assetId}`,
        sha256Checksum: createHash("sha256").update(params.buffer).digest("hex"),
        byteSize: params.buffer.length,
        webContentLink: null,
      })),
      deleteVisualStudioAsset: vi.fn(async () => undefined),
    } as any;

    const { asset } = await uploadAndPersistVisualStudioAsset(
      prisma,
      drive,
      { originalname: "draft_banner.png", mimetype: "image/png", buffer: buildSyntheticPng(640, 360) },
      "page.auth.hero",
      "Auth Draft Banner",
      "Master Admin",
      "staff-1",
    );

    await saveVisualStudioDraft(
      prisma,
      {
        ...DEFAULT_VISUAL_CONFIG,
        pageContent: {
          ...DEFAULT_VISUAL_CONFIG.pageContent,
          auth: {
            ...DEFAULT_VISUAL_CONFIG.pageContent.auth,
            heroBannerUrl: asset.publishedUrl,
          },
        },
      },
      "Master Admin",
      "staff-1",
    );

    await expect(
      deleteVisualStudioAssetRecord(prisma, drive, asset.id, "Master Admin", "staff-1"),
    ).rejects.toThrow(ConflictException);
    expect(drive.deleteVisualStudioAsset).not.toHaveBeenCalled();
  });

  it("sets strict nosniff + sandbox CSP headers on both admin preview and public published visual asset responses", async () => {
    const sampleBytes = buildSyntheticPng(64, 64);
    const checksum = createHash("sha256").update(sampleBytes).digest("hex");

    const makeResponseMock = () => {
      const headers = new Map<string, string>();
      const res: any = {
        headers,
        statusCode: 0,
        body: null as Buffer | null,
        setHeader: vi.fn((k: string, v: string) => headers.set(k.toLowerCase(), v)),
        status: vi.fn((code: number) => {
          res.statusCode = code;
          return res;
        }),
        send: vi.fn((payload: Buffer) => {
          res.body = payload;
          return res;
        }),
      };
      return res;
    };

    // 1. Admin preview controller response headers
    const adminReviewMock = {
      getVisualConfigAssetContent: vi.fn().mockResolvedValue({
        buffer: sampleBytes,
        contentType: "image/png",
        sha256Checksum: checksum,
      }),
    };
    const adminController = new AdminReviewController(adminReviewMock as any);
    const adminRes = makeResponseMock();
    await adminController.getVisualConfigAssetContent(SAMPLE_ASSET_ID, adminRes, SESSION);
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(adminRes.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(adminRes.headers.get("cache-control")).toBe("private, max-age=300");
    expect(adminRes.headers.get("etag")).toBe(`"${checksum}"`);

    // 2. Public published asset controller response headers
    const module2ServiceMock = {
      getPublishedVisualConfigAsset: vi.fn().mockResolvedValue({
        buffer: sampleBytes,
        contentType: "image/png",
        sha256Checksum: checksum,
      }),
    };
    const module2Controller = new Module2Controller(module2ServiceMock as any);
    const publicRes = makeResponseMock();
    await module2Controller.getPublishedVisualConfigAsset(SAMPLE_ASSET_ID, publicRes);
    expect(publicRes.statusCode).toBe(200);
    expect(publicRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(publicRes.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(publicRes.headers.get("cache-control")).toBe("public, max-age=3600, immutable");
    expect(publicRes.headers.get("etag")).toBe(`"${checksum}"`);
  });
});
