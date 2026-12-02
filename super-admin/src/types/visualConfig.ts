export type VisualThemeMode = "system" | "light" | "dark";
export type ImagePositionMode = "cover" | "contain";
export type BannerTone = "plum" | "rose" | "mint" | "amber";

export interface VisualOnboardingSlide {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  visible: boolean;
}

export interface VisualAssetEntry {
  id: string;
  slot: string;
  label: string;
  mimeType: string;
  byteSize: number;
  widthPx: number;
  heightPx: number;
  aspectRatio: string;
  positionMode: ImagePositionMode;
  url: string;
  updatedAt: string;
  updatedBy: string;
}

export interface VisualUploadedAssetRecord {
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
  adminPreviewUrl: string;
  publishedUrl: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface SakhiVisualConfig {
  schemaVersion: number;
  branding: {
    appName: string;
    tagline: string;
    logoUrl: string;
    shieldLogoUrl: string;
  };
  theme: {
    defaultMode: VisualThemeMode;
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
    announcementTone: BannerTone;
  };
  onboardingSlides: VisualOnboardingSlide[];
  moduleBanners: {
    safetyTitle: string;
    safetySubtitle: string;
    wellnessHeroUrl: string;
    communityNotice: string;
  };
  assets: VisualAssetEntry[];
}

export interface VisualConfigVersionRecord {
  version: number;
  publishedAt: string;
  publishedBy: string;
  changeSummary: string;
  config: SakhiVisualConfig;
}

export interface VisualStudioWorkspaceState {
  draft: SakhiVisualConfig;
  published: SakhiVisualConfig;
  publishedVersion: number;
  draftRevision: number;
  history: VisualConfigVersionRecord[];
  backendSynced: boolean;
  lastSavedAt: string | null;
}

export const DEFAULT_SAKHI_VISUAL_CONFIG: SakhiVisualConfig = {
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
