import { adminApi, adminMultipartApi } from "./api/adminApi";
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

const STORAGE_KEY = "sakhi_visual_studio_workspace_v1";

function cloneConfig(config: SakhiVisualConfig): SakhiVisualConfig {
  return JSON.parse(JSON.stringify(config)) as SakhiVisualConfig;
}

function stripLegacyDataUrls(config: SakhiVisualConfig): SakhiVisualConfig {
  const cleanUrl = (u: string) => (typeof u === "string" && u.trim().startsWith("data:") ? "" : u);
  return {
    ...config,
    branding: {
      ...config.branding,
      logoUrl: cleanUrl(config.branding.logoUrl),
      shieldLogoUrl: cleanUrl(config.branding.shieldLogoUrl),
    },
    dashboard: {
      ...config.dashboard,
      heroBannerUrl: cleanUrl(config.dashboard.heroBannerUrl),
    },
    moduleBanners: {
      ...config.moduleBanners,
      wellnessHeroUrl: cleanUrl(config.moduleBanners.wellnessHeroUrl),
    },
    onboardingSlides: config.onboardingSlides.map((s) => ({
      ...s,
      imageUrl: cleanUrl(s.imageUrl),
    })),
    assets: config.assets
      .filter((a) => !String(a.url ?? "").trim().startsWith("data:"))
      .map((a) => ({ ...a, url: cleanUrl(a.url) })),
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
    draft: stripLegacyDataUrls(state.draft),
    published: stripLegacyDataUrls(state.published),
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
    } catch {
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
    const cleanDraft = stripLegacyDataUrls(cloneConfig(draft));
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
    const cleanDraft = stripLegacyDataUrls(cloneConfig(draft));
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
