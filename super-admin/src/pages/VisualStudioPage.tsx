import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  HardDrive,
  History,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Megaphone,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { StatusPill } from "../components/StatusPill";
import { FeedbackBanner, PageHeader, StateCard } from "../components/ui/SakhiDesignSystem";
import { VisualAssetImage } from "../components/ui/VisualAssetImage";
import { PolicyDocumentsManager } from "../components/visual-studio/PolicyDocumentsManager";
import { VirtualMobilePreview } from "../components/virtual-device/VirtualMobilePreview";
import { AdminApiError } from "../services/api/adminApi";
import { policyDocumentsService } from "../services/policyDocumentsService";
import { configsEqual, visualStudioService } from "../services/visualStudioService";
import type {
  BannerTone,
  ImagePositionMode,
  PolicyDocumentsWorkspaceResponse,
  SakhiVisualConfig,
  VisualAdPlacement,
  VisualAdSpaceItem,
  VisualAssetEntry,
  VisualConfigVersionRecord,
  VisualStudioWorkspaceState,
  VisualThemeMode,
  VisualUploadedAssetRecord,
} from "../types/visualConfig";
import { validateVisualAssetFile } from "../utils/assetValidation";

type StudioSection =
  | "branding"
  | "pages"
  | "ads"
  | "onboarding"
  | "theme"
  | "policies"
  | "assets"
  | "history";

const SECTION_TABS: Array<{ id: StudioSection; label: string }> = [
  { id: "branding", label: "Branding & Identity" },
  { id: "pages", label: "Pages & Banners" },
  { id: "ads", label: "Ad Spaces" },
  { id: "onboarding", label: "Onboarding" },
  { id: "theme", label: "Theme & Colors" },
  { id: "policies", label: "Terms & Privacy" },
  { id: "assets", label: "Asset Library" },
  { id: "history", label: "Published History" },
];

const AD_PLACEMENT_OPTIONS: Array<{ value: VisualAdPlacement; label: string }> = [
  { value: "login_bottom", label: "Login / Create Account Bottom Space" },
  { value: "home_banner", label: "Home Dashboard Promotional Slot" },
  { value: "explore_feed", label: "Explore Feed Card" },
  { value: "community_feed", label: "Community Social Wall Card" },
];

const ACCEPTED_IMAGE_MIMES = "image/png,image/jpeg,image/webp";

export function VisualStudioPage() {
  const [workspace, setWorkspace] = useState<VisualStudioWorkspaceState | null>(null);
  const [draft, setDraft] = useState<SakhiVisualConfig | null>(null);
  const [uploadedCatalog, setUploadedCatalog] = useState<VisualUploadedAssetRecord[]>([]);
  const [policyWorkspace, setPolicyWorkspace] = useState<PolicyDocumentsWorkspaceResponse | null>(
    null,
  );
  const [activeSection, setActiveSection] = useState<StudioSection>("branding");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingState, setUploadingState] = useState<{ slot: string; progress: number } | null>(
    null,
  );
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishSummary, setPublishSummary] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null,
  );

  useEffect(() => {
    let mounted = true;
    Promise.all([
      visualStudioService.loadWorkspace(),
      visualStudioService.listUploadedAssets(),
      policyDocumentsService.loadWorkspace().catch(() => null),
    ])
      .then(([loaded, catalog, policies]) => {
        if (!mounted) return;
        setWorkspace(loaded);
        setDraft(loaded.draft);
        setUploadedCatalog(catalog);
        setPolicyWorkspace(policies);
        setLoadError(null);
      })
      .catch((err) => {
        if (!mounted) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to load Sakhi Visual Studio from the backend.",
        );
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

  if (loadError) {
    return (
      <StateCard
        variant="error"
        title="Visual Studio Access Error"
        message={loadError}
        onRetry={() => window.location.reload()}
        retryLabel="Retry"
      />
    );
  }

  if (loading || !workspace || !draft) {
    return (
      <StateCard
        variant="loading"
        title="Loading Sakhi Visual Studio..."
        message="Fetching draft, published visual configuration, and binary asset catalog."
      />
    );
  }

  function handleMutationError(err: unknown, fallbackMessage: string) {
    const message = err instanceof Error ? err.message : fallbackMessage;
    if (err instanceof AdminApiError && err.statusCode === 409) {
      setConflictMessage(message);
    }
    setFeedback({ tone: "error", message });
  }

  async function handleReloadLatestWorkspace() {
    setReloading(true);
    setFeedback(null);
    try {
      const [loaded, catalog, policies] = await Promise.all([
        visualStudioService.loadWorkspace(),
        visualStudioService.listUploadedAssets(),
        policyDocumentsService.loadWorkspace().catch(() => null),
      ]);
      setWorkspace(loaded);
      setDraft(loaded.draft);
      setUploadedCatalog(catalog);
      setPolicyWorkspace(policies);
      setConflictMessage(null);
      setPublishDialogOpen(false);
      setFeedback({
        tone: "success",
        message: `Reloaded latest workspace (Live v${loaded.publishedVersion}, Draft rev #${loaded.draftRevision}).`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to reload latest workspace.",
      });
    } finally {
      setReloading(false);
    }
  }

  async function handleSaveDraft(nextDraft: SakhiVisualConfig = draft!) {
    if (!workspace) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await visualStudioService.saveDraft(workspace, nextDraft);
      setWorkspace(updated);
      setDraft(updated.draft);
      setConflictMessage(null);
      setFeedback({
        tone: "success",
        message: `Draft saved (rev #${updated.draftRevision}).`,
      });
    } catch (err) {
      handleMutationError(err, "Failed to save draft.");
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
      setConflictMessage(null);
      setFeedback({ tone: "success", message: "Draft discarded and reset to published version." });
    } catch (err) {
      handleMutationError(err, "Failed to discard draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    if (!workspace || !draft) return;
    setPublishing(true);
    setFeedback(null);
    try {
      const publishedState = await visualStudioService.publishDraft(
        workspace,
        draft,
        publishSummary,
      );
      setWorkspace(publishedState);
      setDraft(publishedState.draft);
      setConflictMessage(null);
      setPublishDialogOpen(false);
      setPublishSummary("");
      setFeedback({
        tone: "success",
        message: `Published Visual Configuration v${publishedState.publishedVersion} atomically.`,
      });
    } catch (err) {
      handleMutationError(err, "Publish failed.");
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
      setConflictMessage(null);
      setFeedback({
        tone: "success",
        message: `Loaded snapshot v${record.version} into draft (rev #${updated.draftRevision}). Review and Publish to activate.`,
      });
    } catch (err) {
      handleMutationError(err, "Failed to restore historical snapshot.");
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

    setUploadingState({ slot, progress: 0 });
    try {
      const uploaded = await visualStudioService.uploadBinaryAsset(file, slot, label, (progress) => {
        setUploadingState({ slot, progress });
      });

      const entry: VisualAssetEntry = {
        id: uploaded.id,
        slot: uploaded.slot,
        label: uploaded.label,
        mimeType: uploaded.mimeType,
        byteSize: uploaded.byteSize,
        widthPx: uploaded.widthPx,
        heightPx: uploaded.heightPx,
        aspectRatio: uploaded.aspectRatio,
        positionMode: "cover",
        url: uploaded.publishedUrl,
        updatedAt: uploaded.uploadedAt,
        updatedBy: uploaded.uploadedBy,
      };

      setDraft((prev) => {
        if (!prev) return prev;
        const withUrl = onApplyUrl(uploaded.publishedUrl, prev);
        const filteredAssets = withUrl.assets.filter((a) => a.slot !== slot);
        return {
          ...withUrl,
          assets: [entry, ...filteredAssets],
        };
      });
      setUploadedCatalog((prev) => [uploaded, ...prev.filter((item) => item.id !== uploaded.id)]);
      setFeedback({
        tone: "success",
        message: `Uploaded ${label} (${uploaded.mimeType}, ${uploaded.widthPx}×${uploaded.heightPx}px, ${(uploaded.byteSize / 1024).toFixed(1)} KB). Save draft or publish when ready.`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Binary asset upload failed.",
      });
    } finally {
      setUploadingState(null);
    }
  }

  function updateAssetPosition(assetId: string, positionMode: ImagePositionMode) {
    if (!draft) return;
    setDraft({
      ...draft,
      assets: draft.assets.map((a) => (a.id === assetId ? { ...a, positionMode } : a)),
    });
  }

  function removeAssetFromDraft(asset: VisualAssetEntry) {
    if (!draft) return;
    const next: SakhiVisualConfig = {
      ...draft,
      branding: { ...draft.branding },
      dashboard: { ...draft.dashboard },
      moduleBanners: { ...draft.moduleBanners },
      pageContent: {
        auth: { ...draft.pageContent.auth },
        home: { ...draft.pageContent.home },
        explore: { ...draft.pageContent.explore },
        profile: { ...draft.pageContent.profile },
      },
      adSpaces: draft.adSpaces.map((ad) =>
        asset.slot === `ad.${ad.id}` ? { ...ad, imageUrl: "" } : ad,
      ),
      onboardingSlides: draft.onboardingSlides.map((s) => ({ ...s })),
      assets: draft.assets.filter((a) => a.id !== asset.id),
    };
    if (asset.slot === "brand.logo") next.branding.logoUrl = "";
    if (asset.slot === "brand.shield") next.branding.shieldLogoUrl = "";
    if (asset.slot === "dashboard.hero") next.dashboard.heroBannerUrl = "";
    if (asset.slot === "module.wellness") next.moduleBanners.wellnessHeroUrl = "";
    if (asset.slot === "page.auth.hero") next.pageContent.auth.heroBannerUrl = "";
    if (asset.slot === "page.home.safety") next.pageContent.home.safetyConcernBannerUrl = "";
    if (asset.slot === "page.explore.banner") next.pageContent.explore.bannerImageUrl = "";
    if (asset.slot === "page.profile.banner") next.pageContent.profile.bannerImageUrl = "";
    if (asset.slot.startsWith("onboarding.")) {
      const slideId = asset.slot.replace("onboarding.", "");
      next.onboardingSlides = next.onboardingSlides.map((s) =>
        s.id === slideId ? { ...s, imageUrl: "" } : s,
      );
    }
    setDraft(next);
  }

  async function handleDeleteStoredAsset(record: VisualUploadedAssetRecord) {
    setDeletingAssetId(record.id);
    setFeedback(null);
    try {
      await visualStudioService.deleteUploadedAsset(record.id);
      setUploadedCatalog((prev) => prev.filter((item) => item.id !== record.id));
      if (draft) {
        const matchingDraftAsset = draft.assets.find((a) => a.id === record.id);
        if (matchingDraftAsset) {
          removeAssetFromDraft(matchingDraftAsset);
        }
      }
      setFeedback({
        tone: "success",
        message: `Deleted stored asset "${record.label}" (${record.originalFileName}).`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Could not delete stored asset.",
      });
    } finally {
      setDeletingAssetId(null);
    }
  }

  function addNewAdSpace() {
    if (!draft || draft.adSpaces.length >= 20) return;
    const nextOrder = draft.adSpaces.length;
    const newAd: VisualAdSpaceItem = {
      id: `ad-${Date.now().toString(36)}`,
      placement: "login_bottom",
      title: `Promotional Ad #${nextOrder + 1}`,
      subtitle: "Highlight a verified partner offer, women-led brand, or community event.",
      badgeText: "SPONSORED",
      imageUrl: "",
      ctaLabel: "Explore",
      ctaUrl: "",
      enabled: true,
      displayOrder: nextOrder,
      startsAt: null,
      endsAt: null,
    };
    setDraft({
      ...draft,
      adSpaces: [...draft.adSpaces, newAd],
    });
  }

  function updateAdSpace(adId: string, patch: Partial<VisualAdSpaceItem>) {
    if (!draft) return;
    setDraft({
      ...draft,
      adSpaces: draft.adSpaces.map((ad) => (ad.id === adId ? { ...ad, ...patch } : ad)),
    });
  }

  function moveAdSpace(index: number, delta: -1 | 1) {
    if (!draft) return;
    const target = index + delta;
    if (target < 0 || target >= draft.adSpaces.length) return;
    const next = [...draft.adSpaces];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    setDraft({
      ...draft,
      adSpaces: next.map((ad, idx) => ({ ...ad, displayOrder: idx })),
    });
  }

  function removeAdSpace(adId: string) {
    if (!draft) return;
    setDraft({
      ...draft,
      adSpaces: draft.adSpaces
        .filter((ad) => ad.id !== adId)
        .map((ad, idx) => ({ ...ad, displayOrder: idx })),
      assets: draft.assets.filter((a) => a.slot !== `ad.${adId}`),
    });
  }

  function renderUploadButtonLabel(slot: string, defaultLabel: string) {
    if (uploadingState?.slot === slot) {
      return `Uploading ${uploadingState.progress}%...`;
    }
    return defaultLabel;
  }

  const isUploadingAny = uploadingState !== null;

  return (
    <div className="visual-studio-page">
      <PageHeader
        title="Sakhi Visual Studio"
        description="Dynamically customize RR branding, page layouts, banners, multiple ad spaces, theme tokens, and legal policies."
        badge={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <StatusPill tone={hasUnpublishedChanges ? "amber" : "green"}>
              <span className="status-pill__dot" />
              {hasUnpublishedChanges
                ? `DRAFT UNPUBLISHED (v${workspace.publishedVersion} LIVE)`
                : `PUBLISHED v${workspace.publishedVersion}`}
            </StatusPill>
            <StatusPill tone={workspace.backendSynced ? "green" : "neutral"}>
              {workspace.backendSynced
                ? `SYNCED • REV #${workspace.draftRevision}`
                : "LOCAL DRAFT MODE"}
            </StatusPill>
          </div>
        }
        actions={
          <>
            <button
              type="button"
              className="button button--secondary"
              disabled={reloading || saving || publishing || isUploadingAny}
              onClick={handleReloadLatestWorkspace}
              title="Refresh latest server draft and published version"
            >
              <RefreshCw size={14} /> {reloading ? "Syncing..." : "Refresh"}
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={!hasUnpublishedChanges || saving || isUploadingAny}
              onClick={handleDiscardDraft}
            >
              <RotateCcw size={14} /> Discard draft
            </button>
            <button
              type="button"
              className="button button--secondary"
              disabled={!hasUnsavedChanges || saving || isUploadingAny}
              onClick={() => handleSaveDraft(draft)}
            >
              <Save size={14} /> {saving ? "Saving..." : "Save draft"}
            </button>
            <button
              type="button"
              className="button button--primary"
              disabled={publishing || saving || isUploadingAny}
              onClick={() => setPublishDialogOpen(true)}
            >
              <Send size={14} /> Publish v{workspace.publishedVersion + 1}
            </button>
          </>
        }
      />

      {conflictMessage && (
        <div
          className="panel"
          role="alert"
          style={{
            borderColor: "var(--warning, #d97706)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <AlertTriangle size={18} />
            <div>
              <strong>Concurrent Edit Conflict Detected (HTTP 409)</strong>
              <p style={{ margin: "2px 0 0", fontSize: "13px" }}>{conflictMessage}</p>
            </div>
          </div>
          <button
            type="button"
            className="button button--primary"
            disabled={reloading}
            onClick={handleReloadLatestWorkspace}
          >
            <RefreshCw size={14} /> {reloading ? "Reloading..." : "Reload Latest Workspace"}
          </button>
        </div>
      )}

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
              <h2><Sparkles size={18} /> Branding &amp; RR Identity</h2>
              <p className="vs-hint">
                Configure app name, tagline, primary RR brand logo, and safety shield emblem. Bundled RR branding renders automatically unless replaced below.
              </p>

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
                  <strong>Primary Brand Logo (RR Default)</strong>
                  <small>PNG, JPEG, or WebP (max 5 MB)</small>
                  {draft.branding.logoUrl ? (
                    <VisualAssetImage
                      src={draft.branding.logoUrl}
                      alt="Primary logo preview"
                      className="vs-thumb"
                    />
                  ) : (
                    <img
                      src="/branding/rr_logo.png"
                      alt="Default RR logo"
                      className="vs-thumb"
                    />
                  )}
                  <label className="button button--secondary vs-upload-btn">
                    <Upload size={14} /> {renderUploadButtonLabel("brand.logo", "Upload Custom Logo")}
                    <input
                      type="file"
                      accept={ACCEPTED_IMAGE_MIMES}
                      disabled={isUploadingAny}
                      hidden
                      onChange={(e) =>
                        handleAssetUpload(e, "brand.logo", "Primary Brand Logo", (url, cur) => ({
                          ...cur,
                          branding: { ...cur.branding, logoUrl: url },
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="vs-upload-card">
                  <strong>Safety Shield Emblem</strong>
                  <small>PNG, JPEG, or WebP (max 5 MB)</small>
                  {draft.branding.shieldLogoUrl && (
                    <VisualAssetImage
                      src={draft.branding.shieldLogoUrl}
                      alt="Shield emblem preview"
                      className="vs-thumb"
                    />
                  )}
                  <label className="button button--secondary vs-upload-btn">
                    <Upload size={14} /> {renderUploadButtonLabel("brand.shield", "Upload Shield")}
                    <input
                      type="file"
                      accept={ACCEPTED_IMAGE_MIMES}
                      disabled={isUploadingAny}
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

          {activeSection === "pages" && (
            <div className="vs-section">
              <h2><LayoutTemplate size={18} /> Page Content &amp; Dynamic Banners</h2>
              <p className="vs-hint">
                Edit headings, subtitles, CTAs, and dynamic banners for Auth/Registration, Home Dashboard, Explore, Profile, Safety, and Wellness screens.
              </p>

              {/* Auth & Registration Screen */}
              <div className="vs-slide-card">
                <div className="vs-slide-card__head">
                  <strong>1. Auth &amp; Registration Screen</strong>
                  <label className="vs-toggle">
                    <input
                      type="checkbox"
                      checked={draft.pageContent.auth.showGoogleSignIn}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            auth: { ...draft.pageContent.auth, showGoogleSignIn: e.target.checked },
                          },
                        })
                      }
                    />
                    <span>Show Google Sign-In</span>
                  </label>
                </div>

                <div className="vs-upload-grid">
                  <label className="vs-field">
                    <span>Registration Heading</span>
                    <input
                      type="text"
                      maxLength={64}
                      value={draft.pageContent.auth.createAccountHeading}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            auth: { ...draft.pageContent.auth, createAccountHeading: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                  <label className="vs-field">
                    <span>Primary CTA Button Label</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={draft.pageContent.auth.primaryCtaLabel}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            auth: { ...draft.pageContent.auth, primaryCtaLabel: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                </div>

                <label className="vs-field">
                  <span>Top Auth Subtitle</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.pageContent.auth.createAccountSubtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pageContent: {
                          ...draft.pageContent,
                          auth: { ...draft.pageContent.auth, createAccountSubtitle: e.target.value },
                        },
                      })
                    }
                  />
                </label>

                <div className="vs-upload-card" style={{ marginTop: "8px" }}>
                  <strong>Login / Registration Hero Banner</strong>
                  <small>Default bundled floral hero banner; upload PNG/JPEG/WebP to replace dynamically.</small>
                  {draft.pageContent.auth.heroBannerUrl ? (
                    <VisualAssetImage
                      src={draft.pageContent.auth.heroBannerUrl}
                      alt="Custom auth hero banner"
                      className="vs-thumb"
                    />
                  ) : (
                    <img
                      src="/branding/auth_hero_banner.png"
                      alt="Default auth hero banner"
                      className="vs-thumb"
                    />
                  )}
                  <label className="button button--secondary vs-upload-btn">
                    <Upload size={14} />{" "}
                    {renderUploadButtonLabel("page.auth.hero", "Replace Auth Banner")}
                    <input
                      type="file"
                      accept={ACCEPTED_IMAGE_MIMES}
                      disabled={isUploadingAny}
                      hidden
                      onChange={(e) =>
                        handleAssetUpload(
                          e,
                          "page.auth.hero",
                          "Auth Hero Banner",
                          (url, cur) => ({
                            ...cur,
                            pageContent: {
                              ...cur.pageContent,
                              auth: { ...cur.pageContent.auth, heroBannerUrl: url },
                            },
                          }),
                        )
                      }
                    />
                  </label>
                </div>
              </div>

              {/* Home Dashboard & Safety Concern Cards */}
              <div className="vs-slide-card">
                <div className="vs-slide-card__head">
                  <strong>2. Home Dashboard &amp; Greeting Banner</strong>
                  <label className="vs-toggle">
                    <input
                      type="checkbox"
                      checked={draft.pageContent.home.verificationCardVisible}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            home: {
                              ...draft.pageContent.home,
                              verificationCardVisible: e.target.checked,
                            },
                          },
                        })
                      }
                    />
                    <span>Show Verification Card</span>
                  </label>
                </div>

                <div className="vs-upload-grid">
                  <label className="vs-field">
                    <span>Community Pill Badge</span>
                    <input
                      type="text"
                      maxLength={48}
                      value={draft.pageContent.home.communityBadgeText}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            home: { ...draft.pageContent.home, communityBadgeText: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                  <label className="vs-field">
                    <span>For You Section Title</span>
                    <input
                      type="text"
                      maxLength={48}
                      value={draft.pageContent.home.forYouSectionTitle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            home: { ...draft.pageContent.home, forYouSectionTitle: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                </div>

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

                <div className="vs-upload-grid" style={{ marginTop: "8px" }}>
                  <div className="vs-upload-card">
                    <strong>Home Greeting Banner Art</strong>
                    <small>PNG, JPEG, or WebP (max 5 MB)</small>
                    {draft.dashboard.heroBannerUrl && (
                      <VisualAssetImage
                        src={draft.dashboard.heroBannerUrl}
                        alt="Home hero banner"
                        className="vs-thumb"
                      />
                    )}
                    <label className="button button--secondary vs-upload-btn">
                      <Upload size={14} />{" "}
                      {renderUploadButtonLabel("dashboard.hero", "Upload Greeting Banner")}
                      <input
                        type="file"
                        accept={ACCEPTED_IMAGE_MIMES}
                        disabled={isUploadingAny}
                        hidden
                        onChange={(e) =>
                          handleAssetUpload(e, "dashboard.hero", "Home Hero Banner", (url, cur) => ({
                            ...cur,
                            dashboard: { ...cur.dashboard, heroBannerUrl: url },
                          }))
                        }
                      />
                    </label>
                  </div>

                  <div className="vs-upload-card">
                    <strong>Report a Safety Concern Banner Art</strong>
                    <small>PNG, JPEG, or WebP (max 5 MB)</small>
                    {draft.pageContent.home.safetyConcernBannerUrl && (
                      <VisualAssetImage
                        src={draft.pageContent.home.safetyConcernBannerUrl}
                        alt="Safety concern banner"
                        className="vs-thumb"
                      />
                    )}
                    <label className="button button--secondary vs-upload-btn">
                      <Upload size={14} />{" "}
                      {renderUploadButtonLabel("page.home.safety", "Upload Safety Banner")}
                      <input
                        type="file"
                        accept={ACCEPTED_IMAGE_MIMES}
                        disabled={isUploadingAny}
                        hidden
                        onChange={(e) =>
                          handleAssetUpload(
                            e,
                            "page.home.safety",
                            "Safety Concern Card Banner",
                            (url, cur) => ({
                              ...cur,
                              pageContent: {
                                ...cur.pageContent,
                                home: { ...cur.pageContent.home, safetyConcernBannerUrl: url },
                              },
                            }),
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <label className="vs-field" style={{ marginTop: "8px" }}>
                  <span>Safety Concern Card Title</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.pageContent.home.safetyConcernTitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pageContent: {
                          ...draft.pageContent,
                          home: { ...draft.pageContent.home, safetyConcernTitle: e.target.value },
                        },
                      })
                    }
                  />
                </label>

                <label className="vs-field">
                  <span>Safety Concern Card Subtitle</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={draft.pageContent.home.safetyConcernSubtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pageContent: {
                          ...draft.pageContent,
                          home: { ...draft.pageContent.home, safetyConcernSubtitle: e.target.value },
                        },
                      })
                    }
                  />
                </label>

                <div className="vs-upload-grid">
                  <label className="vs-field">
                    <span>Verification Card Title</span>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.pageContent.home.verificationCardTitle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            home: {
                              ...draft.pageContent.home,
                              verificationCardTitle: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </label>
                  <label className="vs-field">
                    <span>Verification Card Subtitle</span>
                    <input
                      type="text"
                      maxLength={160}
                      value={draft.pageContent.home.verificationCardSubtitle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            home: {
                              ...draft.pageContent.home,
                              verificationCardSubtitle: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </label>
                </div>
              </div>

              {/* Announcement Strip */}
              <div className="vs-slide-card">
                <div className="vs-slide-card__head">
                  <strong>3. Global Announcement Strip</strong>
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

              {/* Explore, Profile, Safety & Wellness */}
              <div className="vs-slide-card">
                <div className="vs-slide-card__head">
                  <strong>4. Explore, Profile, Safety &amp; Wellness Pages</strong>
                </div>

                <div style={{ display: "flex", gap: "18px", flexWrap: "wrap", marginBottom: "8px" }}>
                  <label className="vs-toggle">
                    <input
                      type="checkbox"
                      checked={draft.pageContent.explore.instagramScrollEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            explore: {
                              ...draft.pageContent.explore,
                              instagramScrollEnabled: e.target.checked,
                            },
                          },
                        })
                      }
                    />
                    <span>Instagram-style Explore Scroll</span>
                  </label>
                  <label className="vs-toggle">
                    <input
                      type="checkbox"
                      checked={draft.pageContent.profile.instagramScrollEnabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            profile: {
                              ...draft.pageContent.profile,
                              instagramScrollEnabled: e.target.checked,
                            },
                          },
                        })
                      }
                    />
                    <span>Instagram-style Profile Feed Scroll</span>
                  </label>
                </div>

                <div className="vs-upload-grid">
                  <label className="vs-field">
                    <span>Explore Banner Title</span>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.pageContent.explore.bannerTitle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageContent: {
                            ...draft.pageContent,
                            explore: { ...draft.pageContent.explore, bannerTitle: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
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
                </div>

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

                <div className="vs-upload-grid" style={{ marginTop: "8px" }}>
                  <div className="vs-upload-card">
                    <strong>Explore Hub Banner</strong>
                    <small>PNG, JPEG, or WebP (max 5 MB)</small>
                    {draft.pageContent.explore.bannerImageUrl && (
                      <VisualAssetImage
                        src={draft.pageContent.explore.bannerImageUrl}
                        alt="Explore banner"
                        className="vs-thumb"
                      />
                    )}
                    <label className="button button--secondary vs-upload-btn">
                      <Upload size={14} />{" "}
                      {renderUploadButtonLabel("page.explore.banner", "Upload Explore Banner")}
                      <input
                        type="file"
                        accept={ACCEPTED_IMAGE_MIMES}
                        disabled={isUploadingAny}
                        hidden
                        onChange={(e) =>
                          handleAssetUpload(
                            e,
                            "page.explore.banner",
                            "Explore Hub Banner",
                            (url, cur) => ({
                              ...cur,
                              pageContent: {
                                ...cur.pageContent,
                                explore: { ...cur.pageContent.explore, bannerImageUrl: url },
                              },
                            }),
                          )
                        }
                      />
                    </label>
                  </div>

                  <div className="vs-upload-card">
                    <strong>Profile Header &amp; Wellness Banners</strong>
                    <small>Upload Profile Cover or Wellness Hero</small>
                    {draft.pageContent.profile.bannerImageUrl && (
                      <VisualAssetImage
                        src={draft.pageContent.profile.bannerImageUrl}
                        alt="Profile cover banner"
                        className="vs-thumb"
                      />
                    )}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <label className="button button--secondary vs-upload-btn">
                        <Upload size={14} />{" "}
                        {renderUploadButtonLabel("page.profile.banner", "Profile Cover")}
                        <input
                          type="file"
                          accept={ACCEPTED_IMAGE_MIMES}
                          disabled={isUploadingAny}
                          hidden
                          onChange={(e) =>
                            handleAssetUpload(
                              e,
                              "page.profile.banner",
                              "Profile Header Banner",
                              (url, cur) => ({
                                ...cur,
                                pageContent: {
                                  ...cur.pageContent,
                                  profile: { ...cur.pageContent.profile, bannerImageUrl: url },
                                },
                              }),
                            )
                          }
                        />
                      </label>
                      <label className="button button--secondary vs-upload-btn">
                        <Upload size={14} />{" "}
                        {renderUploadButtonLabel("module.wellness", "Wellness Banner")}
                        <input
                          type="file"
                          accept={ACCEPTED_IMAGE_MIMES}
                          disabled={isUploadingAny}
                          hidden
                          onChange={(e) =>
                            handleAssetUpload(
                              e,
                              "module.wellness",
                              "Wellness Hub Hero Banner",
                              (url, cur) => ({
                                ...cur,
                                moduleBanners: { ...cur.moduleBanners, wellnessHeroUrl: url },
                              }),
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === "ads" && (
            <div className="vs-section">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <div>
                  <h2 style={{ display: "flex", alignItems: "center", gap: "8px", margin: 0 }}>
                    <Megaphone size={18} /> Dynamic Ad Spaces ({draft.adSpaces.length}/20)
                  </h2>
                  <p className="vs-hint" style={{ marginTop: "4px" }}>
                    Add, reorder, toggle, and publish multiple promotional ads across the Login bottom slot, Home Dashboard, Explore, and Social Wall.
                  </p>
                </div>
                <button
                  type="button"
                  className="button button--primary"
                  disabled={draft.adSpaces.length >= 20 || isUploadingAny}
                  onClick={addNewAdSpace}
                >
                  <Plus size={14} /> Add New Ad
                </button>
              </div>

              {draft.adSpaces.length === 0 ? (
                <StateCard
                  variant="empty"
                  title="No ads configured in this draft"
                  message="Click 'Add New Ad' to create one or more promotional cards for the Login bottom ad space, Home Dashboard, or Feeds."
                />
              ) : (
                <div className="vs-slides-list">
                  {draft.adSpaces.map((ad, index) => {
                    const adSlot = `ad.${ad.id}`;
                    return (
                      <div key={ad.id} className="vs-slide-card">
                        <div className="vs-slide-card__head">
                          <strong>
                            Ad #{index + 1} •{" "}
                            {AD_PLACEMENT_OPTIONS.find((p) => p.value === ad.placement)?.label ??
                              ad.placement}
                          </strong>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <label className="vs-toggle">
                              <input
                                type="checkbox"
                                checked={ad.enabled}
                                onChange={(e) => updateAdSpace(ad.id, { enabled: e.target.checked })}
                              />
                              <span>Enabled</span>
                            </label>
                            <button
                              type="button"
                              className="icon-button"
                              title="Move up"
                              disabled={index === 0}
                              onClick={() => moveAdSpace(index, -1)}
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              title="Move down"
                              disabled={index === draft.adSpaces.length - 1}
                              onClick={() => moveAdSpace(index, 1)}
                            >
                              <ArrowDown size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              title="Delete ad"
                              onClick={() => removeAdSpace(ad.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="vs-upload-grid">
                          <label className="vs-field">
                            <span>Placement Slot</span>
                            <select
                              value={ad.placement}
                              onChange={(e) =>
                                updateAdSpace(ad.id, {
                                  placement: e.target.value as VisualAdPlacement,
                                })
                              }
                            >
                              {AD_PLACEMENT_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="vs-field">
                            <span>Badge Text</span>
                            <input
                              type="text"
                              maxLength={28}
                              value={ad.badgeText}
                              onChange={(e) => updateAdSpace(ad.id, { badgeText: e.target.value })}
                            />
                          </label>
                        </div>

                        <label className="vs-field">
                          <span>Ad Headline</span>
                          <input
                            type="text"
                            maxLength={80}
                            value={ad.title}
                            onChange={(e) => updateAdSpace(ad.id, { title: e.target.value })}
                          />
                        </label>

                        <label className="vs-field">
                          <span>Ad Description / Copy</span>
                          <input
                            type="text"
                            maxLength={180}
                            value={ad.subtitle}
                            onChange={(e) => updateAdSpace(ad.id, { subtitle: e.target.value })}
                          />
                        </label>

                        <div className="vs-upload-grid">
                          <label className="vs-field">
                            <span>CTA Button Label</span>
                            <input
                              type="text"
                              maxLength={36}
                              value={ad.ctaLabel}
                              onChange={(e) => updateAdSpace(ad.id, { ctaLabel: e.target.value })}
                            />
                          </label>
                          <label className="vs-field">
                            <span>Target Link (https:// or /route)</span>
                            <input
                              type="text"
                              maxLength={512}
                              placeholder="https://example.com or /businesses"
                              value={ad.ctaUrl}
                              onChange={(e) => updateAdSpace(ad.id, { ctaUrl: e.target.value })}
                            />
                          </label>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "8px" }}>
                          {ad.imageUrl && (
                            <VisualAssetImage
                              src={ad.imageUrl}
                              alt={ad.title}
                              className="vs-thumb vs-thumb--sm"
                            />
                          )}
                          <label className="button button--secondary vs-upload-btn">
                            <ImagePlus size={14} />{" "}
                            {renderUploadButtonLabel(adSlot, "Upload Ad Creative")}
                            <input
                              type="file"
                              accept={ACCEPTED_IMAGE_MIMES}
                              disabled={isUploadingAny}
                              hidden
                              onChange={(e) =>
                                handleAssetUpload(
                                  e,
                                  adSlot,
                                  `Ad Creative (${ad.title.slice(0, 28)})`,
                                  (url, cur) => ({
                                    ...cur,
                                    adSpaces: cur.adSpaces.map((item) =>
                                      item.id === ad.id ? { ...item, imageUrl: url } : item,
                                    ),
                                  }),
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeSection === "onboarding" && (
            <div className="vs-section">
              <h2><Layers size={18} /> Onboarding Visuals</h2>
              <p className="vs-hint">Edit onboarding slide copy, visibility, and illustrations.</p>
              <div className="vs-slides-list">
                {draft.onboardingSlides.map((slide, index) => {
                  const slideSlot = `onboarding.${slide.id}`;
                  return (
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
                          <VisualAssetImage
                            src={slide.imageUrl}
                            alt={slide.title}
                            className="vs-thumb vs-thumb--sm"
                          />
                        )}
                        <label className="button button--secondary vs-upload-btn">
                          <ImagePlus size={14} />{" "}
                          {renderUploadButtonLabel(slideSlot, "Replace Illustration")}
                          <input
                            type="file"
                            accept={ACCEPTED_IMAGE_MIMES}
                            disabled={isUploadingAny}
                            hidden
                            onChange={(e) =>
                              handleAssetUpload(
                                e,
                                slideSlot,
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
                  );
                })}
              </div>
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

          {activeSection === "policies" && (
            <div className="vs-section">
              <h2><FileText size={18} /> Terms &amp; Conditions and Privacy Policy</h2>
              <p className="vs-hint">
                Draft, preview, publish, and version-control legal policy documents displayed in mobile registration and settings.
              </p>
              <PolicyDocumentsManager compact onWorkspaceChange={setPolicyWorkspace} />
            </div>
          )}

          {activeSection === "assets" && (
            <div className="vs-section">
              <h2><ImagePlus size={18} /> Active Draft Assets</h2>
              <p className="vs-hint">
                Assets bound to visual slots in this draft. Binary files are stored in isolated Google Drive Visual Studio storage with SHA-256 verification.
              </p>
              {draft.assets.length === 0 ? (
                <StateCard
                  variant="empty"
                  title="No custom assets bound in this draft"
                  message="Upload a PNG, JPEG, or WebP image in Branding, Pages & Banners, Ad Spaces, or Onboarding to bind it to your draft."
                />
              ) : (
                <div className="vs-asset-list">
                  {draft.assets.map((asset) => (
                    <div key={asset.id} className="vs-asset-row">
                      <VisualAssetImage
                        src={asset.url}
                        alt={asset.label}
                        className="vs-thumb vs-thumb--sm"
                      />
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
                        title="Unbind asset from draft"
                        onClick={() => removeAssetFromDraft(asset)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <h3 style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "20px" }}>
                <HardDrive size={16} /> Stored Binary Asset Catalog ({uploadedCatalog.length})
              </h3>
              <p className="vs-hint">
                Assets referenced by the live published configuration or historical snapshots are protected from deletion.
              </p>
              {uploadedCatalog.length === 0 ? (
                <StateCard
                  variant="empty"
                  title="No binary assets uploaded to cloud storage yet"
                  message="Uploaded PNG, JPEG, and WebP files appear here with checksum and dimension metadata."
                />
              ) : (
                <div className="vs-asset-list">
                  {uploadedCatalog.map((record) => (
                    <div key={record.id} className="vs-asset-row">
                      <VisualAssetImage
                        src={record.publishedUrl}
                        alt={record.label}
                        className="vs-thumb vs-thumb--sm"
                      />
                      <div className="vs-asset-meta">
                        <strong>
                          {record.label} <small>({record.slot})</small>
                        </strong>
                        <small>
                          {record.originalFileName} • {record.mimeType} • {record.widthPx}×
                          {record.heightPx}px • {(record.byteSize / 1024).toFixed(1)} KB • SHA-256{" "}
                          {record.sha256Checksum.slice(0, 12)}…
                        </small>
                      </div>
                      <button
                        type="button"
                        className="icon-button"
                        title="Delete stored binary asset (if unused)"
                        disabled={deletingAssetId === record.id}
                        onClick={() => handleDeleteStoredAsset(record)}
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
                      disabled={saving || isUploadingAny}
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
          policyDocuments={policyWorkspace}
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
                placeholder="e.g., Updated auth hero banner, RR logo, and login ad space"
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
