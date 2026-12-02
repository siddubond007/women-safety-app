import { BadRequestException, ConflictException, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { validateBinaryVisualAsset } from "../src/admin-review/visual-asset-validator.js";
import {
  DEFAULT_VISUAL_CONFIG,
  VISUAL_ASSETS_CONFIG_KEY,
  VISUAL_CONFIG_KEY,
  deleteVisualStudioAssetRecord,
  getPublishedVisualConfig,
  listVisualStudioAssets,
  loadVisualStudioWorkspace,
  publishVisualStudioDraft,
  resolveAdminVisualStudioAssetContent,
  resolvePublishedVisualStudioAssetContent,
  restoreVisualStudioVersionToDraft,
  saveVisualStudioDraft,
  uploadAndPersistVisualStudioAsset,
  validateAndSanitizeVisualConfig,
} from "../src/admin-review/visual-config.helper.js";

function buildSyntheticPng(width: number, height: number, payloadBytes = 128): Buffer {
  // 8-byte signature + 25-byte IHDR chunk + payload padding
  const header = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write("IHDR", 12, "ascii");
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  header[24] = 8; // bit depth
  header[25] = 6; // RGBA
  const body = Buffer.alloc(Math.max(0, payloadBytes), 0xa5);
  return Buffer.concat([header, body]);
}

function buildSyntheticJpeg(width: number, height: number): Buffer {
  // SOI (FF D8) + APP0 (FF E0, len 4, 00 00) + SOF0 (FF C0, len 11, precision 8, height 2B, width 2B, components 3) + EOI (FF D9)
  const buf = Buffer.alloc(23);
  buf[0] = 0xff;
  buf[1] = 0xd8;
  buf[2] = 0xff;
  buf[3] = 0xe0;
  buf.writeUInt16BE(4, 4);
  buf[8] = 0xff;
  buf[9] = 0xc0;
  buf.writeUInt16BE(11, 10);
  buf[12] = 8;
  buf.writeUInt16BE(height, 13);
  buf.writeUInt16BE(width, 15);
  buf[17] = 3;
  buf[21] = 0xff;
  buf[22] = 0xd9;
  return buf;
}

function buildSyntheticWebpVp8x(width: number, height: number): Buffer {
  const buf = Buffer.alloc(32);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(24, 4);
  buf.write("WEBP", 8, "ascii");
  buf.write("VP8X", 12, "ascii");
  buf.writeUInt32LE(10, 16);
  buf.writeUIntLE(width - 1, 24, 3);
  buf.writeUIntLE(height - 1, 27, 3);
  return buf;
}

function createInMemoryPrismaAndDrive() {
  const configRows = new Map<string, Record<string, any>>();
  const auditEvents: Array<Record<string, any>> = [];
  const driveObjects = new Map<string, { buffer: Buffer; contentType: string; sha256Checksum: string }>();

  const prisma = {
    platformConfigSetting: {
      findUnique: vi.fn(async ({ where }: { where: { configKey: string } }) => {
        return configRows.get(where.configKey) ?? null;
      }),
      upsert: vi.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: { configKey: string };
          update: Record<string, any>;
          create: Record<string, any>;
        }) => {
          const existing = configRows.get(where.configKey);
          const nextRow = existing
            ? { ...existing, ...update, updatedAt: new Date() }
            : { ...create, updatedAt: new Date() };
          configRows.set(where.configKey, nextRow);
          return nextRow;
        },
      ),
    },
    auditEvent: {
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        auditEvents.push(data);
        return data;
      }),
    },
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(prisma)),
  };

  const drive = {
    uploadVisualStudioAsset: vi.fn(
      async (params: {
        assetId: string;
        slot: string;
        staffId: string;
        fileName: string;
        contentType: string;
        buffer: Buffer;
      }) => {
        const sha256Checksum = createHash("sha256").update(params.buffer).digest("hex");
        const driveFileId = `gdrive-${params.assetId}`;
        driveObjects.set(driveFileId, {
          buffer: Buffer.from(params.buffer),
          contentType: params.contentType,
          sha256Checksum,
        });
        return {
          provider: "google_drive" as const,
          driveFileId,
          driveFolderId: `folder-${params.slot}`,
          driveFolderPath: `Sakhi Media/visual-studio/${params.slot}`,
          byteSize: params.buffer.length,
          sha256Checksum,
        };
      },
    ),
    downloadFile: vi.fn(async (fileId: string) => {
      const obj = driveObjects.get(fileId);
      if (!obj) {
        throw new Error("Drive file not found");
      }
      return {
        buffer: obj.buffer,
        contentType: obj.contentType,
      };
    }),
    deleteVisualStudioAsset: vi.fn(async (fileId: string) => {
      driveObjects.delete(fileId);
    }),
  };

  return { prisma: prisma as never, drive: drive as never, configRows, auditEvents, driveObjects };
}

describe("Sakhi Visual Studio configuration & binary asset storage (Stage 3)", () => {
  it("sanitizes valid visual config and rejects javascript:, traversal, and inline base64 data: URLs", () => {
    const valid = validateAndSanitizeVisualConfig({
      branding: {
        appName: "  Sakhi Staging  ",
        tagline: "Safer Together",
        logoUrl: "https://cdn.example.com/logo.webp",
        shieldLogoUrl: "/api/v1/module2/visual-config/assets/550e8400-e29b-41d4-a716-446655440000",
      },
      theme: {
        defaultMode: "dark",
        primaryColor: "#5d196a",
        accentRoseColor: "not-a-color",
      },
    });
    expect(valid.branding.appName).toBe("Sakhi Staging");
    expect(valid.branding.shieldLogoUrl).toBe(
      "/api/v1/module2/visual-config/assets/550e8400-e29b-41d4-a716-446655440000",
    );
    expect(valid.theme.defaultMode).toBe("dark");
    expect(valid.theme.primaryColor).toBe("#5D196A");
    expect(valid.theme.accentRoseColor).toBe(DEFAULT_VISUAL_CONFIG.theme.accentRoseColor);

    expect(() =>
      validateAndSanitizeVisualConfig({
        branding: { logoUrl: "javascript:alert(1)" },
      }),
    ).toThrow(/Visual asset URL/);

    expect(() =>
      validateAndSanitizeVisualConfig({
        branding: { logoUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA" },
      }),
    ).toThrow(/Inline base64 data URLs are not permitted/);

    expect(() =>
      validateAndSanitizeVisualConfig({
        dashboard: { heroBannerUrl: "/api/v1/module2/visual-config/assets/../../secret" },
      }),
    ).toThrow(/Visual asset URL/);
  });

  it("returns only published defaults when database is unavailable", async () => {
    const result = await getPublishedVisualConfig({} as never);
    expect(result.schemaVersion).toBe(2);
    expect(result.publishedVersion).toBe(1);
    expect(result.config.branding.appName).toBe("Sakhi");
    expect(result.config.pageContent.auth.createAccountHeading).toBe("Create your account");
    expect(result.config.pageContent.home.communityBadgeText).toBe("YOUR RR COMMUNITY");
    expect((result as Record<string, unknown>).draft).toBeUndefined();
  });

  it("validates PNG (>90 KB), JPEG, and WebP magic bytes and binary dimensions accurately", () => {
    // 96 KB PNG (> old 45 KB / 64 KB JSON limit)
    const largePng = buildSyntheticPng(1080, 1350, 96 * 1024);
    const pngRes = validateBinaryVisualAsset({
      originalname: "rr_brand_banner.png",
      mimetype: "image/png",
      buffer: largePng,
    });
    expect(pngRes.mimeType).toBe("image/png");
    expect(pngRes.widthPx).toBe(1080);
    expect(pngRes.heightPx).toBe(1350);
    expect(pngRes.aspectRatio).toBe("4:5");
    expect(pngRes.byteSize).toBeGreaterThan(96 * 1024);

    const jpegBuf = buildSyntheticJpeg(1200, 600);
    const jpegRes = validateBinaryVisualAsset({
      originalname: "hero-photo.jpeg",
      mimetype: "image/jpeg",
      buffer: jpegBuf,
    });
    expect(jpegRes.mimeType).toBe("image/jpeg");
    expect(jpegRes.widthPx).toBe(1200);
    expect(jpegRes.heightPx).toBe(600);
    expect(jpegRes.aspectRatio).toBe("2:1");
    expect(jpegRes.safeFileName).toBe("hero-photo.jpg");

    const webpBuf = buildSyntheticWebpVp8x(512, 512);
    const webpRes = validateBinaryVisualAsset({
      originalname: "sakhi_logo.webp",
      mimetype: "image/webp",
      buffer: webpBuf,
    });
    expect(webpRes.mimeType).toBe("image/webp");
    expect(webpRes.widthPx).toBe(512);
    expect(webpRes.heightPx).toBe(512);
    expect(webpRes.aspectRatio).toBe("1:1");
  });

  it("rejects extension spoofing, SVG payloads, path traversal filenames, and out-of-range dimensions", () => {
    const pngBuf = buildSyntheticPng(256, 256);
    // Extension mismatch (.jpg for PNG bytes)
    expect(() =>
      validateBinaryVisualAsset({
        originalname: "spoofed.jpg",
        buffer: pngBuf,
      }),
    ).toThrow(BadRequestException);

    // SVG / XML rejected
    expect(() =>
      validateBinaryVisualAsset({
        originalname: "vector.svg",
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>'),
      }),
    ).toThrow(BadRequestException);

    // Path traversal rejected
    expect(() =>
      validateBinaryVisualAsset({
        originalname: "../outside/logo.png",
        buffer: pngBuf,
      }),
    ).toThrow(BadRequestException);

    // Too small (<16px)
    expect(() =>
      validateBinaryVisualAsset({
        originalname: "tiny.png",
        buffer: buildSyntheticPng(8, 8),
      }),
    ).toThrow(/between 16px and 4096px/);
  });

  it("enforces draft vs published binary isolation, SHA-256 integrity, and reference-safe deletion", async () => {
    const { prisma, drive, configRows, auditEvents, driveObjects } = createInMemoryPrismaAndDrive();
    const bannerBuffer = buildSyntheticPng(1200, 675, 80 * 1024);

    // 1. Upload 80 KB binary asset
    const { asset } = await uploadAndPersistVisualStudioAsset(
      prisma,
      drive,
      { originalname: "sakhi_banner.png", mimetype: "image/png", buffer: bannerBuffer },
      "dashboard.hero",
      "Home Hero Banner",
      "Siddhu (ADM-001)",
      "staff-uuid-1",
    );

    expect(asset.publishedUrl).toBe(`/api/v1/module2/visual-config/assets/${asset.id}`);
    expect(asset.adminPreviewUrl).toBe(`/api/v1/admin-review/visual-config/assets/${asset.id}/content`);
    expect(configRows.has(VISUAL_ASSETS_CONFIG_KEY)).toBe(true);
    expect(auditEvents.some((e) => e.action === "visual_studio.asset.uploaded")).toBe(true);

    // 2. Save in draft ONLY — admin preview succeeds, public endpoint MUST 404!
    const draftWithAsset = {
      ...DEFAULT_VISUAL_CONFIG,
      dashboard: {
        ...DEFAULT_VISUAL_CONFIG.dashboard,
        heroBannerUrl: asset.publishedUrl,
      },
    };
    await saveVisualStudioDraft(prisma, draftWithAsset, "Siddhu (ADM-001)", "staff-uuid-1");

    const adminPreview = await resolveAdminVisualStudioAssetContent(prisma, drive, asset.id);
    expect(adminPreview.buffer.equals(bannerBuffer)).toBe(true);
    expect(adminPreview.contentType).toBe("image/png");

    await expect(
      resolvePublishedVisualStudioAssetContent(prisma, drive, asset.id),
    ).rejects.toThrow(NotFoundException);

    // 3. Publish draft — public endpoint now serves the verified binary!
    await publishVisualStudioDraft(
      prisma,
      "Publish hero banner",
      undefined,
      "Siddhu (ADM-001)",
      "staff-uuid-1",
    );
    expect(configRows.has(VISUAL_CONFIG_KEY)).toBe(true);

    const publicAsset = await resolvePublishedVisualStudioAssetContent(prisma, drive, asset.id);
    expect(publicAsset.buffer.equals(bannerBuffer)).toBe(true);
    expect(publicAsset.sha256Checksum).toBe(asset.sha256Checksum);

    // 4. Attempting to delete an asset referenced by live/history config throws 409 Conflict!
    await expect(
      deleteVisualStudioAssetRecord(prisma, drive, asset.id, "Siddhu (ADM-001)", "staff-uuid-1"),
    ).rejects.toThrow(ConflictException);

    // 5. Upload a second unused asset and verify clean deletion
    const unusedBuf = buildSyntheticWebpVp8x(200, 200);
    const { asset: unusedAsset } = await uploadAndPersistVisualStudioAsset(
      prisma,
      drive,
      { originalname: "temp_logo.webp", mimetype: "image/webp", buffer: unusedBuf },
      "brand.logo",
      "Temp Logo",
      "Siddhu (ADM-001)",
      "staff-uuid-1",
    );
    const delRes = await deleteVisualStudioAssetRecord(
      prisma,
      drive,
      unusedAsset.id,
      "Siddhu (ADM-001)",
      "staff-uuid-1",
    );
    expect(delRes.deleted).toBe(true);
    const activeList = await listVisualStudioAssets(prisma);
    expect(activeList.assets.map((a) => a.id)).toEqual([asset.id]);

    // 6. Tampering with stored cloud bytes fails SHA-256 verification
    const storedDriveObj = driveObjects.get(asset.driveFileId)!;
    storedDriveObj.buffer[40] = storedDriveObj.buffer[40]! ^ 0xff;
    await expect(
      resolvePublishedVisualStudioAssetContent(prisma, drive, asset.id),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it("enforces optimistic concurrency locks and detects stale-tab conflicts (Stage 4)", async () => {
    const { prisma } = createInMemoryPrismaAndDrive();

    // Both Tab A and Tab B load initial workspace (publishedVersion: 1, draftRevision: 1)
    const tabA = await loadVisualStudioWorkspace(prisma);
    const tabB = await loadVisualStudioWorkspace(prisma);
    expect(tabA.draftRevision).toBe(1);
    expect(tabA.publishedVersion).toBe(1);

    // Tab A saves draft -> draftRevision becomes 2
    const afterTabASave = await saveVisualStudioDraft(
      prisma,
      {
        ...tabA.draft,
        dashboard: { ...tabA.draft.dashboard, greetingHeadline: "Updated by Tab A" },
      },
      "Admin A",
      "staff-a",
      {
        expectedDraftRevision: tabA.draftRevision,
        expectedPublishedVersion: tabA.publishedVersion,
      },
    );
    expect(afterTabASave.draftRevision).toBe(2);
    expect(afterTabASave.draft.dashboard.greetingHeadline).toBe("Updated by Tab A");

    // Tab B tries to save using stale draftRevision = 1 -> 409 Conflict!
    await expect(
      saveVisualStudioDraft(
        prisma,
        {
          ...tabB.draft,
          dashboard: { ...tabB.draft.dashboard, greetingHeadline: "Stale Tab B Overwrite" },
        },
        "Admin B",
        "staff-b",
        {
          expectedDraftRevision: tabB.draftRevision,
          expectedPublishedVersion: tabB.publishedVersion,
        },
      ),
    ).rejects.toThrow(ConflictException);

    // Verify Tab A's saved draft was NOT overwritten
    const verified = await loadVisualStudioWorkspace(prisma);
    expect(verified.draft.dashboard.greetingHeadline).toBe("Updated by Tab A");
    expect(verified.draftRevision).toBe(2);

    // Tab A publishes atomically -> publishedVersion 2, draftRevision 3
    const afterPublish = await publishVisualStudioDraft(
      prisma,
      "Launch Tab A headline",
      afterTabASave.draft,
      "Admin A",
      "staff-a",
      {
        expectedDraftRevision: afterTabASave.draftRevision,
        expectedPublishedVersion: afterTabASave.publishedVersion,
      },
    );
    expect(afterPublish.publishedVersion).toBe(2);
    expect(afterPublish.draftRevision).toBe(3);

    // Stale publish attempt against v1 -> 409 Conflict!
    await expect(
      publishVisualStudioDraft(
        prisma,
        "Stale publish",
        tabB.draft,
        "Admin B",
        "staff-b",
        {
          expectedDraftRevision: tabB.draftRevision,
          expectedPublishedVersion: tabB.publishedVersion,
        },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it("rejects dangling binary asset references and maps DB serialization errors to 409 Conflict (Stage 4)", async () => {
    const { prisma } = createInMemoryPrismaAndDrive();
    const missingAssetUrl = "/api/v1/module2/visual-config/assets/550e8400-e29b-41d4-a716-446655449999";

    await expect(
      saveVisualStudioDraft(
        prisma,
        {
          ...DEFAULT_VISUAL_CONFIG,
          branding: { ...DEFAULT_VISUAL_CONFIG.branding, logoUrl: missingAssetUrl },
        },
        "Admin A",
        "staff-a",
      ),
    ).rejects.toThrow(BadRequestException);

    const serializationErrorPrisma = {
      platformConfigSetting: { upsert: vi.fn(), findUnique: vi.fn() },
      auditEvent: { create: vi.fn() },
      $transaction: vi.fn(async () => {
        const err = new Error("Transaction failed due to a write conflict or a deadlock") as Error & {
          code?: string;
        };
        err.code = "P2034";
        throw err;
      }),
    };

    await expect(
      publishVisualStudioDraft(
        serializationErrorPrisma as never,
        "Concurrent publish",
        DEFAULT_VISUAL_CONFIG,
        "Admin A",
        "staff-a",
      ),
    ).rejects.toThrow(ConflictException);
  });

  it("restores historical snapshots safely into draft without mutating live published history (Stage 4)", async () => {
    const { prisma, auditEvents } = createInMemoryPrismaAndDrive();

    // Publish v2
    const v2 = await publishVisualStudioDraft(
      prisma,
      "Festive headline",
      {
        ...DEFAULT_VISUAL_CONFIG,
        dashboard: { ...DEFAULT_VISUAL_CONFIG.dashboard, greetingHeadline: "Festive Sakhi" },
      },
      "Admin A",
      "staff-a",
    );
    expect(v2.publishedVersion).toBe(2);

    // Publish v3
    const v3 = await publishVisualStudioDraft(
      prisma,
      "Spring headline",
      {
        ...DEFAULT_VISUAL_CONFIG,
        dashboard: { ...DEFAULT_VISUAL_CONFIG.dashboard, greetingHeadline: "Spring Sakhi" },
      },
      "Admin A",
      "staff-a",
      { expectedDraftRevision: v2.draftRevision, expectedPublishedVersion: v2.publishedVersion },
    );
    expect(v3.publishedVersion).toBe(3);

    // Restore v2 to draft: live remains v3, draft becomes v2 content, audit event recorded
    const restored = await restoreVisualStudioVersionToDraft(
      prisma,
      2,
      "Admin A",
      "staff-a",
      { expectedDraftRevision: v3.draftRevision, expectedPublishedVersion: v3.publishedVersion },
    );
    expect(restored.publishedVersion).toBe(3);
    expect(restored.published.dashboard.greetingHeadline).toBe("Spring Sakhi");
    expect(restored.draft.dashboard.greetingHeadline).toBe("Festive Sakhi");
    expect(restored.draftRevision).toBe(v3.draftRevision + 1);
    expect(
      auditEvents.some(
        (ev) =>
          ev.action === "visual_studio.version.restored_to_draft" &&
          ev.redactedMetadata?.restoredFromVersion === 2,
      ),
    ).toBe(true);

    // Publishing restored draft creates monotonic v4 while keeping v2 and v3 immutable in history
    const v4 = await publishVisualStudioDraft(
      prisma,
      "Rollback to festive theme",
      undefined,
      "Admin A",
      "staff-a",
      {
        expectedDraftRevision: restored.draftRevision,
        expectedPublishedVersion: restored.publishedVersion,
      },
    );
    expect(v4.publishedVersion).toBe(4);
    expect(v4.published.dashboard.greetingHeadline).toBe("Festive Sakhi");
    expect(v4.history.map((h) => h.version)).toEqual([4, 3, 2, 1]);

    // Restoring unknown version throws 404 NotFoundException
    await expect(
      restoreVisualStudioVersionToDraft(prisma, 999, "Admin A", "staff-a"),
    ).rejects.toThrow(NotFoundException);
  });

  it("validates structured pageContent and multiple configurable adSpaces (Stage 5)", () => {
    const sanitized = validateAndSanitizeVisualConfig({
      pageContent: {
        auth: {
          createAccountHeading: "Create your account",
          heroBannerUrl: "/api/v1/module2/visual-config/assets/550e8400-e29b-41d4-a716-446655440000",
          primaryCtaLabel: "Send OTP",
          showGoogleSignIn: true,
        },
        explore: {
          bannerTitle: "Discover Women-Led Circles",
          instagramScrollEnabled: true,
        },
        profile: {
          instagramScrollEnabled: true,
        },
      },
      adSpaces: [
        {
          id: "ad-login-1",
          placement: "login_bottom",
          title: "Women Entrepreneurs Fair",
          subtitle: "Join 200+ verified women-owned brands this weekend.",
          badgeText: "FEATURED",
          imageUrl: "/api/v1/module2/visual-config/assets/550e8400-e29b-41d4-a716-446655440001",
          ctaLabel: "Explore",
          ctaUrl: "/businesses",
          enabled: true,
          displayOrder: 0,
        },
        {
          id: "ad-login-2",
          placement: "home_banner",
          title: "24x7 Safety Helpline Partner",
          subtitle: "Free legal & counseling consultations.",
          badgeText: "PARTNER",
          imageUrl: "https://cdn.example.com/ad2.webp",
          ctaLabel: "Learn more",
          ctaUrl: "https://sakhi.example.com/partner",
          enabled: true,
          displayOrder: 1,
        },
      ],
    });

    expect(sanitized.schemaVersion).toBe(2);
    expect(sanitized.pageContent.auth.createAccountHeading).toBe("Create your account");
    expect(sanitized.pageContent.explore.instagramScrollEnabled).toBe(true);
    expect(sanitized.pageContent.profile.instagramScrollEnabled).toBe(true);
    expect(sanitized.adSpaces).toHaveLength(2);
    expect(sanitized.adSpaces[0]?.placement).toBe("login_bottom");
    expect(sanitized.adSpaces[1]?.ctaUrl).toBe("https://sakhi.example.com/partner");

    // Rejects unsafe javascript: CTA URL in adSpaces
    expect(() =>
      validateAndSanitizeVisualConfig({
        adSpaces: [
          {
            id: "ad-bad",
            placement: "login_bottom",
            title: "Bad Ad",
            ctaUrl: "javascript:alert(1)",
          },
        ],
      }),
    ).toThrow(/Ad CTA URL/);

    // Rejects protocol-relative //evil.com CTA URL
    expect(() =>
      validateAndSanitizeVisualConfig({
        adSpaces: [
          {
            id: "ad-bad-2",
            placement: "home_banner",
            title: "Bad Ad 2",
            ctaUrl: "//evil.example.com/phish",
          },
        ],
      }),
    ).toThrow(/Ad CTA URL/);
  });
});
