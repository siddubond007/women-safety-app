export type VisualThemeMode = "system" | "light" | "dark";
export type ImagePositionMode = "cover" | "contain";
export type BannerTone = "plum" | "rose" | "mint" | "amber";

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
  pageContent: VisualPageContentConfig;
  adSpaces: VisualAdSpaceItem[];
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

export type ManagedPolicyDocumentType = "TERMS" | "PRIVACY";

export interface PolicyDocumentDraft {
  title: string;
  versionLabel: string;
  summary: string;
  bodyMarkdown: string;
  updatedAt: string;
  updatedBy: string;
}

export interface PolicyDocumentPublishedRecord {
  policyDocumentVersionId: string | null;
  documentType: ManagedPolicyDocumentType;
  version: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  contentHash: string;
  effectiveAt: string;
  publishedBy: string;
  changeNotes: string;
  status: "PUBLISHED" | "RETIRED";
}

export interface PolicyDocumentWorkspace {
  documentType: ManagedPolicyDocumentType;
  draft: PolicyDocumentDraft;
  published: PolicyDocumentPublishedRecord;
  draftRevision: number;
  history: PolicyDocumentPublishedRecord[];
}

export interface PolicyDocumentsWorkspaceResponse {
  documents: Record<ManagedPolicyDocumentType, PolicyDocumentWorkspace>;
}

export const DEFAULT_SAKHI_VISUAL_CONFIG: SakhiVisualConfig = {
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
