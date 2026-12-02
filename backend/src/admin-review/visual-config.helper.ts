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

export type VisualAdPlacement =
  | "login_bottom"
  | "home_banner"
  | "explore_feed"
  | "community_feed";

export interface VisualAdSpaceItem {
  id: string;
  placement: VisualAdPlacement;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  enabled: boolean;
  displayOrder: number;
  startsAt: string | null;
  endsAt: string | null;
}

export interface VisualPageContentConfig {
  auth: {
    createAccountHeading: string;
    createAccountSubtitle: string;
    signInHeading: string;
    heroBannerUrl: string;
    primaryCtaLabel: string;
    showGoogleSignIn: boolean;
  };
  home: {
    communityBadgeText: string;
    safetyConcernBadge: string;
    safetyConcernTitle: string;
    safetyConcernSubtitle: string;
    safetyConcernBannerUrl: string;
    safetyConcernPrimaryCta: string;
    safetyConcernSecondaryCta: string;
    verificationCardTitle: string;
    verificationCardSubtitle: string;
    verificationCardVisible: boolean;
    forYouSectionTitle: string;
  };
  explore: {
    headerTitle: string;
    bannerTitle: string;
    bannerSubtitle: string;
    bannerImageUrl: string;
    instagramScrollEnabled: boolean;
  };
  profile: {
    bannerImageUrl: string;
    tagline: string;
    instagramScrollEnabled: boolean;
  };
}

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
  pageContent: VisualPageContentConfig;
  adSpaces: VisualAdSpaceItem[];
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
  draftRevision: number;
  history: VisualConfigVersionRecord[];
  lastSavedAt: string | null;
}

export interface VisualConfigConcurrencyOptions {
  expectedDraftRevision?: unknown;
  expectedPublishedVersion?: unknown;
  expectedLastSavedAt?: unknown;
}

export const DEFAULT_VISUAL_CONFIG: VisualConfigPayload = {
  schemaVersion: 2,
  branding: {
    appName: "Sakhi",
    tagline: "A safe space for every woman",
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
    greetingHeadline: "Good Morning, Sakhi!",
    greetingSubtitle: "A safer, stronger, and more connected community for you.",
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
  pageContent: {
    auth: {
      createAccountHeading: "Create your account",
      createAccountSubtitle: "A safe space for every woman",
      signInHeading: "Sign in to your account",
      heroBannerUrl: "",
      primaryCtaLabel: "Send OTP",
      showGoogleSignIn: true,
    },
    home: {
      communityBadgeText: "YOUR RR COMMUNITY",
      safetyConcernBadge: "100% PRIVATE • SAFE VOICE",
      safetyConcernTitle: "Report a Safety Concern",
      safetyConcernSubtitle:
        "Privately report harassment, stalking, cyberbullying, or workplace issues—anonymously or confidentially.",
      safetyConcernBannerUrl: "",
      safetyConcernPrimaryCta: "Report Safely",
      safetyConcernSecondaryCta: "Track My Report",
      verificationCardTitle: "Female Eligibility Verification",
      verificationCardSubtitle:
        "Open Decentro DigiLocker verification or run the staging demo",
      verificationCardVisible: true,
      forYouSectionTitle: "For You Today",
    },
    explore: {
      headerTitle: "Explore",
      bannerTitle: "Discover Verified Circles & Guides",
      bannerSubtitle: "Curated safety guides, wellness hubs, and women-led stories.",
      bannerImageUrl: "",
      instagramScrollEnabled: true,
    },
    profile: {
      bannerImageUrl: "",
      tagline: "Verified Member",
      instagramScrollEnabled: true,
    },
  },
  adSpaces: [],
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
  if (trimmed.toLowerCase().startsWith("data:")) {
    throw new BadRequestException(
      "Inline base64 data URLs are not permitted in visual configuration; upload binary assets via /admin-review/visual-config/assets.",
    );
  }
  if (trimmed.startsWith("https://") || trimmed.startsWith("/api/v1/")) {
    return trimmed;
  }
  throw new BadRequestException("Visual asset URL must use https:// or /api/v1/.");
}

function sanitizeCtaUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > 512 || trimmed.includes("..") || trimmed.includes("\\")) {
    throw new BadRequestException("Ad CTA URL is invalid or exceeds maximum length.");
  }
  if (trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) {
      throw new BadRequestException("Ad CTA URL must use https:// or an internal app route.");
    }
    return trimmed;
  }
  throw new BadRequestException("Ad CTA URL must use https:// or an internal /route.");
}

function sanitizeOptionalIsoTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value.trim());
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException("Ad schedule timestamp must be a valid ISO-8601 date.");
  }
  return parsed.toISOString();
}

function sanitizeAdPlacement(value: unknown): VisualAdPlacement {
  if (
    value === "login_bottom" ||
    value === "home_banner" ||
    value === "explore_feed" ||
    value === "community_feed"
  ) {
    return value;
  }
  return "login_bottom";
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
  const rawPageContent = (obj.pageContent ?? {}) as Record<string, unknown>;
  const rawAuthPage = (rawPageContent.auth ?? {}) as Record<string, unknown>;
  const rawHomePage = (rawPageContent.home ?? {}) as Record<string, unknown>;
  const rawExplorePage = (rawPageContent.explore ?? {}) as Record<string, unknown>;
  const rawProfilePage = (rawPageContent.profile ?? {}) as Record<string, unknown>;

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

  const rawAds = Array.isArray(obj.adSpaces) ? obj.adSpaces : [];
  const adSpaces: VisualAdSpaceItem[] = rawAds.slice(0, 20).map((item, idx) => {
    const ad = (item ?? {}) as Record<string, unknown>;
    return {
      id: sanitizeText(ad.id, `ad-${idx + 1}`, 64) || `ad-${idx + 1}`,
      placement: sanitizeAdPlacement(ad.placement),
      title: sanitizeText(ad.title, `Featured Announcement ${idx + 1}`, 80) || `Featured Ad ${idx + 1}`,
      subtitle: sanitizeText(ad.subtitle, "", 180),
      badgeText: sanitizeText(ad.badgeText, "SPONSORED", 28),
      imageUrl: sanitizeAssetUrl(ad.imageUrl),
      ctaLabel: sanitizeText(ad.ctaLabel, "Learn more", 36),
      ctaUrl: sanitizeCtaUrl(ad.ctaUrl),
      enabled: typeof ad.enabled === "boolean" ? ad.enabled : true,
      displayOrder:
        typeof ad.displayOrder === "number" && Number.isFinite(ad.displayOrder)
          ? Math.max(0, Math.min(999, Math.round(ad.displayOrder)))
          : idx,
      startsAt: sanitizeOptionalIsoTimestamp(ad.startsAt),
      endsAt: sanitizeOptionalIsoTimestamp(ad.endsAt),
    };
  });

  const rawAssets = Array.isArray(obj.assets) ? obj.assets : [];
  const assets = rawAssets.slice(0, 48).map((item) => {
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

  const defPage = DEFAULT_VISUAL_CONFIG.pageContent;

  return {
    schemaVersion: 2,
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
    pageContent: {
      auth: {
        createAccountHeading: sanitizeText(
          rawAuthPage.createAccountHeading,
          defPage.auth.createAccountHeading,
          64,
        ) || defPage.auth.createAccountHeading,
        createAccountSubtitle: sanitizeText(
          rawAuthPage.createAccountSubtitle,
          defPage.auth.createAccountSubtitle,
          120,
        ),
        signInHeading: sanitizeText(
          rawAuthPage.signInHeading,
          defPage.auth.signInHeading,
          64,
        ) || defPage.auth.signInHeading,
        heroBannerUrl: sanitizeAssetUrl(rawAuthPage.heroBannerUrl),
        primaryCtaLabel: sanitizeText(
          rawAuthPage.primaryCtaLabel,
          defPage.auth.primaryCtaLabel,
          32,
        ) || defPage.auth.primaryCtaLabel,
        showGoogleSignIn:
          typeof rawAuthPage.showGoogleSignIn === "boolean"
            ? rawAuthPage.showGoogleSignIn
            : defPage.auth.showGoogleSignIn,
      },
      home: {
        communityBadgeText: sanitizeText(
          rawHomePage.communityBadgeText,
          defPage.home.communityBadgeText,
          48,
        ),
        safetyConcernBadge: sanitizeText(
          rawHomePage.safetyConcernBadge,
          defPage.home.safetyConcernBadge,
          48,
        ),
        safetyConcernTitle: sanitizeText(
          rawHomePage.safetyConcernTitle,
          defPage.home.safetyConcernTitle,
          80,
        ),
        safetyConcernSubtitle: sanitizeText(
          rawHomePage.safetyConcernSubtitle,
          defPage.home.safetyConcernSubtitle,
          200,
        ),
        safetyConcernBannerUrl: sanitizeAssetUrl(rawHomePage.safetyConcernBannerUrl),
        safetyConcernPrimaryCta: sanitizeText(
          rawHomePage.safetyConcernPrimaryCta,
          defPage.home.safetyConcernPrimaryCta,
          36,
        ),
        safetyConcernSecondaryCta: sanitizeText(
          rawHomePage.safetyConcernSecondaryCta,
          defPage.home.safetyConcernSecondaryCta,
          36,
        ),
        verificationCardTitle: sanitizeText(
          rawHomePage.verificationCardTitle,
          defPage.home.verificationCardTitle,
          80,
        ),
        verificationCardSubtitle: sanitizeText(
          rawHomePage.verificationCardSubtitle,
          defPage.home.verificationCardSubtitle,
          160,
        ),
        verificationCardVisible:
          typeof rawHomePage.verificationCardVisible === "boolean"
            ? rawHomePage.verificationCardVisible
            : defPage.home.verificationCardVisible,
        forYouSectionTitle: sanitizeText(
          rawHomePage.forYouSectionTitle,
          defPage.home.forYouSectionTitle,
          48,
        ),
      },
      explore: {
        headerTitle: sanitizeText(
          rawExplorePage.headerTitle,
          defPage.explore.headerTitle,
          48,
        ),
        bannerTitle: sanitizeText(
          rawExplorePage.bannerTitle,
          defPage.explore.bannerTitle,
          80,
        ),
        bannerSubtitle: sanitizeText(
          rawExplorePage.bannerSubtitle,
          defPage.explore.bannerSubtitle,
          160,
        ),
        bannerImageUrl: sanitizeAssetUrl(rawExplorePage.bannerImageUrl),
        instagramScrollEnabled:
          typeof rawExplorePage.instagramScrollEnabled === "boolean"
            ? rawExplorePage.instagramScrollEnabled
            : defPage.explore.instagramScrollEnabled,
      },
      profile: {
        bannerImageUrl: sanitizeAssetUrl(rawProfilePage.bannerImageUrl),
        tagline: sanitizeText(
          rawProfilePage.tagline,
          defPage.profile.tagline,
          64,
        ),
        instagramScrollEnabled:
          typeof rawProfilePage.instagramScrollEnabled === "boolean"
            ? rawProfilePage.instagramScrollEnabled
            : defPage.profile.instagramScrollEnabled,
      },
    },
    adSpaces,
    assets,
  };
}

function defaultWorkspace(): VisualStudioWorkspaceResponse {
  const clone = JSON.parse(JSON.stringify(DEFAULT_VISUAL_CONFIG)) as VisualConfigPayload;
  return {
    draft: clone,
    published: JSON.parse(JSON.stringify(DEFAULT_VISUAL_CONFIG)) as VisualConfigPayload,
    publishedVersion: 1,
    draftRevision: 1,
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

function parseOptionalExpectedInteger(value: unknown, fieldName: string): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d+$/.test(value.trim())
        ? Number.parseInt(value.trim(), 10)
        : NaN;
  if (!Number.isInteger(num) || num < 1) {
    throw new BadRequestException(`${fieldName} must be a positive integer.`);
  }
  return num;
}

function assertOptimisticConcurrency(
  current: VisualStudioWorkspaceResponse,
  concurrency?: VisualConfigConcurrencyOptions,
): void {
  if (!concurrency) return;
  const expectedDraftRevision = parseOptionalExpectedInteger(
    concurrency.expectedDraftRevision,
    "expectedDraftRevision",
  );
  const expectedPublishedVersion = parseOptionalExpectedInteger(
    concurrency.expectedPublishedVersion,
    "expectedPublishedVersion",
  );

  if (
    expectedPublishedVersion !== undefined &&
    expectedPublishedVersion !== current.publishedVersion
  ) {
    throw new ConflictException(
      `Visual configuration version conflict: expected live v${expectedPublishedVersion}, but v${current.publishedVersion} is now published. Reload the latest workspace before applying changes.`,
    );
  }
  if (
    expectedDraftRevision !== undefined &&
    expectedDraftRevision !== current.draftRevision
  ) {
    throw new ConflictException(
      `Visual Studio draft conflict: expected draft revision #${expectedDraftRevision}, but revision #${current.draftRevision} was saved in another session. Reload the latest workspace to avoid overwriting changes.`,
    );
  }
  if (
    typeof concurrency.expectedLastSavedAt === "string" &&
    concurrency.expectedLastSavedAt.trim().length > 0 &&
    current.lastSavedAt !== null &&
    concurrency.expectedLastSavedAt.trim() !== current.lastSavedAt
  ) {
    throw new ConflictException(
      "Visual Studio workspace was updated in another session since your last sync. Reload the latest workspace before saving.",
    );
  }
}

const INTERNAL_ASSET_URL_RE =
  /\/visual-config\/assets\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;

function extractReferencedInternalAssetIds(config: VisualConfigPayload): string[] {
  const serialized = JSON.stringify(config);
  const ids = new Set<string>();
  for (const match of serialized.matchAll(INTERNAL_ASSET_URL_RE)) {
    if (match[1]) ids.add(match[1].toLowerCase());
  }
  return Array.from(ids);
}

async function assertReferencedAssetsExist(
  client: Record<string, any>,
  config: VisualConfigPayload,
): Promise<void> {
  const referencedIds = extractReferencedInternalAssetIds(config);
  if (referencedIds.length === 0) return;
  if (!client?.platformConfigSetting?.findUnique) return;

  const catalogRow = await client.platformConfigSetting.findUnique({
    where: { configKey: VISUAL_ASSETS_CONFIG_KEY },
  });
  const flags = (catalogRow?.featureFlags ?? {}) as Record<string, unknown>;
  const activeAssets = Array.isArray(flags.assets)
    ? (flags.assets as VisualStudioStoredAssetRecord[]).filter((a) => !a.deletedAt)
    : [];
  const activeIds = new Set(activeAssets.map((a) => a.id.toLowerCase()));

  for (const id of referencedIds) {
    if (!activeIds.has(id)) {
      throw new BadRequestException(
        `Cannot apply visual configuration: referenced binary asset ${id} does not exist or has been deleted.`,
      );
    }
  }
}

function isSerializationConflictError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  return (
    err.code === "P2034" ||
    err.code === "40001" ||
    (typeof err.message === "string" && /could not serialize access|write conflict/i.test(err.message))
  );
}

async function loadWorkspaceFromClient(
  client: Record<string, any>,
): Promise<VisualStudioWorkspaceResponse> {
  if (!client?.platformConfigSetting?.findUnique) {
    return defaultWorkspace();
  }
  const row = await client.platformConfigSetting.findUnique({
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
  const draftRevision =
    typeof flags.draftRevision === "number" && flags.draftRevision >= 1
      ? flags.draftRevision
      : publishedVersion;
  const history = Array.isArray(limits.history)
    ? (limits.history as VisualConfigVersionRecord[])
    : defaultWorkspace().history;
  const lastSavedAt =
    typeof flags.lastSavedAt === "string" && flags.lastSavedAt.trim().length > 0
      ? flags.lastSavedAt
      : row.updatedAt
        ? new Date(row.updatedAt).toISOString()
        : null;
  return {
    draft,
    published,
    publishedVersion,
    draftRevision,
    history,
    lastSavedAt,
  };
}

export async function loadVisualStudioWorkspace(
  prisma: PrismaService,
): Promise<VisualStudioWorkspaceResponse> {
  const anyPrisma = prisma as unknown as Record<string, any>;
  try {
    return await loadWorkspaceFromClient(anyPrisma);
  } catch {
    return defaultWorkspace();
  }
}

async function runSerializableVisualTransaction<T>(
  prisma: PrismaService,
  errorMessage: string,
  operation: (tx: Record<string, any>) => Promise<T>,
): Promise<T> {
  const anyPrisma = prisma as unknown as Record<string, any>;
  if (
    !anyPrisma?.platformConfigSetting?.upsert ||
    !anyPrisma?.auditEvent?.create ||
    typeof anyPrisma.$transaction !== "function"
  ) {
    throw new ServiceUnavailableException(errorMessage);
  }
  try {
    return await anyPrisma.$transaction(
      async (tx: Record<string, any>) => operation(tx),
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    if (isSerializationConflictError(err)) {
      throw new ConflictException(
        "A concurrent Visual Studio update occurred in another session. Reload the latest workspace and try again.",
      );
    }
    throw err;
  }
}

async function persistWorkspaceRow(
  tx: Record<string, any>,
  next: VisualStudioWorkspaceResponse,
  actorLabel: string,
): Promise<void> {
  const featureFlags = {
    draft: next.draft,
    published: next.published,
    publishedVersion: next.publishedVersion,
    draftRevision: next.draftRevision,
    lastSavedAt: next.lastSavedAt,
  };
  const announcementBanner = next.published.dashboard.announcementEnabled
    ? next.published.dashboard.announcementText
    : null;

  await tx.platformConfigSetting.upsert({
    where: { configKey: VISUAL_CONFIG_KEY },
    update: {
      featureFlags,
      mediaUploadLimits: { history: next.history },
      announcementBanner,
      updatedBy: actorLabel,
    },
    create: {
      configKey: VISUAL_CONFIG_KEY,
      featureFlags,
      mediaUploadLimits: { history: next.history },
      businessCategories: [],
      announcementBanner,
      updatedBy: actorLabel,
    },
  });
}

export async function saveVisualStudioDraft(
  prisma: PrismaService,
  rawDraft: unknown,
  actorLabel: string,
  actorStaffId?: string,
  concurrency?: VisualConfigConcurrencyOptions,
): Promise<VisualStudioWorkspaceResponse> {
  const sanitizedDraft = validateAndSanitizeVisualConfig(rawDraft);

  return runSerializableVisualTransaction(
    prisma,
    "Visual configuration persistence requires database transaction support.",
    async (tx) => {
      const current = await loadWorkspaceFromClient(tx);
      assertOptimisticConcurrency(current, concurrency);
      await assertReferencedAssetsExist(tx, sanitizedDraft);

      const savedAt = new Date().toISOString();
      const next: VisualStudioWorkspaceResponse = {
        ...current,
        draft: sanitizedDraft,
        draftRevision: current.draftRevision + 1,
        lastSavedAt: savedAt,
      };

      await persistWorkspaceRow(tx, next, actorLabel);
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
            draftRevision: next.draftRevision,
            assetCount: next.draft.assets.length,
          },
        },
      });
      return next;
    },
  );
}

export async function publishVisualStudioDraft(
  prisma: PrismaService,
  changeSummary: unknown,
  rawDraftOverride: unknown,
  actorLabel: string,
  actorStaffId?: string,
  concurrency?: VisualConfigConcurrencyOptions,
): Promise<VisualStudioWorkspaceResponse> {
  const validatedOverride =
    rawDraftOverride !== undefined ? validateAndSanitizeVisualConfig(rawDraftOverride) : undefined;

  return runSerializableVisualTransaction(
    prisma,
    "Visual configuration publishing requires database transaction support.",
    async (tx) => {
      const current = await loadWorkspaceFromClient(tx);
      assertOptimisticConcurrency(current, concurrency);

      const toPublish = validatedOverride ?? current.draft;
      await assertReferencedAssetsExist(tx, toPublish);

      const nextVersion = current.publishedVersion + 1;
      const nextDraftRevision = current.draftRevision + 1;
      const summary =
        sanitizeText(changeSummary, "", 200) || `Published visual configuration v${nextVersion}`;
      const publishedAt = new Date().toISOString();
      const publishedClone = JSON.parse(JSON.stringify(toPublish)) as VisualConfigPayload;
      const record: VisualConfigVersionRecord = {
        version: nextVersion,
        publishedAt,
        publishedBy: actorLabel,
        changeSummary: summary,
        config: JSON.parse(JSON.stringify(toPublish)) as VisualConfigPayload,
      };

      const next: VisualStudioWorkspaceResponse = {
        draft: JSON.parse(JSON.stringify(toPublish)) as VisualConfigPayload,
        published: publishedClone,
        publishedVersion: nextVersion,
        draftRevision: nextDraftRevision,
        history: [record, ...current.history].slice(0, 30),
        lastSavedAt: publishedAt,
      };

      await persistWorkspaceRow(tx, next, actorLabel);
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
            draftRevision: next.draftRevision,
            changeSummary: summary,
          },
        },
      });
      return next;
    },
  );
}

export async function restoreVisualStudioVersionToDraft(
  prisma: PrismaService,
  rawTargetVersion: unknown,
  actorLabel: string,
  actorStaffId?: string,
  concurrency?: VisualConfigConcurrencyOptions,
): Promise<VisualStudioWorkspaceResponse> {
  const targetVersion = parseOptionalExpectedInteger(rawTargetVersion, "version");
  if (targetVersion === undefined) {
    throw new BadRequestException("Provide a valid historical version number to restore.");
  }

  return runSerializableVisualTransaction(
    prisma,
    "Visual configuration restoration requires database transaction support.",
    async (tx) => {
      const current = await loadWorkspaceFromClient(tx);
      assertOptimisticConcurrency(current, concurrency);

      const record = current.history.find((h) => h.version === targetVersion);
      if (!record) {
        throw new NotFoundException(
          `Visual configuration snapshot v${targetVersion} was not found in history.`,
        );
      }

      const restoredDraft = validateAndSanitizeVisualConfig(
        JSON.parse(JSON.stringify(record.config)),
      );
      await assertReferencedAssetsExist(tx, restoredDraft);

      const savedAt = new Date().toISOString();
      const next: VisualStudioWorkspaceResponse = {
        ...current,
        draft: restoredDraft,
        draftRevision: current.draftRevision + 1,
        lastSavedAt: savedAt,
      };

      await persistWorkspaceRow(tx, next, actorLabel);
      await tx.auditEvent.create({
        data: {
          actorType: "ADMIN",
          actorId: actorStaffId ?? null,
          action: "visual_studio.version.restored_to_draft",
          targetType: "platform_config_setting",
          targetId: VISUAL_CONFIG_KEY,
          outcome: "restored",
          requestId: randomUUID(),
          redactedMetadata: {
            restoredFromVersion: targetVersion,
            publishedVersion: next.publishedVersion,
            draftRevision: next.draftRevision,
          },
        },
      });
      return next;
    },
  );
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
  if (configReferencesAsset(workspace.draft, assetId)) {
    throw new ConflictException(
      "Cannot delete a visual asset that is currently referenced by the active draft configuration.",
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
