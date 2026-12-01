import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { PrismaService } from "../database/prisma.service.js";

export const VISUAL_CONFIG_KEY = "visual_studio_v1";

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
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/api/v1/") ||
    trimmed.startsWith("data:image/png;base64,") ||
    trimmed.startsWith("data:image/jpeg;base64,") ||
    trimmed.startsWith("data:image/webp;base64,") ||
    trimmed.startsWith("data:image/svg+xml;base64,")
  ) {
    return trimmed;
  }
  throw new BadRequestException("Visual asset URL must use https://, /api/v1/, or a validated image data URI.");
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
