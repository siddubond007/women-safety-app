import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import type { PrismaService } from "../database/prisma.service.js";
import type { GoogleDriveStorageService } from "../module2/google-drive-storage.service.js";
import { validateBinaryVisualAsset } from "./visual-asset-validator.js";

export const VISUAL_CONFIG_KEY = "visual_studio_v1";
export const VISUAL_ASSETS_CONFIG_KEY = "visual_studio_assets_v1";

export interface VisualConfigPayload {
  schemaVersion: number;
  branding: {
    appName: string;
    tagline: string;
    logoUrl: string;
    shieldLogoUrl: string;
  };
  theme: {
    defaultMode: "system" | "light" | "dark";
    primaryColor: string;
    accentRoseColor: string;
    backgroundColor: string;
    surfaceColor: string;
  };
  dashboard: {
    greetingHeadline: string;
    greetingSubtitle: string;
    heroBannerUrl: string;
    announcementEnabled: boolean;
    announcementText: string;
    announcementTone: "plum" | "rose" | "mint" | "amber";
  };
  onboardingSlides: Array<{
    id: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    visible: boolean;
  }>;
  moduleBanners: {
    safetyTitle: string;
    safetySubtitle: string;
    wellnessHeroUrl: string;
    communityNotice: string;
  };
  assets: Array<{
    id: string;
    slot: string;
    label: string;
    mimeType: string;
    byteSize: number;
    widthPx: number;
    heightPx: number;
    aspectRatio: string;
    positionMode: "cover" | "contain";
    url: string;
    updatedAt: string;
    updatedBy: string;
  }>;
}

export interface VisualConfigVersionRecord {
  version: number;
  publishedAt: string;
  publishedBy: string;
  changeSummary: string;
  config: VisualConfigPayload;
}

export interface VisualStudioWorkspaceResponse {
  draft: VisualConfigPayload;
  published: VisualConfigPayload;
  publishedVersion: number;
  history: VisualConfigVersionRecord[];
  lastSavedAt: string | null;
}

export const DEFAULT_VISUAL_CONFIG: VisualConfigPayload = {
  schemaVersion: 1,
  branding: {
    appName: "Sakhi",
    tagline: "Safer Women. Stronger Together.",
    logoUrl: "",
    shieldLogoUrl: "",
  },
  theme: {
    defaultMode: "system",
    primaryColor: "#5D196A",
    accentRoseColor: "#B94776",
    backgroundColor: "#FAF0F6",
    surfaceColor: "#FFFFFF",
  },
  dashboard: {
    greetingHeadline: "Welcome back, Sakhi",
    greetingSubtitle: "Your safety, community & wellness circle is here.",
    heroBannerUrl: "",
    announcementEnabled: false,
    announcementText: "Verified 24x7 Safety Helpline & Discreet Support active.",
    announcementTone: "plum",
  },
  onboardingSlides: [
    {
      id: "slide-1",
      title: "Safer Together, Every Step",
      subtitle: "Instant SOS, live location sharing, and verified nearby police support.",
      imageUrl: "",
      visible: true,
    },
    {
      id: "slide-2",
      title: "Trusted Women's Community",
      subtitle: "Connect, share stories, and discover women-owned businesses.",
      imageUrl: "",
      visible: true,
    },
    {
      id: "slide-3",
      title: "Holistic Safety & Wellness",
      subtitle: "Guided breathing, cycle insights, and discreet confidential reporting.",
      imageUrl: "",
      visible: true,
    },
  ],
  moduleBanners: {
    safetyTitle: "Emergency & Personal Safety",
    safetySubtitle: "3-second SOS guard, trusted contacts & verified helplines",
    wellnessHeroUrl: "",
    communityNotice: "Be kind, supportive, and respectful in every Sakhi circle.",
  },
  assets: [],
};

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value === "string" && HEX_COLOR_RE.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}

function sanitizeAssetUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > 512 || trimmed.includes("..") || trimmed.includes("\\")) {
    throw new BadRequestException("Visual asset URL is invalid or exceeds maximum length.");
  }
  if (trimmed.startsWith("data:")) {
    throw new BadRequestException(
      "Inline base64 data URLs are not permitted in visual configuration; upload binary assets via /admin-review/visual-config/assets.",
    );
  }
  if (trimmed.startsWith("https://") || trimmed.startsWith("/api/v1/")) {
    return trimmed;
  }
  throw new BadRequestException("Visual asset URL must use https:// or /api/v1/.");
}

export function validateAndSanitizeVisualConfig(raw: unknown): VisualConfigPayload {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new BadRequestException("Visual configuration payload must be a JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  const branding = (obj.branding ?? {}) as Record<string, unknown>;
  const theme = (obj.theme ?? {}) as Record<string, unknown>;
  const dashboard = (obj.dashboard ?? {}) as Record<string, unknown>;
  const moduleBanners = (obj.moduleBanners ?? {}) as Record<string, unknown>;

  const rawSlides = Array.isArray(obj.onboardingSlides)
    ? obj.onboardingSlides
    : DEFAULT_VISUAL_CONFIG.onboardingSlides;
  const onboardingSlides = rawSlides.slice(0, 6).map((item, idx) => {
    const s = (item ?? {}) as Record<string, unknown>;
    const fallback = DEFAULT_VISUAL_CONFIG.onboardingSlides[idx] ?? DEFAULT_VISUAL_CONFIG.onboardingSlides[0];
    return {
      id: sanitizeText(s.id, `slide-${idx + 1}`, 32) || `slide-${idx + 1}`,
      title: sanitizeText(s.title, fallback?.title ?? "Sakhi", 80),
      subtitle: sanitizeText(s.subtitle, fallback?.subtitle ?? "", 160),
      imageUrl: sanitizeAssetUrl(s.imageUrl),
      visible: typeof s.visible === "boolean" ? s.visible : true,
    };
  });

  const rawAssets = Array.isArray(obj.assets) ? obj.assets : [];
  const assets = rawAssets.slice(0, 24).map((item) => {
    const a = (item ?? {}) as Record<string, unknown>;
    return {
      id: sanitizeText(a.id, randomUUID(), 64),
      slot: sanitizeText(a.slot, "custom", 64),
      label: sanitizeText(a.label, "Visual Asset", 80),
      mimeType: sanitizeText(a.mimeType, "image/webp", 40),
      byteSize: typeof a.byteSize === "number" && a.byteSize >= 0 ? Math.min(a.byteSize, 10_000_000) : 0,
      widthPx: typeof a.widthPx === "number" && a.widthPx >= 0 ? Math.min(a.widthPx, 8192) : 0,
      heightPx: typeof a.heightPx === "number" && a.heightPx >= 0 ? Math.min(a.heightPx, 8192) : 0,
      aspectRatio: sanitizeText(a.aspectRatio, "1:1", 20),
      positionMode: a.positionMode === "contain" ? ("contain" as const) : ("cover" as const),
      url: sanitizeAssetUrl(a.url),
      updatedAt: sanitizeText(a.updatedAt, new Date().toISOString(), 40),
      updatedBy: sanitizeText(a.updatedBy, "Admin", 120),
    };
  });

  const defaultMode =
    theme.defaultMode === "light" || theme.defaultMode === "dark" ? theme.defaultMode : "system";
  const announcementTone =
    dashboard.announcementTone === "rose" ||
    dashboard.announcementTone === "mint" ||
    dashboard.announcementTone === "amber"
      ? dashboard.announcementTone
      : "plum";

  return {
    schemaVersion: 1,
    branding: {
      appName: sanitizeText(branding.appName, DEFAULT_VISUAL_CONFIG.branding.appName, 40) || "Sakhi",
      tagline: sanitizeText(branding.tagline, DEFAULT_VISUAL_CONFIG.branding.tagline, 120),
      logoUrl: sanitizeAssetUrl(branding.logoUrl),
      shieldLogoUrl: sanitizeAssetUrl(branding.shieldLogoUrl),
    },
    theme: {
      defaultMode,
      primaryColor: sanitizeHex(theme.primaryColor, DEFAULT_VISUAL_CONFIG.theme.primaryColor),
      accentRoseColor: sanitizeHex(theme.accentRoseColor, DEFAULT_VISUAL_CONFIG.theme.accentRoseColor),
      backgroundColor: sanitizeHex(theme.backgroundColor, DEFAULT_VISUAL_CONFIG.theme.backgroundColor),
      surfaceColor: sanitizeHex(theme.surfaceColor, DEFAULT_VISUAL_CONFIG.theme.surfaceColor),
    },
    dashboard: {
      greetingHeadline: sanitizeText(
        dashboard.greetingHeadline,
        DEFAULT_VISUAL_CONFIG.dashboard.greetingHeadline,
        80,
      ),
      greetingSubtitle: sanitizeText(
        dashboard.greetingSubtitle,
        DEFAULT_VISUAL_CONFIG.dashboard.greetingSubtitle,
        140,
      ),
      heroBannerUrl: sanitizeAssetUrl(dashboard.heroBannerUrl),
      announcementEnabled: Boolean(dashboard.announcementEnabled),
      announcementText: sanitizeText(
        dashboard.announcementText,
        DEFAULT_VISUAL_CONFIG.dashboard.announcementText,
        180,
      ),
      announcementTone,
    },
    onboardingSlides,
    moduleBanners: {
      safetyTitle: sanitizeText(
        moduleBanners.safetyTitle,
        DEFAULT_VISUAL_CONFIG.moduleBanners.safetyTitle,
        80,
      ),
      safetySubtitle: sanitizeText(
        moduleBanners.safetySubtitle,
        DEFAULT_VISUAL_CONFIG.moduleBanners.safetySubtitle,
        140,
      ),
      wellnessHeroUrl: sanitizeAssetUrl(moduleBanners.wellnessHeroUrl),
      communityNotice: sanitizeText(
        moduleBanners.communityNotice,
        DEFAULT_VISUAL_CONFIG.moduleBanners.communityNotice,
        180,
      ),
    },
    assets,
  };
}

function defaultWorkspace(): VisualStudioWorkspaceResponse {
  const clone = JSON.parse(JSON.stringify(DEFAULT_VISUAL_CONFIG)) as VisualConfigPayload;
  return {
    draft: clone,
    published: JSON.parse(JSON.stringify(DEFAULT_VISUAL_CONFIG)) as VisualConfigPayload,
    publishedVersion: 1,
    history: [
      {
        version: 1,
        publishedAt: new Date().toISOString(),
        publishedBy: "Sakhi Baseline",
        changeSummary: "Initial Sakhi Liquid Glass baseline configuration",
        config: JSON.parse(JSON.stringify(DEFAULT_VISUAL_CONFIG)) as VisualConfigPayload,
      },
    ],
    lastSavedAt: null,
  };
}

export async function loadVisualStudioWorkspace(
  prisma: PrismaService,
): Promise<VisualStudioWorkspaceResponse> {
  const anyPrisma = prisma as unknown as Record<string, any>;
  if (!anyPrisma?.platformConfigSetting?.findUnique) {
    return defaultWorkspace();
  }
  try {
    const row = await anyPrisma.platformConfigSetting.findUnique({
      where: { configKey: VISUAL_CONFIG_KEY },
    });
    if (!row) return defaultWorkspace();
    const flags = (row.featureFlags ?? {}) as Record<string, unknown>;
    const limits = (row.mediaUploadLimits ?? {}) as Record<string, unknown>;
    const draft = flags.draft ? validateAndSanitizeVisualConfig(flags.draft) : defaultWorkspace().draft;
    const published = flags.published
      ? validateAndSanitizeVisualConfig(flags.published)
      : defaultWorkspace().published;
    const publishedVersion =
      typeof flags.publishedVersion === "number" && flags.publishedVersion >= 1
        ? flags.publishedVersion
        : 1;
    const history = Array.isArray(limits.history)
      ? (limits.history as VisualConfigVersionRecord[])
      : defaultWorkspace().history;
    return {
      draft,
      published,
      publishedVersion,
      history,
      lastSavedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
    };
  } catch {
    return defaultWorkspace();
  }
}

export async function saveVisualStudioDraft(
  prisma: PrismaService,
  rawDraft: unknown,
  actorLabel: string,
  actorStaffId?: string,
): Promise<VisualStudioWorkspaceResponse> {
  const sanitizedDraft = validateAndSanitizeVisualConfig(rawDraft);
  const current = await loadVisualStudioWorkspace(prisma);
  const next: VisualStudioWorkspaceResponse = {
    ...current,
    draft: sanitizedDraft,
    lastSavedAt: new Date().toISOString(),
  };

  const anyPrisma = prisma as unknown as Record<string, any>;
  if (!anyPrisma?.platformConfigSetting?.upsert || !anyPrisma?.auditEvent?.create || typeof anyPrisma.$transaction !== "function") {
    throw new ServiceUnavailableException("Visual configuration persistence requires database transaction support.");
  }

  await anyPrisma.$transaction(async (tx: Record<string, any>) => {
    await tx.platformConfigSetting.upsert({
      where: { configKey: VISUAL_CONFIG_KEY },
      update: {
        featureFlags: {
          draft: next.draft,
          published: next.published,
          publishedVersion: next.publishedVersion,
        },
        mediaUploadLimits: { history: next.history },
        announcementBanner: next.published.dashboard.announcementEnabled
          ? next.published.dashboard.announcementText
          : null,
        updatedBy: actorLabel,
      },
      create: {
        configKey: VISUAL_CONFIG_KEY,
        featureFlags: {
          draft: next.draft,
          published: next.published,
          publishedVersion: next.publishedVersion,
        },
        mediaUploadLimits: { history: next.history },
        businessCategories: [],
        announcementBanner: next.published.dashboard.announcementEnabled
          ? next.published.dashboard.announcementText
          : null,
        updatedBy: actorLabel,
      },
    });
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: actorStaffId ?? null,
        action: "visual_studio.draft.saved",
        targetType: "platform_config_setting",
        targetId: VISUAL_CONFIG_KEY,
        outcome: "updated",
        requestId: randomUUID(),
        redactedMetadata: {
          publishedVersion: next.publishedVersion,
          assetCount: next.draft.assets.length,
        },
      },
    });
  });

  return next;
}

export async function publishVisualStudioDraft(
  prisma: PrismaService,
  changeSummary: unknown,
  rawDraftOverride: unknown,
  actorLabel: string,
  actorStaffId?: string,
): Promise<VisualStudioWorkspaceResponse> {
  const current = await loadVisualStudioWorkspace(prisma);
  const toPublish = rawDraftOverride
    ? validateAndSanitizeVisualConfig(rawDraftOverride)
    : current.draft;
  const nextVersion = current.publishedVersion + 1;
  const summary =
    sanitizeText(changeSummary, "", 200) || `Published visual configuration v${nextVersion}`;
  const record: VisualConfigVersionRecord = {
    version: nextVersion,
    publishedAt: new Date().toISOString(),
    publishedBy: actorLabel,
    changeSummary: summary,
    config: toPublish,
  };
  const next: VisualStudioWorkspaceResponse = {
    draft: JSON.parse(JSON.stringify(toPublish)) as VisualConfigPayload,
    published: toPublish,
    publishedVersion: nextVersion,
    history: [record, ...current.history].slice(0, 20),
    lastSavedAt: record.publishedAt,
  };

  const anyPrisma = prisma as unknown as Record<string, any>;
  if (!anyPrisma?.platformConfigSetting?.upsert || !anyPrisma?.auditEvent?.create || typeof anyPrisma.$transaction !== "function") {
    throw new ServiceUnavailableException("Visual configuration publishing requires database transaction support.");
  }

  await anyPrisma.$transaction(async (tx: Record<string, any>) => {
    await tx.platformConfigSetting.upsert({
      where: { configKey: VISUAL_CONFIG_KEY },
      update: {
        featureFlags: {
          draft: next.draft,
          published: next.published,
          publishedVersion: next.publishedVersion,
        },
        mediaUploadLimits: { history: next.history },
        announcementBanner: next.published.dashboard.announcementEnabled
          ? next.published.dashboard.announcementText
          : null,
        updatedBy: actorLabel,
      },
      create: {
        configKey: VISUAL_CONFIG_KEY,
        featureFlags: {
          draft: next.draft,
          published: next.published,
          publishedVersion: next.publishedVersion,
        },
        mediaUploadLimits: { history: next.history },
        businessCategories: [],
        announcementBanner: next.published.dashboard.announcementEnabled
          ? next.published.dashboard.announcementText
          : null,
        updatedBy: actorLabel,
      },
    });
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: actorStaffId ?? null,
        action: "visual_studio.config.published",
        targetType: "platform_config_setting",
        targetId: VISUAL_CONFIG_KEY,
        outcome: "published",
        requestId: randomUUID(),
        redactedMetadata: {
          publishedVersion: next.publishedVersion,
          changeSummary: summary,
        },
      },
    });
  });

  return next;
}

export async function getPublishedVisualConfig(prisma: PrismaService) {
  const workspace = await loadVisualStudioWorkspace(prisma);
  return {
    schemaVersion: workspace.published.schemaVersion,
    publishedVersion: workspace.publishedVersion,
    config: workspace.published,
  };
}


// ---------------------------------------------------------------------------
// Stage 3: Binary Visual Asset Catalog & Secure Google Drive Storage
// ---------------------------------------------------------------------------

export interface VisualStudioStoredAssetRecord {
  id: string;
  slot: string;
  label: string;
  originalFileName: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  byteSize: number;
  widthPx: number;
  heightPx: number;
  aspectRatio: string;
  sha256Checksum: string;
  driveFileId: string;
  driveFolderId: string;
  driveFolderPath: string;
  adminPreviewUrl: string;
  publishedUrl: string;
  uploadedAt: string;
  uploadedBy: string;
  deletedAt: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertValidAssetId(assetId: string): string {
  const trimmed = String(assetId ?? "").trim();
  if (!UUID_RE.test(trimmed)) {
    throw new BadRequestException("Invalid visual asset identifier.");
  }
  return trimmed;
}

async function readAssetCatalog(prisma: PrismaService): Promise<VisualStudioStoredAssetRecord[]> {
  const anyPrisma = prisma as unknown as Record<string, any>;
  if (!anyPrisma?.platformConfigSetting?.findUnique) return [];
  try {
    const row = await anyPrisma.platformConfigSetting.findUnique({
      where: { configKey: VISUAL_ASSETS_CONFIG_KEY },
    });
    if (!row) return [];
    const flags = (row.featureFlags ?? {}) as Record<string, unknown>;
    return Array.isArray(flags.assets) ? (flags.assets as VisualStudioStoredAssetRecord[]) : [];
  } catch {
    return [];
  }
}

function configReferencesAsset(config: VisualConfigPayload, assetId: string): boolean {
  const needle = `/visual-config/assets/${assetId}`;
  const serialized = JSON.stringify(config);
  return serialized.includes(needle) || config.assets.some((a) => a.id === assetId);
}

export async function listVisualStudioAssets(
  prisma: PrismaService,
): Promise<{ assets: VisualStudioStoredAssetRecord[] }> {
  const catalog = await readAssetCatalog(prisma);
  return {
    assets: catalog.filter((a) => !a.deletedAt),
  };
}

export async function uploadAndPersistVisualStudioAsset(
  prisma: PrismaService,
  drive: GoogleDriveStorageService | undefined,
  file: { originalname: string; mimetype?: string; buffer: Buffer; size?: number },
  slotRaw: unknown,
  labelRaw: unknown,
  actorLabel: string,
  actorStaffId?: string,
): Promise<{ asset: VisualStudioStoredAssetRecord }> {
  if (!drive) {
    throw new ServiceUnavailableException("Visual Studio binary storage service is unavailable.");
  }
  const validated = validateBinaryVisualAsset(file);
  const slot = sanitizeText(slotRaw, "custom", 64).replace(/[^a-zA-Z0-9._-]/g, "_") || "custom";
  const label = sanitizeText(labelRaw, "Visual Asset", 80) || "Visual Asset";
  const assetId = randomUUID();

  const anyPrisma = prisma as unknown as Record<string, any>;
  if (
    !anyPrisma?.platformConfigSetting?.upsert ||
    !anyPrisma?.auditEvent?.create ||
    typeof anyPrisma.$transaction !== "function"
  ) {
    throw new ServiceUnavailableException(
      "Visual asset metadata persistence requires database transaction support.",
    );
  }

  const stored = await drive.uploadVisualStudioAsset({
    assetId,
    slot,
    staffId: actorStaffId ?? "super-admin",
    fileName: validated.safeFileName,
    contentType: validated.mimeType,
    buffer: file.buffer,
  });

  const record: VisualStudioStoredAssetRecord = {
    id: assetId,
    slot,
    label,
    originalFileName: validated.safeFileName,
    mimeType: validated.mimeType,
    byteSize: validated.byteSize,
    widthPx: validated.widthPx,
    heightPx: validated.heightPx,
    aspectRatio: validated.aspectRatio,
    sha256Checksum: stored.sha256Checksum,
    driveFileId: stored.driveFileId,
    driveFolderId: stored.driveFolderId,
    driveFolderPath: stored.driveFolderPath,
    adminPreviewUrl: `/api/v1/admin-review/visual-config/assets/${assetId}/content`,
    publishedUrl: `/api/v1/module2/visual-config/assets/${assetId}`,
    uploadedAt: new Date().toISOString(),
    uploadedBy: actorLabel,
    deletedAt: null,
  };

  try {
    const existing = await readAssetCatalog(prisma);
    const nextAssets = [record, ...existing].slice(0, 200);
    await anyPrisma.$transaction(async (tx: Record<string, any>) => {
      await tx.platformConfigSetting.upsert({
        where: { configKey: VISUAL_ASSETS_CONFIG_KEY },
        update: {
          featureFlags: { assets: nextAssets },
          updatedBy: actorLabel,
        },
        create: {
          configKey: VISUAL_ASSETS_CONFIG_KEY,
          featureFlags: { assets: nextAssets },
          mediaUploadLimits: {},
          businessCategories: [],
          updatedBy: actorLabel,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: actorStaffId ?? null,
          action: "visual_studio.asset.uploaded",
          targetType: "visual_studio_asset",
          targetId: assetId,
          outcome: "uploaded",
          requestId: randomUUID(),
          redactedMetadata: {
            slot,
            mimeType: record.mimeType,
            byteSize: record.byteSize,
            widthPx: record.widthPx,
            heightPx: record.heightPx,
            sha256Checksum: record.sha256Checksum,
          },
        },
      });
    });
  } catch (err) {
    // Best-effort cleanup of orphaned Drive object if DB transaction fails
    await drive.deleteVisualStudioAsset(stored.driveFileId).catch(() => undefined);
    throw err;
  }

  return { asset: record };
}

async function downloadAndVerifyAsset(
  drive: GoogleDriveStorageService | undefined,
  record: VisualStudioStoredAssetRecord,
): Promise<{ buffer: Buffer; contentType: string; sha256Checksum: string }> {
  if (!drive) {
    throw new ServiceUnavailableException("Visual Studio storage service is unavailable.");
  }
  const downloaded = await drive.downloadFile(record.driveFileId);
  const actualSha = createHash("sha256").update(downloaded.buffer).digest("hex");
  if (
    downloaded.buffer.length !== record.byteSize ||
    actualSha !== record.sha256Checksum
  ) {
    throw new ServiceUnavailableException(
      "Visual asset integrity verification failed.",
    );
  }
  return {
    buffer: downloaded.buffer,
    contentType: record.mimeType,
    sha256Checksum: record.sha256Checksum,
  };
}

export async function resolveAdminVisualStudioAssetContent(
  prisma: PrismaService,
  drive: GoogleDriveStorageService | undefined,
  rawAssetId: string,
): Promise<{ buffer: Buffer; contentType: string; sha256Checksum: string }> {
  const assetId = assertValidAssetId(rawAssetId);
  const catalog = await readAssetCatalog(prisma);
  const record = catalog.find((a) => a.id === assetId && !a.deletedAt);
  if (!record) {
    throw new NotFoundException("Visual Studio asset not found.");
  }
  return downloadAndVerifyAsset(drive, record);
}

export async function resolvePublishedVisualStudioAssetContent(
  prisma: PrismaService,
  drive: GoogleDriveStorageService | undefined,
  rawAssetId: string,
): Promise<{ buffer: Buffer; contentType: string; sha256Checksum: string }> {
  const assetId = assertValidAssetId(rawAssetId);
  const workspace = await loadVisualStudioWorkspace(prisma);
  if (!configReferencesAsset(workspace.published, assetId)) {
    throw new NotFoundException("Published visual asset not found.");
  }
  const catalog = await readAssetCatalog(prisma);
  const record = catalog.find((a) => a.id === assetId && !a.deletedAt);
  if (!record) {
    throw new NotFoundException("Published visual asset record not found.");
  }
  return downloadAndVerifyAsset(drive, record);
}

export async function deleteVisualStudioAssetRecord(
  prisma: PrismaService,
  drive: GoogleDriveStorageService | undefined,
  rawAssetId: string,
  actorLabel: string,
  actorStaffId?: string,
): Promise<{ deleted: true; assetId: string }> {
  const assetId = assertValidAssetId(rawAssetId);
  const workspace = await loadVisualStudioWorkspace(prisma);
  if (configReferencesAsset(workspace.published, assetId)) {
    throw new ConflictException(
      "Cannot delete a visual asset that is currently referenced by the live published configuration.",
    );
  }
  if (workspace.history.some((h) => configReferencesAsset(h.config, assetId))) {
    throw new ConflictException(
      "Cannot delete a visual asset that is still referenced by a published configuration history snapshot.",
    );
  }

  const catalog = await readAssetCatalog(prisma);
  const record = catalog.find((a) => a.id === assetId && !a.deletedAt);
  if (!record) {
    throw new NotFoundException("Visual Studio asset not found.");
  }

  const anyPrisma = prisma as unknown as Record<string, any>;
  if (
    !anyPrisma?.platformConfigSetting?.upsert ||
    !anyPrisma?.auditEvent?.create ||
    typeof anyPrisma.$transaction !== "function"
  ) {
    throw new ServiceUnavailableException(
      "Visual asset deletion requires database transaction support.",
    );
  }

  if (drive) {
    await drive.deleteVisualStudioAsset(record.driveFileId);
  }

  const deletedAt = new Date().toISOString();
  const nextAssets = catalog.map((a) =>
    a.id === assetId ? { ...a, deletedAt } : a,
  );

  await anyPrisma.$transaction(async (tx: Record<string, any>) => {
    await tx.platformConfigSetting.upsert({
      where: { configKey: VISUAL_ASSETS_CONFIG_KEY },
      update: {
        featureFlags: { assets: nextAssets },
        updatedBy: actorLabel,
      },
      create: {
        configKey: VISUAL_ASSETS_CONFIG_KEY,
        featureFlags: { assets: nextAssets },
        mediaUploadLimits: {},
        businessCategories: [],
        updatedBy: actorLabel,
      },
    });
    await tx.auditEvent.create({
      data: {
        actorType: "ADMIN",
        actorId: actorStaffId ?? null,
        action: "visual_studio.asset.deleted",
        targetType: "visual_studio_asset",
        targetId: assetId,
        outcome: "deleted",
        requestId: randomUUID(),
        redactedMetadata: {
          slot: record.slot,
          mimeType: record.mimeType,
          byteSize: record.byteSize,
        },
      },
    });
  });

  return { deleted: true, assetId };
}
