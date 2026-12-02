import { memo, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Grid3X3,
  Heart,
  Home,
  LayoutList,
  MessageCircle,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  User,
  Wifi,
} from "lucide-react";
import { SAKHI_DESIGN_TOKENS } from "../../theme/designTokens";
import type {
  BannerTone,
  ManagedPolicyDocumentType,
  PolicyDocumentsWorkspaceResponse,
  SakhiVisualConfig,
  VisualAdPlacement,
  VisualAdSpaceItem,
} from "../../types/visualConfig";
import { VisualAssetImage } from "../ui/VisualAssetImage";

export type PreviewScreenId =
  | "onboarding"
  | "login"
  | "home"
  | "explore"
  | "community"
  | "safety"
  | "profile";

type DevicePresetKey = "compact" | "standard" | "large";
type SimulatedState = "normal" | "loading" | "error";

const RR_LOGO_FALLBACK = "/branding/rr_logo.png";
const AUTH_HERO_FALLBACK = "/branding/auth_hero_banner.png";

const DEVICE_PRESETS: Record<
  DevicePresetKey,
  { label: string; width: number; height: number }
> = {
  compact: { label: "Compact (320)", width: 304, height: 610 },
  standard: { label: "Standard (375)", width: 344, height: 685 },
  large: { label: "Large (412)", width: 376, height: 735 },
};

interface SampleFeedPost {
  id: string;
  author: string;
  handle: string;
  location: string;
  category: string;
  caption: string;
  likes: number;
  gradient: [string, string];
  tag: string;
}

const SAMPLE_FEED_POSTS: SampleFeedPost[] = [
  {
    id: "p1",
    author: "Ananya Sharma",
    handle: "@ananya.rr",
    location: "Bengaluru",
    category: "Safety Circle",
    caption: "Evening commute check-in completed safely with my trusted circle.",
    likes: 84,
    gradient: ["#6A1B7A", "#C84B82"],
    tag: "Safety Tip",
  },
  {
    id: "p2",
    author: "Meera Nair",
    handle: "@meera.crafts",
    location: "Kochi",
    category: "Women-Owned",
    caption: "Handloom festive collection now listed in the RR Business Hub.",
    likes: 129,
    gradient: ["#8E246F", "#E68A6E"],
    tag: "Business",
  },
  {
    id: "p3",
    author: "Kavya Reddy",
    handle: "@kavya.wellness",
    location: "Hyderabad",
    category: "Wellness",
    caption: "5-minute guided box breathing before bed changed my whole week.",
    likes: 63,
    gradient: ["#2E6E65", "#65B0A2"],
    tag: "Wellness",
  },
  {
    id: "p4",
    author: "Divya Menon",
    handle: "@divya.safe",
    location: "Chennai",
    category: "Community",
    caption: "Hosting a weekend self-defense workshop for college students.",
    likes: 152,
    gradient: ["#512DA8", "#AB47BC"],
    tag: "Event",
  },
  {
    id: "p5",
    author: "Priya Deshmukh",
    handle: "@priya.reads",
    location: "Pune",
    category: "Stories",
    caption: "Grateful for a respectful space where women support each other.",
    likes: 97,
    gradient: ["#9C2760", "#F06292"],
    tag: "Story",
  },
  {
    id: "p6",
    author: "Ritu Verma",
    handle: "@ritu.tech",
    location: "Jaipur",
    category: "Mentorship",
    caption: "Free resume review session for first-time women founders this Sunday.",
    likes: 118,
    gradient: ["#3949AB", "#7E57C2"],
    tag: "Career",
  },
];

const FALLBACK_POLICY_DOCS: Record<
  ManagedPolicyDocumentType,
  { title: string; version: string; summary: string; bodyMarkdown: string }
> = {
  TERMS: {
    title: "Terms and Conditions",
    version: "v1.0",
    summary: "Baseline terms governing eligibility, SOS safety features, and community standards.",
    bodyMarkdown: `# Terms and Conditions

Welcome to our women-focused safety, community, and wellness platform.

## 1. Eligibility & Safe Community Standards
- Members must meet the configured minimum registration age and complete eligibility verification where required.
- Harassment, impersonation, doxxing, or misuse of SOS alerts are strictly prohibited.

## 2. Emergency SOS & Safety Features
- SOS alerts, live location sharing, and verified helpline shortcuts are assistive safety tools.
- In an immediate emergency in India, always dial 112 ERSS, 100 Police, or 181 Women Helpline.`,
  },
  PRIVACY: {
    title: "Privacy Policy",
    version: "v1.0",
    summary: "Baseline privacy notice covering DPDP data minimization and member controls.",
    bodyMarkdown: `# Privacy Policy

Built around privacy, dignity, and India's Digital Personal Data Protection (DPDP) principles.

## 1. Information We Collect
- Mobile phone number for OTP authentication, display name, username, and date of birth.
- Opt-in emergency contacts and live location shared strictly during active safety sessions.

## 2. Sensitive Data Isolation
- Raw 12-digit Aadhaar numbers and OTPs are never stored in plain text or exposed to admins.`,
  },
};

interface VirtualMobilePreviewProps {
  draft: SakhiVisualConfig;
  published: SakhiVisualConfig;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
  policyDocuments?: PolicyDocumentsWorkspaceResponse | null;
}

interface PreviewPalette {
  primary: string;
  accentRose: string;
  background: string;
  surface: string;
  surfaceTint: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  sosRed: string;
  sosRedSoft: string;
  successGreen: string;
  successGreenSoft: string;
}

function getAnnouncementColors(tone: BannerTone, palette: PreviewPalette, isDark: boolean) {
  if (tone === "rose") {
    return {
      bg: isDark ? "rgba(185, 71, 118, 0.2)" : "#FCE8F1",
      border: palette.accentRose,
      fg: isDark ? "#F7B5D0" : "#8A1C50",
    };
  }
  if (tone === "mint") {
    return {
      bg: isDark ? "rgba(31, 138, 112, 0.22)" : palette.successGreenSoft,
      border: palette.successGreen,
      fg: isDark ? "#A9E8D6" : "#115C4A",
    };
  }
  if (tone === "amber") {
    return {
      bg: isDark ? "rgba(217, 119, 6, 0.22)" : "#FEF3C7",
      border: "#D97706",
      fg: isDark ? "#FCD34D" : "#92400E",
    };
  }
  return {
    bg: palette.surfaceTint,
    border: palette.primary,
    fg: palette.primary,
  };
}

function PreviewAdSpaceCarousel({
  ads,
  placement,
  palette,
}: {
  ads: VisualAdSpaceItem[];
  placement: VisualAdPlacement;
  palette: PreviewPalette;
}) {
  const [index, setIndex] = useState(0);
  const activeAds = useMemo(
    () =>
      ads
        .filter((ad) => ad.enabled && ad.placement === placement)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [ads, placement],
  );

  if (activeAds.length === 0) {
    return null;
  }

  const safeIndex = Math.min(index, activeAds.length - 1);
  const current = activeAds[safeIndex];

  return (
    <div className="vmp-ad-carousel" aria-label={`${placement} ad space`}>
      <div
        className="vmp-ad-card"
        style={{
          background: palette.surface,
          borderColor: palette.border,
        }}
      >
        {current.imageUrl && (
          <div className="vmp-ad-card__media" style={{ background: palette.surfaceTint }}>
            <VisualAssetImage src={current.imageUrl} alt={current.title} />
          </div>
        )}
        <div className="vmp-ad-card__body">
          <div className="vmp-ad-card__top">
            {current.badgeText && (
              <span
                className="vmp-ad-badge"
                style={{
                  background: `${palette.primary}1a`,
                  color: palette.primary,
                }}
              >
                {current.badgeText}
              </span>
            )}
            {activeAds.length > 1 && (
              <span className="vmp-ad-counter" style={{ color: palette.textMuted }}>
                {safeIndex + 1}/{activeAds.length}
              </span>
            )}
          </div>
          <strong className="vmp-ad-title" style={{ color: palette.textPrimary }}>
            {current.title}
          </strong>
          {current.subtitle && (
            <p className="vmp-ad-subtitle" style={{ color: palette.textSecondary }}>
              {current.subtitle}
            </p>
          )}
          {current.ctaLabel && (
            <span className="vmp-ad-cta" style={{ color: palette.primary }}>
              {current.ctaLabel} →
            </span>
          )}
        </div>
      </div>

      {activeAds.length > 1 && (
        <div className="vmp-ad-controls">
          <button
            type="button"
            className="vmp-ad-nav-btn"
            aria-label="Previous ad"
            style={{ color: palette.textSecondary, borderColor: palette.border }}
            onClick={() =>
              setIndex((prev) => (prev - 1 + activeAds.length) % activeAds.length)
            }
          >
            <ChevronLeft size={12} />
          </button>
          <div className="vmp-ad-dots">
            {activeAds.map((ad, idx) => (
              <button
                key={ad.id}
                type="button"
                aria-label={`Ad ${idx + 1}`}
                className="vmp-dot"
                style={{
                  background: idx === safeIndex ? palette.primary : palette.border,
                  width: idx === safeIndex ? "14px" : "6px",
                }}
                onClick={() => setIndex(idx)}
              />
            ))}
          </div>
          <button
            type="button"
            className="vmp-ad-nav-btn"
            aria-label="Next ad"
            style={{ color: palette.textSecondary, borderColor: palette.border }}
            onClick={() => setIndex((prev) => (prev + 1) % activeAds.length)}
          >
            <ChevronRight size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

function renderPolicyMarkdownLines(markdown: string, docTitle: string, palette: PreviewPalette) {
  const lines = markdown.split(/\r?\n/);
  let skippedDuplicateH1 = false;
  return lines
    .map((raw) => raw.trim())
    .filter((line) => line.length > 0)
    .map((line, idx) => {
      if (line.startsWith("### ")) {
        return (
          <strong
            key={idx}
            style={{ display: "block", margin: "8px 0 3px", fontSize: "12px", color: palette.textPrimary }}
          >
            {line.slice(4)}
          </strong>
        );
      }
      if (line.startsWith("## ")) {
        return (
          <h5
            key={idx}
            style={{ margin: "10px 0 4px", fontSize: "12.5px", color: palette.primary }}
          >
            {line.slice(3)}
          </h5>
        );
      }
      if (line.startsWith("# ")) {
        const heading = line.slice(2).trim();
        if (!skippedDuplicateH1 && heading.toLowerCase() === docTitle.trim().toLowerCase()) {
          skippedDuplicateH1 = true;
          return null;
        }
        return (
          <h4
            key={idx}
            style={{ margin: "6px 0 6px", fontSize: "14px", color: palette.textPrimary }}
          >
            {heading}
          </h4>
        );
      }
      if (line.startsWith("- ") || line.startsWith("* ")) {
        return (
          <div
            key={idx}
            style={{
              paddingLeft: "10px",
              marginBottom: "4px",
              fontSize: "11px",
              lineHeight: 1.4,
              color: palette.textSecondary,
            }}
          >
            • {line.slice(2).replace(/\*\*(.*?)\*\*/g, "$1")}
          </div>
        );
      }
      return (
        <p
          key={idx}
          style={{
            margin: "0 0 6px",
            fontSize: "11px",
            lineHeight: 1.45,
            color: palette.textSecondary,
          }}
        >
          {line.replace(/\*\*(.*?)\*\*/g, "$1")}
        </p>
      );
    });
}

export const VirtualMobilePreview = memo(function VirtualMobilePreview({
  draft,
  published,
  publishedVersion,
  hasUnpublishedChanges,
  policyDocuments = null,
}: VirtualMobilePreviewProps) {
  const [sourceMode, setSourceMode] = useState<"draft" | "published">("draft");
  const [devicePreset, setDevicePreset] = useState<DevicePresetKey>("standard");
  const [activeScreen, setActiveScreen] = useState<PreviewScreenId>("login");
  const [authSubMode, setAuthSubMode] = useState<"register" | "signin">("register");
  const [onboardingIndex, setOnboardingIndex] = useState(0);
  const [previewDark, setPreviewDark] = useState(false);
  const [simState, setSimState] = useState<SimulatedState>("normal");
  const [openPolicyType, setOpenPolicyType] = useState<ManagedPolicyDocumentType | null>(null);
  const [openPostIndex, setOpenPostIndex] = useState<number | null>(null);
  const [profileLayout, setProfileLayout] = useState<"grid" | "feed">("grid");
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({ p1: true });
  const [savedPostIds, setSavedPostIds] = useState<Record<string, boolean>>({});

  const activeConfig = sourceMode === "draft" ? draft : published;
  const effectiveDark =
    activeConfig.theme.defaultMode === "dark"
      ? true
      : activeConfig.theme.defaultMode === "light"
        ? false
        : previewDark;

  const palette = useMemo<PreviewPalette>(() => {
    const base = effectiveDark
      ? SAKHI_DESIGN_TOKENS.colors.dark
      : SAKHI_DESIGN_TOKENS.colors.light;
    return {
      primary: effectiveDark ? base.primary : activeConfig.theme.primaryColor || base.primary,
      accentRose: effectiveDark
        ? base.accentRose
        : activeConfig.theme.accentRoseColor || base.accentRose,
      background: effectiveDark
        ? base.background
        : activeConfig.theme.backgroundColor || base.background,
      surface: effectiveDark
        ? base.surface
        : activeConfig.theme.surfaceColor || base.surface,
      surfaceTint: base.surfaceTint,
      textPrimary: base.textPrimary,
      textSecondary: base.textSecondary,
      textMuted: base.textMuted,
      border: base.borderSubtle,
      sosRed: base.sosRed,
      sosRedSoft: base.sosRedSoft,
      successGreen: base.successGreen,
      successGreenSoft: base.successGreenSoft,
    };
  }, [activeConfig.theme, effectiveDark]);

  const dimensions = DEVICE_PRESETS[devicePreset];
  const visibleSlides = activeConfig.onboardingSlides.filter((s) => s.visible);
  const safeSlideIndex = visibleSlides.length
    ? Math.min(onboardingIndex, visibleSlides.length - 1)
    : 0;
  const currentSlide = visibleSlides[safeSlideIndex] ?? activeConfig.onboardingSlides[0];

  const greetingHeadline = activeConfig.dashboard.greetingHeadline
    .replace(/\{name\}/gi, "Asha")
    .trim();

  const announcementStyle = getAnnouncementColors(
    activeConfig.dashboard.announcementTone,
    palette,
    effectiveDark,
  );

  const showBottomNav =
    simState === "normal" &&
    openPolicyType === null &&
    openPostIndex === null &&
    (activeScreen === "home" ||
      activeScreen === "explore" ||
      activeScreen === "community" ||
      activeScreen === "profile");

  function handleSwitchScreen(next: PreviewScreenId) {
    setOpenPolicyType(null);
    setOpenPostIndex(null);
    setActiveScreen(next);
  }

  function handleResetPreview() {
    setSourceMode("draft");
    setDevicePreset("standard");
    setActiveScreen("login");
    setAuthSubMode("register");
    setOnboardingIndex(0);
    setPreviewDark(false);
    setSimState("normal");
    setOpenPolicyType(null);
    setOpenPostIndex(null);
    setProfileLayout("grid");
  }

  function toggleLike(postId: string) {
    setLikedPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  }

  function toggleSave(postId: string) {
    setSavedPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
  }

  const activePolicyData = useMemo(() => {
    if (!openPolicyType) return null;
    const docWorkspace = policyDocuments?.documents?.[openPolicyType];
    if (docWorkspace) {
      if (sourceMode === "draft") {
        return {
          title: docWorkspace.draft.title,
          version: `${docWorkspace.draft.versionLabel} (Draft)`,
          summary: docWorkspace.draft.summary,
          bodyMarkdown: docWorkspace.draft.bodyMarkdown,
          isDraft: true,
        };
      }
      return {
        title: docWorkspace.published.title,
        version: docWorkspace.published.version,
        summary: docWorkspace.published.summary,
        bodyMarkdown: docWorkspace.published.bodyMarkdown,
        isDraft: false,
      };
    }
    const fallback = FALLBACK_POLICY_DOCS[openPolicyType];
    return {
      title: fallback.title,
      version: fallback.version,
      summary: fallback.summary,
      bodyMarkdown: fallback.bodyMarkdown,
      isDraft: false,
    };
  }, [openPolicyType, policyDocuments, sourceMode]);

  const orderedViewerPosts = useMemo(() => {
    if (openPostIndex === null) return [];
    return [
      ...SAMPLE_FEED_POSTS.slice(openPostIndex),
      ...SAMPLE_FEED_POSTS.slice(0, openPostIndex),
    ];
  }, [openPostIndex]);

  return (
    <aside
      className="panel visual-studio-preview-pane"
      aria-label="Interactive virtual mobile device preview"
    >
      <div className="vmp-toolbar">
        <div className="vmp-toolbar__row">
          <strong className="vmp-title">
            <Smartphone size={16} /> Virtual Mobile Preview
          </strong>
          <div className="vmp-toolbar-actions">
            <div className="vmp-segmented" role="group" aria-label="Configuration source">
              <button
                type="button"
                className={sourceMode === "draft" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
                onClick={() => setSourceMode("draft")}
              >
                Draft {hasUnpublishedChanges ? "•" : ""}
              </button>
              <button
                type="button"
                className={
                  sourceMode === "published" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"
                }
                onClick={() => setSourceMode("published")}
              >
                Live v{publishedVersion}
              </button>
            </div>
            <button
              type="button"
              className="icon-button"
              title="Reset preview controls"
              onClick={handleResetPreview}
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        <div className="vmp-toolbar__row">
          <div className="vmp-segmented" role="group" aria-label="Device dimensions">
            {(Object.keys(DEVICE_PRESETS) as DevicePresetKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={devicePreset === key ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
                onClick={() => setDevicePreset(key)}
              >
                {DEVICE_PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="vmp-toolbar-actions">
            <div className="vmp-segmented" role="group" aria-label="Simulated state">
              {(["normal", "loading", "error"] as SimulatedState[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={simState === mode ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
                  onClick={() => setSimState(mode)}
                >
                  {mode === "normal" ? "Live" : mode === "loading" ? "Load" : "Offline"}
                </button>
              ))}
            </div>

            {activeConfig.theme.defaultMode === "system" ? (
              <button
                type="button"
                className="icon-button"
                title={
                  effectiveDark ? "Switch preview to Light mode" : "Switch preview to Dark mode"
                }
                onClick={() => setPreviewDark((v) => !v)}
              >
                {effectiveDark ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            ) : (
              <span className="vmp-theme-lock">
                {effectiveDark ? <Moon size={12} /> : <Sun size={12} />}
                {effectiveDark ? "Dark" : "Light"}
              </span>
            )}
          </div>
        </div>

        <div className="vmp-screen-pills" role="tablist" aria-label="Preview screens">
          {(
            [
              ["onboarding", "Onboarding"],
              ["login", "Auth / Login"],
              ["home", "Home"],
              ["explore", "Explore"],
              ["community", "Social Wall"],
              ["safety", "Safety"],
              ["profile", "Profile"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeScreen === id && openPolicyType === null && openPostIndex === null}
              className={
                activeScreen === id && openPolicyType === null && openPostIndex === null
                  ? "vmp-pill vmp-pill--active"
                  : "vmp-pill"
              }
              onClick={() => handleSwitchScreen(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="vmp-stage">
        <div
          className="vmp-device-frame"
          style={{
            width: `${dimensions.width}px`,
            height: `${dimensions.height}px`,
          }}
        >
          <div
            className="vmp-screen"
            style={{
              background: palette.background,
              color: palette.textPrimary,
            }}
          >
            {/* Status Bar */}
            <div className="vmp-statusbar" style={{ color: palette.textPrimary }}>
              <span>9:41</span>
              <div className="vmp-dynamic-island" aria-hidden="true" />
              <span className="vmp-statusbar__icons">
                <Wifi size={12} />
                <span>5G</span>
              </span>
            </div>

            {/* Viewport */}
            <div
              className="vmp-viewport"
              style={{ paddingBottom: showBottomNav ? "76px" : "18px" }}
            >
              {simState === "loading" && (
                <div className="vmp-state-box">
                  <div className="vmp-skeleton vmp-skeleton--banner" style={{ background: palette.surfaceTint }} />
                  <div className="vmp-skeleton vmp-skeleton--title" style={{ background: palette.surfaceTint }} />
                  <div className="vmp-skeleton vmp-skeleton--card" style={{ background: palette.surface }} />
                  <div className="vmp-skeleton vmp-skeleton--card" style={{ background: palette.surface }} />
                  <small style={{ color: palette.textMuted }}>
                    Hydrating published visual configuration…
                  </small>
                </div>
              )}

              {simState === "error" && (
                <div
                  className="vmp-error-card"
                  style={{ background: palette.surface, borderColor: palette.border }}
                >
                  <AlertTriangle size={28} color={palette.accentRose} />
                  <h4>Offline / Config Fallback Mode</h4>
                  <p style={{ color: palette.textSecondary }}>
                    Network unavailable. The Flutter app renders the last cached published config
                    or bundled RR assets without crashing.
                  </p>
                  <button
                    type="button"
                    className="vmp-cta"
                    style={{ background: palette.primary }}
                    onClick={() => setSimState("normal")}
                  >
                    Return to Live Preview
                  </button>
                </div>
              )}

              {/* In-Device Legal Policy Document Viewer */}
              {simState === "normal" && openPolicyType && activePolicyData && (
                <div className="vmp-policy-viewer">
                  <div className="vmp-subpage-bar" style={{ borderColor: palette.border }}>
                    <button
                      type="button"
                      className="vmp-back-btn"
                      style={{ color: palette.primary }}
                      onClick={() => setOpenPolicyType(null)}
                    >
                      <ArrowLeft size={16} /> Back
                    </button>
                    <strong>{activePolicyData.title}</strong>
                  </div>
                  <div
                    className="vmp-policy-meta"
                    style={{
                      background: palette.surfaceTint,
                      borderColor: palette.border,
                    }}
                  >
                    <span className="vmp-policy-badge" style={{ color: palette.primary }}>
                      <FileText size={12} />{" "}
                      {activePolicyData.isDraft ? "DRAFT PREVIEW" : "PUBLISHED LEGAL DOC"} ·{" "}
                      {activePolicyData.version}
                    </span>
                    {activePolicyData.summary && (
                      <small style={{ color: palette.textSecondary }}>
                        {activePolicyData.summary}
                      </small>
                    )}
                  </div>
                  <div
                    className="vmp-policy-body"
                    style={{ background: palette.surface, borderColor: palette.border }}
                  >
                    {renderPolicyMarkdownLines(
                      activePolicyData.bodyMarkdown,
                      activePolicyData.title,
                      palette,
                    )}
                  </div>
                </div>
              )}

              {/* In-Device Instagram-Style Vertical Post Feed Viewer */}
              {simState === "normal" && !openPolicyType && openPostIndex !== null && (
                <div className="vmp-ig-viewer">
                  <div className="vmp-subpage-bar" style={{ borderColor: palette.border }}>
                    <button
                      type="button"
                      className="vmp-back-btn"
                      style={{ color: palette.primary }}
                      onClick={() => setOpenPostIndex(null)}
                    >
                      <ArrowLeft size={16} /> Back to Grid
                    </button>
                    <strong>Posts</strong>
                  </div>
                  <div className="vmp-ig-viewer-list">
                    {orderedViewerPosts.map((post) => {
                      const liked = Boolean(likedPostIds[post.id]);
                      const saved = Boolean(savedPostIds[post.id]);
                      return (
                        <article
                          key={post.id}
                          className="vmp-ig-post"
                          style={{ background: palette.surface, borderColor: palette.border }}
                        >
                          <div className="vmp-ig-post__head">
                            <span className="vmp-ig-ring" style={{ borderColor: palette.accentRose }}>
                              <span className="vmp-ig-avatar" style={{ background: palette.primary }}>
                                {post.author[0]}
                              </span>
                            </span>
                            <div className="vmp-ig-author">
                              <strong>{post.author}</strong>
                              <small style={{ color: palette.textMuted }}>
                                {post.location} • {post.category}
                              </small>
                            </div>
                          </div>
                          <div
                            className="vmp-ig-media"
                            style={{
                              background: `linear-gradient(135deg, ${post.gradient[0]}, ${post.gradient[1]})`,
                              color: "#fff",
                            }}
                          >
                            <span className="vmp-ig-media-pill">{post.tag}</span>
                          </div>
                          <div className="vmp-ig-actions" style={{ color: palette.textPrimary }}>
                            <div>
                              <button
                                type="button"
                                className="vmp-icon-ghost"
                                aria-label="Like post"
                                onClick={() => toggleLike(post.id)}
                              >
                                <Heart
                                  size={17}
                                  color={liked ? palette.accentRose : palette.textPrimary}
                                  fill={liked ? palette.accentRose : "none"}
                                />
                              </button>
                              <MessageCircle size={17} />
                              <Send size={16} />
                            </div>
                            <button
                              type="button"
                              className="vmp-icon-ghost"
                              aria-label="Save post"
                              onClick={() => toggleSave(post.id)}
                            >
                              <Bookmark
                                size={17}
                                color={saved ? palette.primary : palette.textPrimary}
                                fill={saved ? palette.primary : "none"}
                              />
                            </button>
                          </div>
                          <div className="vmp-ig-caption">
                            <strong>{post.likes + (liked ? 1 : 0)} likes</strong>
                            <p>
                              <strong>{post.author}</strong> {post.caption}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Screen 1: Onboarding */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "onboarding" &&
                currentSlide && (
                  <div className="vmp-onboarding">
                    <div className="vmp-onboarding__brand">
                      <VisualAssetImage
                        src={activeConfig.branding.logoUrl}
                        fallbackSrc={RR_LOGO_FALLBACK}
                        alt="App Logo"
                        className="vmp-logo-img"
                      />
                      <strong style={{ color: palette.primary }}>
                        {activeConfig.branding.appName}
                      </strong>
                    </div>
                    <div
                      className="vmp-onboarding__art"
                      style={{ background: palette.surface, borderColor: palette.border }}
                    >
                      {currentSlide.imageUrl ? (
                        <VisualAssetImage src={currentSlide.imageUrl} alt={currentSlide.title} />
                      ) : (
                        <div className="vmp-art-placeholder" style={{ color: palette.primary }}>
                          <Sparkles size={34} />
                          <small>{activeConfig.branding.tagline}</small>
                        </div>
                      )}
                    </div>
                    <h3>{currentSlide.title}</h3>
                    <p style={{ color: palette.textSecondary }}>{currentSlide.subtitle}</p>
                    <div className="vmp-dots">
                      {visibleSlides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          aria-label={`Slide ${idx + 1}`}
                          className="vmp-dot"
                          style={{
                            background: idx === safeSlideIndex ? palette.primary : palette.border,
                            width: idx === safeSlideIndex ? "18px" : "6px",
                          }}
                          onClick={() => setOnboardingIndex(idx)}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="vmp-cta"
                      style={{ background: palette.primary }}
                      onClick={() =>
                        safeSlideIndex < visibleSlides.length - 1
                          ? setOnboardingIndex(safeSlideIndex + 1)
                          : handleSwitchScreen("login")
                      }
                    >
                      {safeSlideIndex < visibleSlides.length - 1 ? "Next" : "Get Started"}
                    </button>
                  </div>
                )}

              {/* Screen 2: Auth / Create Account (Slide 1 Spec) */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "login" && (
                  <div className="vmp-login">
                    <div className="vmp-auth-mode-switch" style={{ background: palette.surfaceTint }}>
                      <button
                        type="button"
                        className="vmp-auth-mode-btn"
                        style={
                          authSubMode === "register"
                            ? { background: palette.surface, color: palette.primary }
                            : { color: palette.textMuted }
                        }
                        onClick={() => setAuthSubMode("register")}
                      >
                        Create Account
                      </button>
                      <button
                        type="button"
                        className="vmp-auth-mode-btn"
                        style={
                          authSubMode === "signin"
                            ? { background: palette.surface, color: palette.primary }
                            : { color: palette.textMuted }
                        }
                        onClick={() => setAuthSubMode("signin")}
                      >
                        Sign In
                      </button>
                    </div>

                    <div
                      className="vmp-auth-hero-wrap"
                      style={{ borderColor: palette.border, background: palette.surface }}
                    >
                      <VisualAssetImage
                        src={activeConfig.pageContent.auth.heroBannerUrl}
                        fallbackSrc={AUTH_HERO_FALLBACK}
                        alt="Auth Hero Banner"
                        className="vmp-auth-hero-img"
                      />
                      <div className="vmp-auth-logo-chip" style={{ background: palette.surface }}>
                        <VisualAssetImage
                          src={activeConfig.branding.logoUrl}
                          fallbackSrc={RR_LOGO_FALLBACK}
                          alt="RR Logo"
                          className="vmp-logo-img"
                        />
                      </div>
                    </div>

                    <h3 style={{ color: palette.textPrimary }}>
                      {authSubMode === "register"
                        ? activeConfig.pageContent.auth.createAccountHeading ||
                          "Create your account"
                        : activeConfig.pageContent.auth.signInHeading || "Sign in to your account"}
                    </h3>
                    <p style={{ color: palette.textSecondary }}>
                      {activeConfig.pageContent.auth.createAccountSubtitle ||
                        activeConfig.branding.tagline}
                    </p>

                    <div
                      className="vmp-mock-input"
                      style={{ background: palette.surface, borderColor: palette.border }}
                    >
                      <span style={{ color: palette.primary }}>+91</span>
                      <span style={{ color: palette.textMuted }}>98765 43210</span>
                    </div>

                    <button
                      type="button"
                      className="vmp-cta"
                      style={{ background: palette.primary }}
                      onClick={() => handleSwitchScreen("home")}
                    >
                      {activeConfig.pageContent.auth.primaryCtaLabel || "Send OTP"}
                    </button>

                    {activeConfig.pageContent.auth.showGoogleSignIn && (
                      <button
                        type="button"
                        className="vmp-google-btn"
                        style={{
                          background: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        }}
                        onClick={() => handleSwitchScreen("home")}
                      >
                        Continue with Google
                      </button>
                    )}

                    {/* Multi-Ad Space (login_bottom) */}
                    <PreviewAdSpaceCarousel
                      ads={activeConfig.adSpaces}
                      placement="login_bottom"
                      palette={palette}
                    />

                    {/* Live Legal Policy Links */}
                    <div className="vmp-legal-footer" style={{ color: palette.textMuted }}>
                      <span>By continuing you agree to our</span>
                      <div className="vmp-legal-links">
                        <button
                          type="button"
                          className="vmp-legal-link"
                          style={{ color: palette.primary }}
                          onClick={() => setOpenPolicyType("TERMS")}
                        >
                          Terms and Conditions
                        </button>
                        <span>&amp;</span>
                        <button
                          type="button"
                          className="vmp-legal-link"
                          style={{ color: palette.primary }}
                          onClick={() => setOpenPolicyType("PRIVACY")}
                        >
                          Privacy Policy
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              {/* Screen 3: Home Dashboard (Slide 2 Spec) */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "home" && (
                  <div className="vmp-home">
                    <div className="vmp-appbar">
                      <div className="vmp-appbar__left">
                        <VisualAssetImage
                          src={activeConfig.branding.logoUrl}
                          fallbackSrc={RR_LOGO_FALLBACK}
                          alt="RR Logo"
                          className="vmp-logo-sm"
                        />
                        <strong>{activeConfig.branding.appName}</strong>
                      </div>
                      <Bell size={17} color={palette.primary} />
                    </div>

                    {activeConfig.dashboard.announcementEnabled &&
                      activeConfig.dashboard.announcementText && (
                        <div
                          className="vmp-announcement"
                          style={{
                            background: announcementStyle.bg,
                            borderColor: announcementStyle.border,
                            color: announcementStyle.fg,
                          }}
                        >
                          {activeConfig.dashboard.announcementText}
                        </div>
                      )}

                    <div
                      className="vmp-hero-card"
                      style={{
                        background: palette.surface,
                        borderColor: palette.border,
                      }}
                    >
                      {activeConfig.dashboard.heroBannerUrl && (
                        <VisualAssetImage
                          src={activeConfig.dashboard.heroBannerUrl}
                          alt="Home hero banner"
                          className="vmp-card-banner-img"
                        />
                      )}
                      <small style={{ color: palette.accentRose }}>
                        {activeConfig.pageContent.home.communityBadgeText || "YOUR RR COMMUNITY"}
                      </small>
                      <h4 style={{ color: palette.primary }}>{greetingHeadline}</h4>
                      <p style={{ color: palette.textSecondary }}>
                        {activeConfig.dashboard.greetingSubtitle}
                      </p>
                    </div>

                    {/* Safety Concern Card */}
                    <div
                      className="vmp-safety-concern-card"
                      style={{
                        background: palette.surface,
                        borderColor: palette.border,
                      }}
                    >
                      {activeConfig.pageContent.home.safetyConcernBannerUrl && (
                        <VisualAssetImage
                          src={activeConfig.pageContent.home.safetyConcernBannerUrl}
                          alt="Safety concern banner"
                          className="vmp-card-banner-img"
                        />
                      )}
                      <span
                        className="vmp-mini-pill"
                        style={{
                          background: palette.sosRedSoft,
                          color: palette.sosRed,
                        }}
                      >
                        {activeConfig.pageContent.home.safetyConcernBadge || "DISCREET SUPPORT"}
                      </span>
                      <strong style={{ color: palette.textPrimary }}>
                        {activeConfig.pageContent.home.safetyConcernTitle}
                      </strong>
                      <p style={{ color: palette.textSecondary }}>
                        {activeConfig.pageContent.home.safetyConcernSubtitle}
                      </p>
                      <div className="vmp-dual-ctas">
                        <button
                          type="button"
                          className="vmp-mini-cta"
                          style={{ background: palette.primary, color: "#fff" }}
                          onClick={() => handleSwitchScreen("safety")}
                        >
                          {activeConfig.pageContent.home.safetyConcernPrimaryCta || "Report"}
                        </button>
                        <button
                          type="button"
                          className="vmp-mini-cta vmp-mini-cta--ghost"
                          style={{
                            borderColor: palette.border,
                            color: palette.primary,
                            background: palette.surfaceTint,
                          }}
                          onClick={() => handleSwitchScreen("safety")}
                        >
                          {activeConfig.pageContent.home.safetyConcernSecondaryCta || "Safety Hub"}
                        </button>
                      </div>
                    </div>

                    {/* Optional Eligibility Verification Card */}
                    {activeConfig.pageContent.home.verificationCardVisible && (
                      <div
                        className="vmp-verify-card"
                        style={{
                          background: palette.surfaceTint,
                          borderColor: palette.border,
                        }}
                      >
                        <ShieldCheck size={18} color={palette.primary} />
                        <div>
                          <strong style={{ color: palette.textPrimary }}>
                            {activeConfig.pageContent.home.verificationCardTitle}
                          </strong>
                          <p style={{ color: palette.textSecondary }}>
                            {activeConfig.pageContent.home.verificationCardSubtitle}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Home Promotional Ad Space */}
                    <PreviewAdSpaceCarousel
                      ads={activeConfig.adSpaces}
                      placement="home_banner"
                      palette={palette}
                    />

                    <div className="vmp-section-head">
                      <strong style={{ color: palette.textPrimary }}>
                        {activeConfig.pageContent.home.forYouSectionTitle || "For You"}
                      </strong>
                    </div>

                    <div className="vmp-quick-grid">
                      {[
                        { label: "Explore", screen: "explore" as PreviewScreenId },
                        { label: "Social Wall", screen: "community" as PreviewScreenId },
                        { label: "Profile", screen: "profile" as PreviewScreenId },
                        { label: "Safety SOS", screen: "safety" as PreviewScreenId, danger: true },
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          className="vmp-quick-tile"
                          style={{
                            background: item.danger ? palette.sosRedSoft : palette.surface,
                            borderColor: palette.border,
                            color: item.danger ? palette.sosRed : palette.primary,
                          }}
                          onClick={() => handleSwitchScreen(item.screen)}
                        >
                          <strong>{item.label}</strong>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {/* Screen 4: Explore Hub with Instagram-Style Grid & Viewer (Slide 2 Spec) */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "explore" && (
                  <div className="vmp-explore">
                    <div className="vmp-appbar">
                      <div className="vmp-appbar__left">
                        <Compass size={17} color={palette.primary} />
                        <strong>{activeConfig.pageContent.explore.headerTitle || "Explore"}</strong>
                      </div>
                      <span
                        className="vmp-mini-pill"
                        style={{
                          background: palette.surfaceTint,
                          color: palette.primary,
                        }}
                      >
                        {activeConfig.pageContent.explore.instagramScrollEnabled
                          ? "IG Scroll ON"
                          : "Grid Only"}
                      </span>
                    </div>

                    <div
                      className="vmp-hero-card"
                      style={{ background: palette.surface, borderColor: palette.border }}
                    >
                      {activeConfig.pageContent.explore.bannerImageUrl && (
                        <VisualAssetImage
                          src={activeConfig.pageContent.explore.bannerImageUrl}
                          alt="Explore banner"
                          className="vmp-card-banner-img"
                        />
                      )}
                      <h4 style={{ color: palette.primary }}>
                        {activeConfig.pageContent.explore.bannerTitle || "Discover Your Community"}
                      </h4>
                      <p style={{ color: palette.textSecondary }}>
                        {activeConfig.pageContent.explore.bannerSubtitle}
                      </p>
                    </div>

                    <PreviewAdSpaceCarousel
                      ads={activeConfig.adSpaces}
                      placement="explore_feed"
                      palette={palette}
                    />

                    <div className="vmp-section-head">
                      <strong style={{ color: palette.textPrimary }}>Community Highlights</strong>
                      <small style={{ color: palette.textMuted }}>Tap tile to scroll feed</small>
                    </div>

                    <div className="vmp-ig-grid">
                      {SAMPLE_FEED_POSTS.map((post, idx) => (
                        <button
                          key={post.id}
                          type="button"
                          className="vmp-ig-tile"
                          style={{
                            background: `linear-gradient(135deg, ${post.gradient[0]}, ${post.gradient[1]})`,
                          }}
                          onClick={() => {
                            if (activeConfig.pageContent.explore.instagramScrollEnabled) {
                              setOpenPostIndex(idx);
                            }
                          }}
                        >
                          <span className="vmp-ig-tile__tag">{post.tag}</span>
                          <span className="vmp-ig-tile__likes">♥ {post.likes}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {/* Screen 5: Edge-to-Edge Social Wall */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "community" && (
                  <div className="vmp-community">
                    <div className="vmp-appbar">
                      <div className="vmp-appbar__left">
                        <VisualAssetImage
                          src={activeConfig.branding.logoUrl}
                          fallbackSrc={RR_LOGO_FALLBACK}
                          alt="RR Logo"
                          className="vmp-logo-sm"
                        />
                        <strong>Social Wall</strong>
                      </div>
                      <Search size={17} color={palette.primary} />
                    </div>

                    <PreviewAdSpaceCarousel
                      ads={activeConfig.adSpaces}
                      placement="community_feed"
                      palette={palette}
                    />

                    {SAMPLE_FEED_POSTS.slice(0, 2).map((post, idx) => {
                      const liked = Boolean(likedPostIds[post.id]);
                      const saved = Boolean(savedPostIds[post.id]);
                      return (
                        <article
                          key={post.id}
                          className="vmp-ig-post"
                          style={{
                            background: palette.surface,
                            borderColor: palette.border,
                            marginBottom: "10px",
                          }}
                        >
                          <div className="vmp-ig-post__head">
                            <span
                              className="vmp-ig-ring"
                              style={{ borderColor: palette.accentRose }}
                            >
                              <span
                                className="vmp-ig-avatar"
                                style={{ background: palette.primary }}
                              >
                                {post.author[0]}
                              </span>
                            </span>
                            <div className="vmp-ig-author">
                              <strong>{post.author}</strong>
                              <small style={{ color: palette.textMuted }}>
                                {post.location} • {post.category}
                              </small>
                            </div>
                          </div>
                          <div
                            className="vmp-ig-media"
                            style={{
                              background: `linear-gradient(135deg, ${post.gradient[0]}, ${post.gradient[1]})`,
                              color: "#fff",
                            }}
                          >
                            <span className="vmp-ig-media-pill">4:5 Edge-to-Edge Media</span>
                          </div>
                          <div className="vmp-ig-actions" style={{ color: palette.textPrimary }}>
                            <div>
                              <button
                                type="button"
                                className="vmp-icon-ghost"
                                aria-label="Like post"
                                onClick={() => toggleLike(post.id)}
                              >
                                <Heart
                                  size={17}
                                  color={liked ? palette.accentRose : palette.textPrimary}
                                  fill={liked ? palette.accentRose : "none"}
                                />
                              </button>
                              <MessageCircle size={17} />
                              <Send size={16} />
                            </div>
                            <button
                              type="button"
                              className="vmp-icon-ghost"
                              aria-label="Save post"
                              onClick={() => toggleSave(post.id)}
                            >
                              <Bookmark
                                size={17}
                                color={saved ? palette.primary : palette.textPrimary}
                                fill={saved ? palette.primary : "none"}
                              />
                            </button>
                          </div>
                          <div className="vmp-ig-caption">
                            <strong>{post.likes + (liked ? 1 : 0)} likes</strong>
                            <p>
                              <strong>{post.author}</strong>{" "}
                              {idx === 0 ? activeConfig.moduleBanners.communityNotice : post.caption}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

              {/* Screen 6: Safety & Wellness */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "safety" && (
                  <div className="vmp-safety">
                    <div className="vmp-appbar">
                      <div className="vmp-appbar__left">
                        {activeConfig.branding.shieldLogoUrl ? (
                          <VisualAssetImage
                            src={activeConfig.branding.shieldLogoUrl}
                            alt="Shield"
                            className="vmp-logo-sm"
                          />
                        ) : (
                          <ShieldAlert size={18} color={palette.sosRed} />
                        )}
                        <strong>{activeConfig.moduleBanners.safetyTitle}</strong>
                      </div>
                    </div>
                    <div
                      className="vmp-sos-hero"
                      style={{ background: palette.sosRedSoft, borderColor: palette.sosRed }}
                    >
                      <div className="vmp-sos-orb" style={{ background: palette.sosRed }}>
                        SOS
                      </div>
                      <strong style={{ color: palette.sosRed }}>Hold 3s for Emergency Alert</strong>
                      <small style={{ color: palette.textSecondary }}>
                        {activeConfig.moduleBanners.safetySubtitle}
                      </small>
                    </div>

                    {activeConfig.moduleBanners.wellnessHeroUrl && (
                      <div
                        className="vmp-hero-card"
                        style={{
                          background: palette.surface,
                          borderColor: palette.border,
                          marginTop: "10px",
                        }}
                      >
                        <VisualAssetImage
                          src={activeConfig.moduleBanners.wellnessHeroUrl}
                          alt="Wellness Hero Banner"
                          className="vmp-card-banner-img"
                        />
                        <small style={{ color: palette.accentRose }}>WELLNESS HUB</small>
                        <h4 style={{ color: palette.primary }}>Calm Breathing &amp; Cycle Care</h4>
                      </div>
                    )}
                  </div>
                )}

              {/* Screen 7: Profile with Cover Banner & Instagram Grid/Feed Toggle (Slide 2 Spec) */}
              {simState === "normal" &&
                !openPolicyType &&
                openPostIndex === null &&
                activeScreen === "profile" && (
                  <div className="vmp-profile">
                    <div className="vmp-appbar">
                      <div className="vmp-appbar__left">
                        <VisualAssetImage
                          src={activeConfig.branding.logoUrl}
                          fallbackSrc={RR_LOGO_FALLBACK}
                          alt="RR Logo"
                          className="vmp-logo-sm"
                        />
                        <strong>Profile</strong>
                      </div>
                      <span
                        className="vmp-mini-pill"
                        style={{ background: palette.surfaceTint, color: palette.primary }}
                      >
                        {activeConfig.pageContent.profile.instagramScrollEnabled
                          ? "IG Feed Ready"
                          : "Classic"}
                      </span>
                    </div>

                    <div
                      className="vmp-profile-card"
                      style={{ background: palette.surface, borderColor: palette.border }}
                    >
                      <div
                        className="vmp-profile-cover"
                        style={{
                          background: `linear-gradient(135deg, ${palette.primary}, ${palette.accentRose})`,
                        }}
                      >
                        {activeConfig.pageContent.profile.bannerImageUrl && (
                          <VisualAssetImage
                            src={activeConfig.pageContent.profile.bannerImageUrl}
                            alt="Profile Cover Banner"
                            className="vmp-profile-cover-img"
                          />
                        )}
                      </div>
                      <div className="vmp-profile-card__body">
                        <div className="vmp-profile-row">
                          <span
                            className="vmp-profile-avatar"
                            style={{ background: palette.primary }}
                          >
                            A
                          </span>
                          <div>
                            <strong>Asha Rao</strong>
                            <small style={{ display: "block", color: palette.textMuted }}>
                              Verified Member • {activeConfig.branding.appName}
                            </small>
                          </div>
                        </div>
                        {activeConfig.pageContent.profile.tagline && (
                          <p
                            className="vmp-profile-tagline"
                            style={{ color: palette.textSecondary }}
                          >
                            {activeConfig.pageContent.profile.tagline}
                          </p>
                        )}
                      </div>
                    </div>

                    {activeConfig.pageContent.profile.instagramScrollEnabled && (
                      <div
                        className="vmp-profile-tabs"
                        style={{ borderColor: palette.border }}
                      >
                        <button
                          type="button"
                          className="vmp-profile-tab"
                          style={{
                            color: profileLayout === "grid" ? palette.primary : palette.textMuted,
                            borderBottomColor:
                              profileLayout === "grid" ? palette.primary : "transparent",
                          }}
                          onClick={() => setProfileLayout("grid")}
                        >
                          <Grid3X3 size={14} /> Grid
                        </button>
                        <button
                          type="button"
                          className="vmp-profile-tab"
                          style={{
                            color: profileLayout === "feed" ? palette.primary : palette.textMuted,
                            borderBottomColor:
                              profileLayout === "feed" ? palette.primary : "transparent",
                          }}
                          onClick={() => setProfileLayout("feed")}
                        >
                          <LayoutList size={14} /> Feed
                        </button>
                      </div>
                    )}

                    {profileLayout === "grid" ||
                    !activeConfig.pageContent.profile.instagramScrollEnabled ? (
                      <div className="vmp-ig-grid">
                        {SAMPLE_FEED_POSTS.map((post, idx) => (
                          <button
                            key={post.id}
                            type="button"
                            className="vmp-ig-tile"
                            style={{
                              background: `linear-gradient(135deg, ${post.gradient[0]}, ${post.gradient[1]})`,
                            }}
                            onClick={() => {
                              if (activeConfig.pageContent.profile.instagramScrollEnabled) {
                                setOpenPostIndex(idx);
                              }
                            }}
                          >
                            <span className="vmp-ig-tile__tag">{post.tag}</span>
                            <span className="vmp-ig-tile__likes">♥ {post.likes}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="vmp-ig-viewer-list">
                        {SAMPLE_FEED_POSTS.slice(0, 3).map((post) => (
                          <article
                            key={post.id}
                            className="vmp-ig-post"
                            style={{ background: palette.surface, borderColor: palette.border }}
                          >
                            <div
                              className="vmp-ig-media"
                              style={{
                                height: "130px",
                                background: `linear-gradient(135deg, ${post.gradient[0]}, ${post.gradient[1]})`,
                                color: "#fff",
                              }}
                            >
                              <span className="vmp-ig-media-pill">{post.tag}</span>
                            </div>
                            <div className="vmp-ig-caption" style={{ paddingTop: "8px" }}>
                              <strong>{post.likes} likes</strong>
                              <p>{post.caption}</p>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                )}
            </div>

            {/* Floating Liquid Glass Bottom Dock */}
            {showBottomNav && (
              <div
                className="vmp-bottom-nav"
                style={{
                  background: palette.surface,
                  borderColor: palette.border,
                }}
              >
                <button
                  type="button"
                  className="vmp-nav-btn"
                  style={{ color: activeScreen === "home" ? palette.primary : palette.textMuted }}
                  onClick={() => handleSwitchScreen("home")}
                >
                  <Home size={16} />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  className="vmp-nav-btn"
                  style={{
                    color: activeScreen === "explore" ? palette.primary : palette.textMuted,
                  }}
                  onClick={() => handleSwitchScreen("explore")}
                >
                  <Search size={16} />
                  <span>Explore</span>
                </button>
                <span className="vmp-nav-plus" style={{ background: palette.primary }}>
                  <Plus size={16} color="#fff" />
                </span>
                <button
                  type="button"
                  className="vmp-nav-btn"
                  style={{
                    color: activeScreen === "community" ? palette.primary : palette.textMuted,
                  }}
                  onClick={() => handleSwitchScreen("community")}
                >
                  <MessageCircle size={16} />
                  <span>Feed</span>
                </button>
                <button
                  type="button"
                  className="vmp-nav-btn"
                  style={{
                    color: activeScreen === "profile" ? palette.primary : palette.textMuted,
                  }}
                  onClick={() => handleSwitchScreen("profile")}
                >
                  <User size={16} />
                  <span>Profile</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="vmp-disclaimer">
        Interactive visual preview ({dimensions.width}×{dimensions.height} viewport). Reflects live
        RR branding, banners, ad spaces, policies, and Instagram feeds; hardware GPS/SOS require
        physical-device QA.
      </p>
    </aside>
  );
});
