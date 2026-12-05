import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Compass,
  FileText,
  Home,
  LogIn,
  Moon,
  RefreshCw,
  Settings,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  PolicyDocumentsWorkspaceResponse,
  SakhiVisualConfig,
} from "../../types/visualConfig";

export type PreviewScreenId =
  | "login"
  | "register"
  | "onboarding"
  | "home"
  | "explore"
  | "community"
  | "notifications"
  | "safety"
  | "profile"
  | "settings"
  | "terms"
  | "privacy";

type DevicePresetKey = "compact" | "standard" | "large";

interface VirtualMobilePreviewProps {
  draft: SakhiVisualConfig;
  published: SakhiVisualConfig;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
  policyDocuments?: PolicyDocumentsWorkspaceResponse | null;
}

const DEVICE_PRESETS: Record<
  DevicePresetKey,
  { label: string; logicalWidth: number; logicalHeight: number; scale: number }
> = {
  compact: {
    label: "Compact (360)",
    logicalWidth: 360,
    logicalHeight: 760,
    scale: 0.88,
  },
  standard: {
    label: "Standard (390)",
    logicalWidth: 390,
    logicalHeight: 820,
    scale: 0.88,
  },
  large: {
    label: "Large (412)",
    logicalWidth: 412,
    logicalHeight: 868,
    scale: 0.88,
  },
};

const SCREEN_TABS: Array<{
  id: PreviewScreenId;
  label: string;
  icon: typeof Home;
}> = [
  { id: "login", label: "Login", icon: LogIn },
  { id: "register", label: "Register", icon: UserPlus },
  { id: "home", label: "Home", icon: Home },
  { id: "explore", label: "Explore", icon: Compass },
  { id: "community", label: "Community", icon: Users },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "profile", label: "Profile", icon: User },
  { id: "safety", label: "SOS", icon: ShieldAlert },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "onboarding", label: "Intro", icon: Sparkles },
  { id: "terms", label: "Terms", icon: FileText },
];

function escapeJsonForInlineScript(json: string): string {
  return json
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/<\/script/gi, "<\\/script");
}

function buildPolicyEnvelope(
  docs: PolicyDocumentsWorkspaceResponse | null | undefined,
  sourceMode: "draft" | "published",
) {
  if (!docs) return null;
  const pickDoc = (type: "TERMS" | "PRIVACY") => {
    const entry = docs.documents?.[type];
    if (!entry) return null;
    if (sourceMode === "draft" && entry.draft) {
      return {
        documentType: type,
        version: entry.draft.versionLabel || entry.published?.version || "v1.0-draft",
        title: entry.draft.title,
        summary: entry.draft.summary,
        bodyMarkdown: entry.draft.bodyMarkdown,
        contentHash: entry.published?.contentHash ?? "draft-preview",
        effectiveAt: entry.draft.updatedAt || new Date().toISOString(),
        publishedBy: entry.draft.updatedBy || "RR Visual Studio Draft",
      };
    }
    return entry.published ?? null;
  };
  return {
    terms: pickDoc("TERMS"),
    privacy: pickDoc("PRIVACY"),
  };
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
  const [themeOverride, setThemeOverride] = useState<"auto" | "light" | "dark">(
    "auto",
  );
  const [engineReady, setEngineReady] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const activeConfig = sourceMode === "draft" ? draft : published;
  const resolvedThemeMode: "light" | "dark" =
    themeOverride !== "auto"
      ? themeOverride
      : activeConfig.theme.defaultMode === "dark"
        ? "dark"
        : "light";

  const syncPayload = useMemo(
    () => ({
      type: "RR_VISUAL_PREVIEW_SYNC" as const,
      screen: activeScreen,
      themeMode: resolvedThemeMode,
      visualEnvelope: {
        schemaVersion: activeConfig.schemaVersion ?? 2,
        publishedVersion,
        config: activeConfig,
      },
      policyEnvelope: buildPolicyEnvelope(policyDocuments, sourceMode),
    }),
    [activeConfig, activeScreen, policyDocuments, publishedVersion, resolvedThemeMode, sourceMode],
  );

  const latestPayloadRef = useRef(syncPayload);
  latestPayloadRef.current = syncPayload;

  const postSyncToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify(latestPayloadRef.current), "*");
    } catch {
      // Ignore cross-frame transient errors while engine boots
    }
  }, []);

  useEffect(() => {
    postSyncToIframe();
  }, [syncPayload, postSyncToIframe]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      let data: unknown = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (
        data &&
        typeof data === "object" &&
        (data as { type?: string }).type === "RR_VISUAL_PREVIEW_READY"
      ) {
        setEngineReady(true);
        postSyncToIframe();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [postSyncToIframe]);

  // Only regenerate srcdoc when explicitly reloading the engine (`reloadNonce`).
  // All config, screen, and theme updates stream live at 60fps via postMessage!
  const iframeSrcDoc = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const previewBase = `${origin}/mobile-preview/`;
    const escapedInitial = escapeJsonForInlineScript(
      JSON.stringify(latestPayloadRef.current),
    );
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <base href="${previewBase}">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>RR Live App Mirror</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${resolvedThemeMode === "dark" ? "#120B16" : "#FAF3FC"};
      font-family: system-ui, -apple-system, sans-serif;
    }
  </style>
  <script>
    window.__RR_VISUAL_PREVIEW_MODE__ = true;
    window.__RR_INITIAL_PREVIEW_JSON__ = '${escapedInitial}';
  </script>
  <script src="${previewBase}flutter.js?v=${reloadNonce}"></script>
</head>
<body>
  <script>
    window._flutter = window._flutter || {};
    _flutter.buildConfig = {
      engineRevision: "deb287481e3ce9468f3434937ced4240a70539ca",
      builds: [{ compileTarget: "dart2js", renderer: "canvaskit", mainJsPath: "main.dart.js" }]
    };
    _flutter.loader.load({
      config: {
        canvasKitBaseUrl: "${previewBase}canvaskit",
        entrypointBaseUrl: "${previewBase}"
      }
    });
  </script>
</body>
</html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadNonce]);

  const preset = DEVICE_PRESETS[devicePreset];
  const scaledWidth = Math.round(preset.logicalWidth * preset.scale);
  const scaledHeight = Math.round(preset.logicalHeight * preset.scale);

  return (
    <aside
      className="panel visual-studio-preview-pane"
      aria-label="Live-Mirrored RR Flutter Application Preview"
    >
      <div className="vmp-toolbar">
        <div className="vmp-toolbar__row">
          <strong className="vmp-title">
            <Smartphone size={16} /> Live RR App Mirror
          </strong>

          <div className="vmp-toolbar-actions">
            <span
              className="status-pill status-pill--green"
              title="Runs the real compiled Flutter Web build of the RR mobile app"
            >
              <span className="status-pill__dot" />
              {engineReady ? "LIVE FLUTTER ENGINE" : "BOOTING FLUTTER…"}
            </span>

            <div
              className="vmp-segmented"
              role="group"
              aria-label="Preview configuration source"
            >
              <button
                type="button"
                className={
                  "vmp-seg-btn" +
                  (sourceMode === "draft" ? " vmp-seg-btn--active" : "")
                }
                onClick={() => setSourceMode("draft")}
              >
                Draft{hasUnpublishedChanges ? " •" : ""}
              </button>
              <button
                type="button"
                className={
                  "vmp-seg-btn" +
                  (sourceMode === "published" ? " vmp-seg-btn--active" : "")
                }
                onClick={() => setSourceMode("published")}
              >
                Live v{publishedVersion}
              </button>
            </div>
          </div>
        </div>

        <div className="vmp-toolbar__row">
          <div
            className="vmp-segmented"
            role="group"
            aria-label="Device viewport size"
          >
            {(Object.keys(DEVICE_PRESETS) as DevicePresetKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={
                  "vmp-seg-btn" +
                  (devicePreset === key ? " vmp-seg-btn--active" : "")
                }
                onClick={() => setDevicePreset(key)}
              >
                {DEVICE_PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="vmp-toolbar-actions">
            <div
              className="vmp-segmented"
              role="group"
              aria-label="Preview theme mode"
            >
              <button
                type="button"
                className={
                  "vmp-seg-btn" +
                  (resolvedThemeMode === "light" ? " vmp-seg-btn--active" : "")
                }
                onClick={() => setThemeOverride("light")}
                title="Preview real Flutter Light Theme"
              >
                <Sun size={12} style={{ verticalAlign: "-1px" }} /> Light
              </button>
              <button
                type="button"
                className={
                  "vmp-seg-btn" +
                  (resolvedThemeMode === "dark" ? " vmp-seg-btn--active" : "")
                }
                onClick={() => setThemeOverride("dark")}
                title="Preview real Flutter Dark Theme"
              >
                <Moon size={12} style={{ verticalAlign: "-1px" }} /> Dark
              </button>
            </div>

            <button
              type="button"
              className="icon-button"
              style={{ width: 30, height: 30 }}
              title="Reload live Flutter Web engine"
              onClick={() => {
                setEngineReady(false);
                setReloadNonce((n) => n + 1);
              }}
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        <div
          className="vmp-screen-pills"
          role="tablist"
          aria-label="Jump to real app screen"
        >
          {SCREEN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={"vmp-pill" + (active ? " vmp-pill--active" : "")}
                onClick={() => setActiveScreen(tab.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Icon size={12} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="vmp-stage"
        style={{
          background:
            resolvedThemeMode === "dark"
              ? "radial-gradient(circle at top, #281934, #160e1d)"
              : "radial-gradient(circle at top, #f7eef9, #efe8f2)",
        }}
      >
        <div
          className="vmp-device-frame"
          style={{
            width: `${scaledWidth + 20}px`,
            height: `${scaledHeight + 20}px`,
          }}
        >
          <div
            className="vmp-screen"
            style={{
              width: `${scaledWidth}px`,
              height: `${scaledHeight}px`,
              background:
                resolvedThemeMode === "dark" ? "#120B16" : "#FAF3FC",
              position: "relative",
            }}
          >
            {!engineReady && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 2,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                  padding: 24,
                  textAlign: "center",
                  pointerEvents: "none",
                  background:
                    resolvedThemeMode === "dark"
                      ? "rgba(18, 11, 22, 0.88)"
                      : "rgba(250, 243, 252, 0.88)",
                  color: resolvedThemeMode === "dark" ? "#FCEFF9" : "#341B3C",
                }}
              >
                <img
                  src={
                    resolvedThemeMode === "dark"
                      ? "/branding/rr_logo_dark.png"
                      : "/branding/rr_logo.png"
                  }
                  alt="RR"
                  style={{ width: 54, height: 54, borderRadius: 14 }}
                />
                <strong style={{ fontSize: 13.5 }}>
                  Starting Real RR Flutter Engine…
                </strong>
                <span style={{ fontSize: 11.5, opacity: 0.76 }}>
                  Mounting live screens &amp; Visual Studio bridge
                </span>
              </div>
            )}

            <iframe
              ref={iframeRef}
              key={reloadNonce}
              title="Live RR Flutter Application Preview"
              srcDoc={iframeSrcDoc}
              onLoad={postSyncToIframe}
              style={{
                width: `${preset.logicalWidth}px`,
                height: `${preset.logicalHeight}px`,
                border: "none",
                display: "block",
                transform: `scale(${preset.scale})`,
                transformOrigin: "top left",
                background: "transparent",
              }}
            />
          </div>
        </div>
      </div>

      <p className="vmp-disclaimer">
        Live mirror runs the compiled RR Flutter Web application. Edits to branding, banners, colors, copy, Light/Dark theme, and legal policies sync instantaneously via <code>postMessage</code>.
      </p>
    </aside>
  );
});
