import { adminApi } from "./api/adminApi";
import {
  DEFAULT_SAKHI_VISUAL_CONFIG,
  type SakhiVisualConfig,
  type VisualConfigVersionRecord,
  type VisualStudioWorkspaceState,
} from "../types/visualConfig";

const STORAGE_KEY = "sakhi_visual_studio_workspace_v1";

function cloneConfig(config: SakhiVisualConfig): SakhiVisualConfig {
  return JSON.parse(JSON.stringify(config)) as SakhiVisualConfig;
}

function readLocalWorkspace(): VisualStudioWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VisualStudioWorkspaceState;
      if (parsed && parsed.draft && parsed.published) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    draft: cloneConfig(DEFAULT_SAKHI_VISUAL_CONFIG),
    published: cloneConfig(DEFAULT_SAKHI_VISUAL_CONFIG),
    publishedVersion: 1,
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
        const synced = { ...remote, backendSynced: true };
        writeLocalWorkspace(synced);
        return synced;
      }
    } catch {
      // Backend endpoint may not be active yet or offline; preserve local workspace cleanly.
    }
    return readLocalWorkspace();
  },

  async saveDraft(
    current: VisualStudioWorkspaceState,
    draft: SakhiVisualConfig,
  ): Promise<VisualStudioWorkspaceState> {
    const next: VisualStudioWorkspaceState = {
      ...current,
      draft: cloneConfig(draft),
      lastSavedAt: new Date().toISOString(),
    };
    try {
      const remote = await adminApi<VisualStudioWorkspaceState>("/admin-review/visual-config/draft", {
        method: "PUT",
        body: { draft },
      });
      if (remote && remote.draft) {
        const synced = { ...remote, backendSynced: true };
        writeLocalWorkspace(synced);
        return synced;
      }
    } catch {
      // Fall back to local draft storage when backend visual-config API is offline
    }
    next.backendSynced = false;
    writeLocalWorkspace(next);
    return next;
  },

  async publishDraft(
    current: VisualStudioWorkspaceState,
    changeSummary: string,
    actorLabel: string,
  ): Promise<VisualStudioWorkspaceState> {
    try {
      const remote = await adminApi<VisualStudioWorkspaceState>("/admin-review/visual-config/publish", {
        method: "POST",
        body: { changeSummary, draft: current.draft },
      });
      if (remote && remote.published) {
        const synced = { ...remote, backendSynced: true };
        writeLocalWorkspace(synced);
        return synced;
      }
    } catch {
      // Local fallback
    }
    const nextVersion = current.publishedVersion + 1;
    const publishedSnapshot = cloneConfig(current.draft);
    const record: VisualConfigVersionRecord = {
      version: nextVersion,
      publishedAt: new Date().toISOString(),
      publishedBy: actorLabel,
      changeSummary: changeSummary.trim() || `Published visual configuration v${nextVersion}`,
      config: publishedSnapshot,
    };
    const next: VisualStudioWorkspaceState = {
      draft: cloneConfig(publishedSnapshot),
      published: publishedSnapshot,
      publishedVersion: nextVersion,
      history: [record, ...current.history].slice(0, 20),
      backendSynced: false,
      lastSavedAt: new Date().toISOString(),
    };
    writeLocalWorkspace(next);
    return next;
  },

  async discardDraft(current: VisualStudioWorkspaceState): Promise<VisualStudioWorkspaceState> {
    const restored = cloneConfig(current.published);
    return this.saveDraft(current, restored);
  },

  async restoreVersionToDraft(
    current: VisualStudioWorkspaceState,
    versionRecord: VisualConfigVersionRecord,
  ): Promise<VisualStudioWorkspaceState> {
    return this.saveDraft(current, cloneConfig(versionRecord.config));
  },
};
