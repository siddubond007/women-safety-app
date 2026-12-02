import { memo, useMemo, useState } from "react";
import {
  Bell,
  Bookmark,
  Heart,
  Home,
  MessageCircle,
  Moon,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  User,
  Wifi,
} from "lucide-react";
import { SAKHI_DESIGN_TOKENS } from "../../theme/designTokens";
import type { SakhiVisualConfig } from "../../types/visualConfig";
import { VisualAssetImage } from "../ui/VisualAssetImage";

export type PreviewScreenId =
  | "onboarding"
  | "login"
  | "home"
  | "community"
  | "safety"
  | "profile";

type DevicePresetKey = "compact" | "standard" | "large";

const DEVICE_PRESETS: Record<
  DevicePresetKey,
  { label: string; width: number; height: number }
> = {
  compact: { label: "Compact (320)", width: 300, height: 590 },
  standard: { label: "Standard (375)", width: 340, height: 670 },
  large: { label: "Large (412)", width: 372, height: 720 },
};

interface VirtualMobilePreviewProps {
  draft: SakhiVisualConfig;
  published: SakhiVisualConfig;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
}

export const VirtualMobilePreview = memo(function VirtualMobilePreview({
  draft,
  published,
  publishedVersion,
  hasUnpublishedChanges,
}: VirtualMobilePreviewProps) {
  const [sourceMode, setSourceMode] = useState<"draft" | "published">("draft");
  const [devicePreset, setDevicePreset] = useState<DevicePresetKey>("standard");
  const [activeScreen, setActiveScreen] = useState<PreviewScreenId>("home");
  const [onboardingIndex, setOnboardingIndex] = useState(0);
  const [previewDark, setPreviewDark] = useState(false);

  const activeConfig = sourceMode === "draft" ? draft : published;
  const effectiveDark =
    activeConfig.theme.defaultMode === "dark"
      ? true
      : activeConfig.theme.defaultMode === "light"
        ? false
        : previewDark;

  const palette = useMemo(() => {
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

  const showBottomNav =
    activeScreen === "home" ||
    activeScreen === "community" ||
    activeScreen === "profile";

  return (
    <aside className="panel visual-studio-preview-pane" aria-label="Interactive virtual mobile device preview">
      <div className="vmp-toolbar">
        <div className="vmp-toolbar__row">
          <strong className="vmp-title">
            <Smartphone size={16} /> Virtual Mobile Preview
          </strong>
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
              className={sourceMode === "published" ? "vmp-seg-btn vmp-seg-btn--active" : "vmp-seg-btn"}
              onClick={() => setSourceMode("published")}
            >
              Live v{publishedVersion}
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
          {activeConfig.theme.defaultMode === "system" && (
            <button
              type="button"
              className="icon-button"
              title={effectiveDark ? "Switch preview to Light mode" : "Switch preview to Dark mode"}
              onClick={() => setPreviewDark((v) => !v)}
            >
              {effectiveDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          )}
        </div>

        <div className="vmp-screen-pills" role="tablist" aria-label="Preview screens">
          {(
            [
              ["onboarding", "Onboarding"],
              ["login", "Login"],
              ["home", "Home"],
              ["community", "Community"],
              ["safety", "Safety"],
              ["profile", "Profile"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeScreen === id}
              className={activeScreen === id ? "vmp-pill vmp-pill--active" : "vmp-pill"}
              onClick={() => setActiveScreen(id)}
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
            {/* Realistic Status Bar */}
            <div className="vmp-statusbar" style={{ color: palette.textPrimary }}>
              <span>9:41</span>
              <div className="vmp-dynamic-island" aria-hidden="true" />
              <span className="vmp-statusbar__icons">
                <Wifi size={12} />
                <span>5G</span>
              </span>
            </div>

            {/* Scrollable Screen Viewport */}
            <div className="vmp-viewport">
              {activeScreen === "onboarding" && currentSlide && (
                <div className="vmp-onboarding">
                  <div className="vmp-onboarding__brand">
                    {activeConfig.branding.logoUrl ? (
                      <VisualAssetImage
                        src={activeConfig.branding.logoUrl}
                        alt="Logo"
                        className="vmp-logo-img"
                      />
                    ) : (
                      <span className="vmp-logo-badge" style={{ background: palette.primary }}>
                        <Sparkles size={16} color="#fff" />
                      </span>
                    )}
                    <strong style={{ color: palette.primary }}>{activeConfig.branding.appName}</strong>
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
                        : setActiveScreen("login")
                    }
                  >
                    {safeSlideIndex < visibleSlides.length - 1 ? "Next" : "Get Started"}
                  </button>
                </div>
              )}

              {activeScreen === "login" && (
                <div className="vmp-login">
                  <div className="vmp-onboarding__brand">
                    {activeConfig.branding.logoUrl ? (
                      <VisualAssetImage
                        src={activeConfig.branding.logoUrl}
                        alt="Logo"
                        className="vmp-logo-img"
                      />
                    ) : (
                      <span className="vmp-logo-badge" style={{ background: palette.primary }}>
                        <Sparkles size={16} color="#fff" />
                      </span>
                    )}
                    <strong style={{ color: palette.primary }}>{activeConfig.branding.appName}</strong>
                  </div>
                  <h3>Sign in to {activeConfig.branding.appName}</h3>
                  <p style={{ color: palette.textSecondary }}>{activeConfig.branding.tagline}</p>
                  <div
                    className="vmp-mock-input"
                    style={{ background: palette.surface, borderColor: palette.border }}
                  >
                    <span>+91</span>
                    <span style={{ color: palette.textMuted }}>99999 92222</span>
                  </div>
                  <button
                    type="button"
                    className="vmp-cta"
                    style={{ background: palette.primary }}
                    onClick={() => setActiveScreen("home")}
                  >
                    Continue with OTP
                  </button>
                </div>
              )}

              {activeScreen === "home" && (
                <div className="vmp-home">
                  <div className="vmp-appbar">
                    <div className="vmp-appbar__left">
                      {activeConfig.branding.logoUrl ? (
                        <VisualAssetImage
                          src={activeConfig.branding.logoUrl}
                          alt="Logo"
                          className="vmp-logo-sm"
                        />
                      ) : (
                        <Sparkles size={18} color={palette.primary} />
                      )}
                      <strong>{activeConfig.branding.appName}</strong>
                    </div>
                    <Bell size={18} color={palette.primary} />
                  </div>

                  {activeConfig.dashboard.announcementEnabled && (
                    <div
                      className="vmp-announcement"
                      style={{
                        background: palette.surface,
                        borderColor: palette.accentRose,
                        color: palette.primary,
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
                        style={{
                          width: "100%",
                          height: "84px",
                          objectFit: "cover",
                          borderRadius: "10px",
                          marginBottom: "8px",
                        }}
                      />
                    )}
                    <small style={{ color: palette.accentRose }}>DAILY GREETING</small>
                    <h4 style={{ color: palette.primary }}>
                      {activeConfig.dashboard.greetingHeadline}
                    </h4>
                    <p style={{ color: palette.textSecondary }}>
                      {activeConfig.dashboard.greetingSubtitle}
                    </p>
                  </div>

                  <div className="vmp-quick-grid">
                    {[
                      { label: "Explore", screen: "community" as PreviewScreenId },
                      { label: "Community", screen: "community" as PreviewScreenId },
                      { label: "Wellness", screen: "home" as PreviewScreenId },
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
                        onClick={() => setActiveScreen(item.screen)}
                      >
                        <strong>{item.label}</strong>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeScreen === "community" && (
                <div className="vmp-community">
                  <div className="vmp-appbar">
                    <strong>Social Wall • Community</strong>
                    <Search size={17} color={palette.primary} />
                  </div>
                  {/* Instagram-style Post Card Preview */}
                  <div
                    className="vmp-ig-post"
                    style={{ background: palette.surface, borderColor: palette.border }}
                  >
                    <div className="vmp-ig-post__head">
                      <span className="vmp-ig-ring" style={{ borderColor: palette.accentRose }}>
                        <span className="vmp-ig-avatar" style={{ background: palette.primary }}>
                          A
                        </span>
                      </span>
                      <div className="vmp-ig-author">
                        <strong>Ananya Sharma</strong>
                        <small style={{ color: palette.textMuted }}>Bengaluru • Safety Awareness</small>
                      </div>
                    </div>
                    <div
                      className="vmp-ig-media"
                      style={{
                        background: `linear-gradient(135deg, ${palette.primary}22, ${palette.accentRose}33)`,
                      }}
                    >
                      <span style={{ color: palette.primary }}>4:5 Social Media Post</span>
                    </div>
                    <div className="vmp-ig-actions" style={{ color: palette.textPrimary }}>
                      <div>
                        <Heart size={18} color={palette.accentRose} fill={palette.accentRose} />
                        <MessageCircle size={18} />
                        <Send size={17} />
                      </div>
                      <Bookmark size={18} />
                    </div>
                    <div className="vmp-ig-caption">
                      <strong>42 likes</strong>
                      <p>
                        <strong>Ananya Sharma</strong> {activeConfig.moduleBanners.communityNotice}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeScreen === "safety" && (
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
                </div>
              )}

              {activeScreen === "profile" && (
                <div className="vmp-profile">
                  <div className="vmp-appbar">
                    <strong>Profile</strong>
                  </div>
                  <div
                    className="vmp-hero-card"
                    style={{ background: palette.surface, borderColor: palette.border }}
                  >
                    <div className="vmp-profile-row">
                      <span className="vmp-profile-avatar" style={{ background: palette.primary }}>
                        S
                      </span>
                      <div>
                        <strong>Siddhu</strong>
                        <small style={{ display: "block", color: palette.textMuted }}>
                          Verified Member • {activeConfig.branding.appName}
                        </small>
                      </div>
                    </div>
                  </div>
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
                  onClick={() => setActiveScreen("home")}
                >
                  <Home size={16} />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  className="vmp-nav-btn"
                  style={{ color: palette.textMuted }}
                  onClick={() => setActiveScreen("community")}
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
                  onClick={() => setActiveScreen("community")}
                >
                  <MessageCircle size={16} />
                  <span>Feed</span>
                </button>
                <button
                  type="button"
                  className="vmp-nav-btn"
                  style={{ color: activeScreen === "profile" ? palette.primary : palette.textMuted }}
                  onClick={() => setActiveScreen("profile")}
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
        Browser-based visual preview ({dimensions.width}×{dimensions.height} viewport). Native GPS, camera, and hardware SOS require real-device testing.
      </p>
    </aside>
  );
});
