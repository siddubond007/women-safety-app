import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  History,
  ImagePlus,
  Layers,
  Palette,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { StatusPill } from "../components/StatusPill";
import { FeedbackBanner, PageHeader, StateCard } from "../components/ui/SakhiDesignSystem";
import { VirtualMobilePreview } from "../components/virtual-device/VirtualMobilePreview";
import { adminAuthService } from "../services/auth/adminAuthService";
import { configsEqual, visualStudioService } from "../services/visualStudioService";
import type {
  BannerTone,
  ImagePositionMode,
  SakhiVisualConfig,
  VisualAssetEntry,
  VisualConfigVersionRecord,
  VisualStudioWorkspaceState,
  VisualThemeMode,
} from "../types/visualConfig";
import { validateVisualAssetFile } from "../utils/assetValidation";

type StudioSection =
  | "branding"
  | "onboarding"
  | "dashboard"
  | "theme"
  | "assets"
  | "history";

const SECTION_TABS: Array<{ id: StudioSection; label: string }> = [
  { id: "branding", label: "Branding & Identity" },
  { id: "onboarding", label: "Onboarding Visuals" },
  { id: "dashboard", label: "Dashboard & Banners" },
  { id: "theme", label: "Theme & Colors" },
  { id: "assets", label: "Asset Library" },
  { id: "history", label: "Published History" },
];

export function VisualStudioPage() {
  const profile = adminAuthService.getProfile();
  const [workspace, setWorkspace] = useState<VisualStudioWorkspaceState | null>(null);
  const [draft, setDraft] = useState<SakhiVisualConfig | null>(null);
  const [activeSection, setActiveSection] = useState<StudioSection>("branding");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishSummary, setPublishSummary] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null,
  );

  useEffect(() => {
    let mounted = true;
    visualStudioService
      .loadWorkspace()
      .then((loaded) => {
        if (!mounted) return;
        setWorkspace(loaded);
        setDraft(loaded.draft);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    if (!workspace || !draft) return false;
    return !configsEqual(workspace.draft, draft);
  }, [workspace, draft]);

  const hasUnpublishedChanges = useMemo(() => {
    if (!workspace || !draft) return false;
    return !configsEqual(workspace.published, draft);
  }, [workspace, draft]);

  if (loading || !workspace || !draft) {
    return (
      <StateCard
        variant="loading"
        title="Loading Sakhi Visual Studio..."
        message="Fetching draft and published visual configuration."
      />
    );
  }

  async function handleSaveDraft(nextDraft: SakhiVisualConfig = draft!) {
    if (!workspace) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await visualStudioService.saveDraft(workspace, nextDraft);
      setWorkspace(updated);
      setDraft(updated.draft);
      setFeedback({
        tone: "success",
        message: updated.backendSynced
          ? "Draft saved to Sakhi backend."
          : "Draft saved locally (backend visual-config endpoint offline).",
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to save draft.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDiscardDraft() {
    if (!workspace) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await visualStudioService.discardDraft(workspace);
      setWorkspace(updated);
      setDraft(updated.draft);
      setFeedback({ tone: "success", message: "Draft discarded and reset to published version." });
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    if (!workspace || !draft) return;
    setPublishing(true);
    setFeedback(null);
    try {
      const syncedDraftWorkspace = await visualStudioService.saveDraft(workspace, draft);
      const publishedState = await visualStudioService.publishDraft(
        syncedDraftWorkspace,
        publishSummary,
        `${profile.fullName} (${profile.staffCode})`,
      );
      setWorkspace(publishedState);
      setDraft(publishedState.draft);
      setPublishDialogOpen(false);
      setPublishSummary("");
      setFeedback({
        tone: "success",
        message: `Published Visual Configuration v${publishedState.publishedVersion}.`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Publish failed.",
      });
    } finally {
      setPublishing(false);
    }
  }

  async function handleRestoreVersion(record: VisualConfigVersionRecord) {
    if (!workspace) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await visualStudioService.restoreVersionToDraft(workspace, record);
      setWorkspace(updated);
      setDraft(updated.draft);
      setFeedback({
        tone: "success",
        message: `Loaded v${record.version} into draft. Review and Publish to activate.`,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleAssetUpload(
    event: ChangeEvent<HTMLInputElement>,
    slot: string,
    label: string,
    onApplyUrl: (url: string, current: SakhiVisualConfig) => SakhiVisualConfig,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !draft) return;
    setFeedback(null);

    const validation = await validateVisualAssetFile(file);
    if (!validation.valid) {
      setFeedback({
        tone: "error",
        message: validation.error ?? "Invalid image file.",
      });
      return;
    }

    const entry: VisualAssetEntry = {
      id: `${slot}-${Date.now()}`,
      slot,
      label,
      mimeType: validation.detectedMime,
      byteSize: validation.byteSize,
      widthPx: validation.widthPx,
      heightPx: validation.heightPx,
      aspectRatio: validation.aspectRatio,
      positionMode: "cover",
      url: validation.dataUrl,
      updatedAt: new Date().toISOString(),
      updatedBy: `${profile.fullName} (${profile.staffCode})`,
    };

    const withUrl = onApplyUrl(validation.dataUrl, draft);
    const filteredAssets = withUrl.assets.filter((a) => a.slot !== slot);
    const nextDraft: SakhiVisualConfig = {
      ...withUrl,
      assets: [entry, ...filteredAssets],
    };
    setDraft(nextDraft);
    setFeedback({
      tone: "success",
      message: `Validated ${label} (${validation.detectedMime}, ${validation.widthPx}×${validation.heightPx}px).`,
    });
  }

  function updateAssetPosition(assetId: string, positionMode: ImagePositionMode) {
    if (!draft) return;
    setDraft({
      ...draft,
      assets: draft.assets.map((a) => (a.id === assetId ? { ...a, positionMode } : a)),
    });
  }

  function removeAsset(asset: VisualAssetEntry) {
    if (!draft) return;
    const next: SakhiVisualConfig = {
      ...draft,
      assets: draft.assets.filter((a) => a.id !== asset.id),
    };
    if (asset.slot === "brand.logo") next.branding.logoUrl = "";
    if (asset.slot === "brand.shield") next.branding.shieldLogoUrl = "";
    if (asset.slot === "dashboard.hero") next.dashboard.heroBannerUrl = "";
    if (asset.slot === "module.wellness") next.moduleBanners.wellnessHeroUrl = "";
    if (asset.slot.startsWith("onboarding.")) {
      const slideId = asset.slot.replace("onboarding.", "");
      next.onboardingSlides = next.onboardingSlides.map((s) =>
        s.id === slideId ? { ...s, imageUrl: "" } : s,
      );
    }
    setDraft(next);
  }

  return (
    <div className="visual-studio-page">
      <PageHeader
        title="Sakhi Visual Studio"
        description="Manage supported mobile branding, onboarding visuals, dashboard banners, and theme tokens with draft/published isolation."
        badge={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <StatusPill tone={hasUnpublishedChanges ? "amber" : "green"}>
              <span className="status-pill__dot" />
              {hasUnpublishedChanges
                ? `DRAFT UNPUBLISHED (v${workspace.publishedVersion} LIVE)`
                : `PUBLISHED v${workspace.publishedVersion}`}
            </StatusPill>
            <StatusPill tone={workspace.backendSynced ? "green" : "neutral"}>
              {workspace.backendSynced ? "BACKEND SYNCED" : "LOCAL DRAFT MODE"}
            </StatusPill>
          </div>
        }
        actions={
          <>
            <button
              type="button"
              className="button button--secondary"
              disabled={!hasUnpublishedChanges || saving}
              onClick={handleDiscardDraft}
            >
              <RotateCcw size={14} /> Discard draft
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={!hasUnsavedChanges || saving}
              onClick={() => handleSaveDraft(draft)}
            >
              <Save size={14} /> {saving ? "Saving..." : "Save draft"}
            </button>
            <button
              type="button"
              className="button button--primary"
              disabled={publishing || saving}
              onClick={() => setPublishDialogOpen(true)}
            >
              <Send size={14} /> Publish v{workspace.publishedVersion + 1}
            </button>
          </>
        }
      />

      {feedback && (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div className="visual-studio-tabs" role="tablist" aria-label="Visual Studio sections">
        {SECTION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeSection === tab.id}
            className={
              "visual-studio-tab" + (activeSection === tab.id ? " visual-studio-tab--active" : "")
            }
            onClick={() => setActiveSection(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="visual-studio-workspace">
        <div className="panel visual-studio-editor">
          {activeSection === "branding" && (
            <div className="vs-section">
              <h2><Sparkles size={18} /> Branding &amp; Identity</h2>
              <p className="vs-hint">Configure the Sakhi app name, tagline, primary logo, and safety shield emblem.</p>

              <label className="vs-field">
                <span>Application Name</span>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.branding.appName}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      branding: { ...draft.branding, appName: e.target.value },
                    })
                  }
                />
              </label>

              <label className="vs-field">
                <span>Tagline</span>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.branding.tagline}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      branding: { ...draft.branding, tagline: e.target.value },
                    })
                  }
                />
              </label>

              <div className="vs-upload-grid">
                <div className="vs-upload-card">
                  <strong>Primary App Logo</strong>
                  <small>PNG, WebP, JPEG, or SVG (max 5 MB)</small>
                  {draft.branding.logoUrl && (
                    <img src={draft.branding.logoUrl} alt="Primary logo preview" className="vs-thumb" />
                  )}
                  <label className="button button--secondary vs-upload-btn">
                    <Upload size={14} /> Upload Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      hidden
                      onChange={(e) =>
                        handleAssetUpload(e, "brand.logo", "Primary App Logo", (url, cur) => ({
                          ...cur,
                          branding: { ...cur.branding, logoUrl: url },
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="vs-upload-card">
                  <strong>Safety Shield Emblem</strong>
                  <small>Shown on Safety &amp; SOS header</small>
                  {draft.branding.shieldLogoUrl && (
                    <img
                      src={draft.branding.shieldLogoUrl}
                      alt="Shield emblem preview"
                      className="vs-thumb"
                    />
                  )}
                  <label className="button button--secondary vs-upload-btn">
                    <Upload size={14} /> Upload Shield
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      hidden
                      onChange={(e) =>
                        handleAssetUpload(e, "brand.shield", "Safety Shield Emblem", (url, cur) => ({
                          ...cur,
                          branding: { ...cur.branding, shieldLogoUrl: url },
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {activeSection === "onboarding" && (
            <div className="vs-section">
              <h2><Layers size={18} /> Onboarding Visuals</h2>
              <p className="vs-hint">Edit onboarding slide copy, visibility, and illustrations.</p>
              <div className="vs-slides-list">
                {draft.onboardingSlides.map((slide, index) => (
                  <div key={slide.id} className="vs-slide-card">
                    <div className="vs-slide-card__head">
                      <strong>Slide {index + 1}</strong>
                      <label className="vs-toggle">
                        <input
                          type="checkbox"
                          checked={slide.visible}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              onboardingSlides: draft.onboardingSlides.map((s) =>
                                s.id === slide.id ? { ...s, visible: e.target.checked } : s,
                              ),
                            })
                          }
                        />
                        <span>Visible</span>
                      </label>
                    </div>
                    <label className="vs-field">
                      <span>Slide Title</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={slide.title}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            onboardingSlides: draft.onboardingSlides.map((s) =>
                              s.id === slide.id ? { ...s, title: e.target.value } : s,
                            ),
                          })
                        }
                      />
                    </label>
                    <label className="vs-field">
                      <span>Slide Subtitle</span>
                      <input
                        type="text"
                        maxLength={160}
                        value={slide.subtitle}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            onboardingSlides: draft.onboardingSlides.map((s) =>
                              s.id === slide.id ? { ...s, subtitle: e.target.value } : s,
                            ),
                          })
                        }
                      />
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "8px" }}>
                      {slide.imageUrl && (
                        <img src={slide.imageUrl} alt={slide.title} className="vs-thumb vs-thumb--sm" />
                      )}
                      <label className="button button--secondary vs-upload-btn">
                        <ImagePlus size={14} /> Replace Illustration
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          hidden
                          onChange={(e) =>
                            handleAssetUpload(
                              e,
                              `onboarding.${slide.id}`,
                              `Onboarding Slide ${index + 1}`,
                              (url, cur) => ({
                                ...cur,
                                onboardingSlides: cur.onboardingSlides.map((s) =>
                                  s.id === slide.id ? { ...s, imageUrl: url } : s,
                                ),
                              }),
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "dashboard" && (
            <div className="vs-section">
              <h2><Smartphone size={18} /> Dashboard &amp; Module Banners</h2>
              <p className="vs-hint">Customize the Home greeting banner, announcement strip, and Safety/Wellness copy.</p>

              <label className="vs-field">
                <span>Home Greeting Headline</span>
                <input
                  type="text"
                  maxLength={80}
                  value={draft.dashboard.greetingHeadline}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      dashboard: { ...draft.dashboard, greetingHeadline: e.target.value },
                    })
                  }
                />
              </label>

              <label className="vs-field">
                <span>Home Greeting Subtitle</span>
                <input
                  type="text"
                  maxLength={140}
                  value={draft.dashboard.greetingSubtitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      dashboard: { ...draft.dashboard, greetingSubtitle: e.target.value },
                    })
                  }
                />
              </label>

              <div className="vs-slide-card">
                <div className="vs-slide-card__head">
                  <strong>Announcement Banner</strong>
                  <label className="vs-toggle">
                    <input
                      type="checkbox"
                      checked={draft.dashboard.announcementEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          dashboard: { ...draft.dashboard, announcementEnabled: e.target.checked },
                        })
                      }
                    />
                    <span>Show in Mobile App</span>
                  </label>
                </div>
                <label className="vs-field">
                  <span>Banner Message</span>
                  <input
                    type="text"
                    maxLength={180}
                    value={draft.dashboard.announcementText}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dashboard: { ...draft.dashboard, announcementText: e.target.value },
                      })
                    }
                  />
                </label>
                <label className="vs-field">
                  <span>Banner Tone</span>
                  <select
                    value={draft.dashboard.announcementTone}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dashboard: {
                          ...draft.dashboard,
                          announcementTone: e.target.value as BannerTone,
                        },
                      })
                    }
                  >
                    <option value="plum">Sakhi Plum</option>
                    <option value="rose">Blush Rose</option>
                    <option value="mint">Verified Mint</option>
                    <option value="amber">Notice Amber</option>
                  </select>
                </label>
              </div>

              <label className="vs-field">
                <span>Safety Hub Title</span>
                <input
                  type="text"
                  maxLength={80}
                  value={draft.moduleBanners.safetyTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      moduleBanners: { ...draft.moduleBanners, safetyTitle: e.target.value },
                    })
                  }
                />
              </label>

              <label className="vs-field">
                <span>Safety Hub Subtitle</span>
                <input
                  type="text"
                  maxLength={140}
                  value={draft.moduleBanners.safetySubtitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      moduleBanners: { ...draft.moduleBanners, safetySubtitle: e.target.value },
                    })
                  }
                />
              </label>
            </div>
          )}

          {activeSection === "theme" && (
            <div className="vs-section">
              <h2><Palette size={18} /> Theme &amp; Color Tokens</h2>
              <p className="vs-hint">Adjust supported Sakhi appearance colors and default theme mode.</p>

              <label className="vs-field">
                <span>Default Mobile Theme Mode</span>
                <select
                  value={draft.theme.defaultMode}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      theme: { ...draft.theme, defaultMode: e.target.value as VisualThemeMode },
                    })
                  }
                >
                  <option value="system">Follow Device System (Light &amp; Dark)</option>
                  <option value="light">Light Mode</option>
                  <option value="dark">Dark Mode</option>
                </select>
              </label>

              <div className="vs-color-grid">
                {(
                  [
                    ["primaryColor", "Primary Brand Plum"],
                    ["accentRoseColor", "Accent Rose"],
                    ["backgroundColor", "Scaffold Background"],
                    ["surfaceColor", "Card Surface"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="vs-color-field">
                    <span>{label}</span>
                    <div className="vs-color-input-row">
                      <input
                        type="color"
                        value={draft.theme[key]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            theme: { ...draft.theme, [key]: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        value={draft.theme[key]}
                        maxLength={7}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            theme: { ...draft.theme, [key]: e.target.value },
                          })
                        }
                      />
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeSection === "assets" && (
            <div className="vs-section">
              <h2><ImagePlus size={18} /> Validated Asset Library</h2>
              <p className="vs-hint">All uploaded assets are verified via magic-byte header inspection, MIME type, byte size, and image dimensions.</p>
              {draft.assets.length === 0 ? (
                <StateCard
                  variant="empty"
                  title="No custom assets uploaded in this draft"
                  message="Upload a logo, onboarding illustration, or banner in the sections above to inspect and manage them here."
                />
              ) : (
                <div className="vs-asset-list">
                  {draft.assets.map((asset) => (
                    <div key={asset.id} className="vs-asset-row">
                      <img src={asset.url} alt={asset.label} className="vs-thumb vs-thumb--sm" />
                      <div className="vs-asset-meta">
                        <strong>{asset.label}</strong>
                        <small>
                          {asset.mimeType} • {asset.widthPx}×{asset.heightPx}px ({asset.aspectRatio}) •{" "}
                          {(asset.byteSize / 1024).toFixed(1)} KB
                        </small>
                      </div>
                      <select
                        aria-label={`Positioning for ${asset.label}`}
                        value={asset.positionMode}
                        onChange={(e) =>
                          updateAssetPosition(asset.id, e.target.value as ImagePositionMode)
                        }
                      >
                        <option value="cover">Cover (Fill)</option>
                        <option value="contain">Contain (Fit)</option>
                      </select>
                      <button
                        type="button"
                        className="icon-button"
                        title="Remove asset"
                        onClick={() => removeAsset(asset)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSection === "history" && (
            <div className="vs-section">
              <h2><History size={18} /> Published Configuration History</h2>
              <p className="vs-hint">Restore any previously published visual configuration into your draft for review.</p>
              <div className="vs-history-list">
                {workspace.history.map((record) => (
                  <div key={record.version} className="vs-history-row">
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <strong>Version v{record.version}</strong>
                        {record.version === workspace.publishedVersion && (
                          <StatusPill tone="green"><CheckCircle2 size={11} /> ACTIVE</StatusPill>
                        )}
                      </div>
                      <p style={{ margin: "4px 0 2px", fontSize: "13px" }}>{record.changeSummary}</p>
                      <small style={{ color: "var(--muted)" }}>
                        Published by {record.publishedBy} • {new Date(record.publishedAt).toLocaleString()}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={() => handleRestoreVersion(record)}
                      disabled={saving}
                    >
                      <RotateCcw size={13} /> Load to Draft
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right pane: Interactive Figma-style Virtual Mobile Device Preview */}
        <VirtualMobilePreview
          draft={draft}
          published={workspace.published}
          publishedVersion={workspace.publishedVersion}
          hasUnpublishedChanges={hasUnpublishedChanges}
        />
      </div>

      {publishDialogOpen && (
        <div className="vs-modal-backdrop" role="dialog" aria-modal="true" aria-label="Publish Visual Configuration">
          <div className="panel vs-modal">
            <h3>Publish Visual Configuration v{workspace.publishedVersion + 1}?</h3>
            <p>
              This will make your current draft active for the Sakhi mobile application and record an audit event.
            </p>
            <label className="vs-field">
              <span>Change Summary (for audit history)</span>
              <input
                type="text"
                placeholder="e.g., Updated festive banner and primary plum contrast"
                value={publishSummary}
                onChange={(e) => setPublishSummary(e.target.value)}
              />
            </label>
            <div className="vs-modal__actions">
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setPublishDialogOpen(false)}
                disabled={publishing}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={handlePublish}
                disabled={publishing}
              >
                <Send size={14} /> {publishing ? "Publishing..." : "Confirm & Publish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
