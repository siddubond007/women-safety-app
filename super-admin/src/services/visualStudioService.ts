import { AdminApiError, adminApi, adminMultipartApi } from "./api/adminApi";
import {
  DEFAULT_SAKHI_VISUAL_CONFIG,
  type SakhiVisualConfig,
  type VisualConfigVersionRecord,
  type VisualStudioWorkspaceState,
  type VisualUploadedAssetRecord,
} from "../types/visualConfig";
import {
  evictVisualAssetPreviewCache,
  seedVisualAssetPreviewCache,
} from "../utils/visualAssetPreviewCache";

const STORAGE_KEY = "sakhi_visual_studio_workspace_v2";

function cloneConfig(config: SakhiVisualConfig): SakhiVisualConfig {
  return JSON.parse(JSON.stringify(config)) as SakhiVisualConfig;
}

function hydrateAndCleanConfig(raw: Partial<SakhiVisualConfig> | undefined): SakhiVisualConfig {
  const def = DEFAULT_SAKHI_VISUAL_CONFIG;
  const cleanUrl = (u: unknown) =>
    typeof u === "string" && !u.trim().startsWith("data:") ? u.trim() : "";

  const pc = raw?.pageContent;
  return {
    schemaVersion: 2,
    branding: {
      appName: raw?.branding?.appName ?? def.branding.appName,
      tagline: raw?.branding?.tagline ?? def.branding.tagline,
      logoUrl: cleanUrl(raw?.branding?.logoUrl),
      shieldLogoUrl: cleanUrl(raw?.branding?.shieldLogoUrl),
    },
    theme: {
      defaultMode: raw?.theme?.defaultMode ?? def.theme.defaultMode,
      primaryColor: raw?.theme?.primaryColor ?? def.theme.primaryColor,
      accentRoseColor: raw?.theme?.accentRoseColor ?? def.theme.accentRoseColor,
      backgroundColor: raw?.theme?.backgroundColor ?? def.theme.backgroundColor,
      surfaceColor: raw?.theme?.surfaceColor ?? def.theme.surfaceColor,
    },
    dashboard: {
      greetingHeadline: raw?.dashboard?.greetingHeadline ?? def.dashboard.greetingHeadline,
      greetingSubtitle: raw?.dashboard?.greetingSubtitle ?? def.dashboard.greetingSubtitle,
      heroBannerUrl: cleanUrl(raw?.dashboard?.heroBannerUrl),
      announcementEnabled: Boolean(raw?.dashboard?.announcementEnabled),
      announcementText: raw?.dashboard?.announcementText ?? def.dashboard.announcementText,
      announcementTone: raw?.dashboard?.announcementTone ?? def.dashboard.announcementTone,
    },
    onboardingSlides: Array.isArray(raw?.onboardingSlides)
      ? raw.onboardingSlides.map((s) => ({
          ...s,
          imageUrl: cleanUrl(s.imageUrl),
        }))
      : cloneConfig(def).onboardingSlides,
    moduleBanners: {
      safetyTitle: raw?.moduleBanners?.safetyTitle ?? def.moduleBanners.safetyTitle,
      safetySubtitle: raw?.moduleBanners?.safetySubtitle ?? def.moduleBanners.safetySubtitle,
      wellnessHeroUrl: cleanUrl(raw?.moduleBanners?.wellnessHeroUrl),
      communityNotice: raw?.moduleBanners?.communityNotice ?? def.moduleBanners.communityNotice,
    },
    pageContent: {
      auth: {
        createAccountHeading:
          pc?.auth?.createAccountHeading ?? def.pageContent.auth.createAccountHeading,
        createAccountSubtitle:
          pc?.auth?.createAccountSubtitle ?? def.pageContent.auth.createAccountSubtitle,
        signInHeading: pc?.auth?.signInHeading ?? def.pageContent.auth.signInHeading,
        heroBannerUrl: cleanUrl(pc?.auth?.heroBannerUrl),
        primaryCtaLabel: pc?.auth?.primaryCtaLabel ?? def.pageContent.auth.primaryCtaLabel,
        showGoogleSignIn:
          typeof pc?.auth?.showGoogleSignIn === "boolean"
            ? pc.auth.showGoogleSignIn
            : def.pageContent.auth.showGoogleSignIn,
      },
      home: {
        communityBadgeText:
          pc?.home?.communityBadgeText ?? def.pageContent.home.communityBadgeText,
        safetyConcernBadge:
          pc?.home?.safetyConcernBadge ?? def.pageContent.home.safetyConcernBadge,
        safetyConcernTitle:
          pc?.home?.safetyConcernTitle ?? def.pageContent.home.safetyConcernTitle,
        safetyConcernSubtitle:
          pc?.home?.safetyConcernSubtitle ?? def.pageContent.home.safetyConcernSubtitle,
        safetyConcernBannerUrl: cleanUrl(pc?.home?.safetyConcernBannerUrl),
        safetyConcernPrimaryCta:
          pc?.home?.safetyConcernPrimaryCta ?? def.pageContent.home.safetyConcernPrimaryCta,
        safetyConcernSecondaryCta:
          pc?.home?.safetyConcernSecondaryCta ?? def.pageContent.home.safetyConcernSecondaryCta,
        verificationCardTitle:
          pc?.home?.verificationCardTitle ?? def.pageContent.home.verificationCardTitle,
        verificationCardSubtitle:
          pc?.home?.verificationCardSubtitle ?? def.pageContent.home.verificationCardSubtitle,
        verificationCardVisible:
          typeof pc?.home?.verificationCardVisible === "boolean"
            ? pc.home.verificationCardVisible
            : def.pageContent.home.verificationCardVisible,
        forYouSectionTitle:
          pc?.home?.forYouSectionTitle ?? def.pageContent.home.forYouSectionTitle,
      },
      explore: {
        headerTitle: pc?.explore?.headerTitle ?? def.pageContent.explore.headerTitle,
        bannerTitle: pc?.explore?.bannerTitle ?? def.pageContent.explore.bannerTitle,
        bannerSubtitle: pc?.explore?.bannerSubtitle ?? def.pageContent.explore.bannerSubtitle,
        bannerImageUrl: cleanUrl(pc?.explore?.bannerImageUrl),
        instagramScrollEnabled:
          typeof pc?.explore?.instagramScrollEnabled === "boolean"
            ? pc.explore.instagramScrollEnabled
            : def.pageContent.explore.instagramScrollEnabled,
      },
      profile: {
        bannerImageUrl: cleanUrl(pc?.profile?.bannerImageUrl),
        tagline: pc?.profile?.tagline ?? def.pageContent.profile.tagline,
        instagramScrollEnabled:
          typeof pc?.profile?.instagramScrollEnabled === "boolean"
            ? pc.profile.instagramScrollEnabled
            : def.pageContent.profile.instagramScrollEnabled,
      },
    },
    adSpaces: Array.isArray(raw?.adSpaces)
      ? raw.adSpaces.map((ad, index) => ({
          ...ad,
          imageUrl: cleanUrl(ad.imageUrl),
          displayOrder: typeof ad.displayOrder === "number" ? ad.displayOrder : index,
        }))
      : [],
    assets: Array.isArray(raw?.assets)
      ? raw.assets
          .filter((a) => !String(a.url ?? "").trim().startsWith("data:"))
          .map((a) => ({ ...a, url: cleanUrl(a.url) }))
      : [],
  };
}

function normalizeWorkspace(
  state: VisualStudioWorkspaceState,
  backendSynced: boolean,
): VisualStudioWorkspaceState {
  const publishedVersion =
    typeof state.publishedVersion === "number" && state.publishedVersion >= 1
      ? state.publishedVersion
      : 1;
  const draftRevision =
    typeof state.draftRevision === "number" && state.draftRevision >= 1
      ? state.draftRevision
      : publishedVersion;
  return {
    ...state,
    draft: hydrateAndCleanConfig(state.draft),
    published: hydrateAndCleanConfig(state.published),
    history: Array.isArray(state.history)
      ? state.history.map((item) => ({
          ...item,
          config: hydrateAndCleanConfig(item.config),
        }))
      : [],
    publishedVersion,
    draftRevision,
    backendSynced,
  };
}

function readLocalWorkspace(): VisualStudioWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VisualStudioWorkspaceState;
      if (parsed && parsed.draft && parsed.published) {
        return normalizeWorkspace(parsed, false);
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    draft: cloneConfig(DEFAULT_SAKHI_VISUAL_CONFIG),
    published: cloneConfig(DEFAULT_SAKHI_VISUAL_CONFIG),
    publishedVersion: 1,
    draftRevision: 1,
    history: [
      {
        version: 1,
        publishedAt: new Date().toISOString(),
        publishedBy: "Sakhi Baseline",
        changeSummary: "Initial Sakhi Liquid Glass baseline configuration",
        config: cloneConfig(DEFAULT_SAKHI_VISUAL_CONFIG),
      },
    ],
    backendSynced: false,
    lastSavedAt: null,
  };
}

function writeLocalWorkspace(state: VisualStudioWorkspaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function configsEqual(a: SakhiVisualConfig, b: SakhiVisualConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const visualStudioService = {
  async loadWorkspace(): Promise<VisualStudioWorkspaceState> {
    try {
      const remote = await adminApi<VisualStudioWorkspaceState>("/admin-review/visual-config");
      if (remote && remote.draft && remote.published) {
        const synced = normalizeWorkspace(remote, true);
        writeLocalWorkspace(synced);
        return synced;
      }
    } catch (err) {
      if (err instanceof AdminApiError && (err.statusCode === 401 || err.statusCode === 403)) {
        throw err;
      }
      // Backend endpoint may not be active yet or offline; preserve local workspace cleanly.
    }
    return readLocalWorkspace();
  },

  async listUploadedAssets(): Promise<VisualUploadedAssetRecord[]> {
    try {
      const response = await adminApi<{ assets: VisualUploadedAssetRecord[] }>(
        "/admin-review/visual-config/assets",
      );
      return Array.isArray(response?.assets) ? response.assets : [];
    } catch {
      return [];
    }
  },

  async uploadBinaryAsset(
    file: File,
    slot: string,
    label: string,
    onProgress?: (percent: number) => void,
  ): Promise<VisualUploadedAssetRecord> {
    const formData = new FormData();
    formData.append("file", file, file.name);
    formData.append("slot", slot);
    formData.append("label", label);

    const response = await adminMultipartApi<{ asset: VisualUploadedAssetRecord }>(
      "/admin-review/visual-config/assets",
      formData,
      { onProgress },
    );
    if (!response?.asset?.id || !response.asset.publishedUrl) {
      throw new Error("Visual asset upload returned an incomplete server record.");
    }
    seedVisualAssetPreviewCache(response.asset.id, file);
    return response.asset;
  },

  async deleteUploadedAsset(assetId: string): Promise<void> {
    await adminApi<{ deleted: boolean; assetId: string }>(
      `/admin-review/visual-config/assets/${encodeURIComponent(assetId)}`,
      { method: "DELETE" },
    );
    evictVisualAssetPreviewCache(assetId);
  },

  async saveDraft(
    current: VisualStudioWorkspaceState,
    draft: SakhiVisualConfig,
  ): Promise<VisualStudioWorkspaceState> {
    const cleanDraft = hydrateAndCleanConfig(cloneConfig(draft));
    const remote = await adminApi<VisualStudioWorkspaceState>("/admin-review/visual-config/draft", {
      method: "PUT",
      body: {
        draft: cleanDraft,
        expectedDraftRevision: current.draftRevision,
        expectedPublishedVersion: current.publishedVersion,
        expectedLastSavedAt: current.lastSavedAt,
      },
    });
    const synced = normalizeWorkspace({ ...current, ...remote }, true);
    writeLocalWorkspace(synced);
    return synced;
  },

  async publishDraft(
    current: VisualStudioWorkspaceState,
    draft: SakhiVisualConfig,
    changeSummary: string,
  ): Promise<VisualStudioWorkspaceState> {
    const cleanDraft = hydrateAndCleanConfig(cloneConfig(draft));
    const remote = await adminApi<VisualStudioWorkspaceState>("/admin-review/visual-config/publish", {
      method: "POST",
      body: {
        changeSummary,
        draft: cleanDraft,
        expectedDraftRevision: current.draftRevision,
        expectedPublishedVersion: current.publishedVersion,
        expectedLastSavedAt: current.lastSavedAt,
      },
    });
    const synced = normalizeWorkspace({ ...current, ...remote }, true);
    writeLocalWorkspace(synced);
    return synced;
  },

  async discardDraft(current: VisualStudioWorkspaceState): Promise<VisualStudioWorkspaceState> {
    const restored = cloneConfig(current.published);
    return this.saveDraft(current, restored);
  },

  async restoreVersionToDraft(
    current: VisualStudioWorkspaceState,
    versionRecord: VisualConfigVersionRecord,
  ): Promise<VisualStudioWorkspaceState> {
    const remote = await adminApi<VisualStudioWorkspaceState>("/admin-review/visual-config/restore", {
      method: "POST",
      body: {
        version: versionRecord.version,
        expectedDraftRevision: current.draftRevision,
        expectedPublishedVersion: current.publishedVersion,
        expectedLastSavedAt: current.lastSavedAt,
      },
    });
    const synced = normalizeWorkspace({ ...current, ...remote }, true);
    writeLocalWorkspace(synced);
    return synced;
  },
};
