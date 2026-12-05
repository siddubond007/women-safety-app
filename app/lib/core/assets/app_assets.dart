import 'package:flutter/foundation.dart';

/// Reusable asset locations across Onboarding, Auth, Eligibility, Module 2, Module 3, Module 4, and Module 5 screens.
abstract final class AppAssets {
  // Stage 1 Onboarding & Auth illustrations
  static const String onboardingWelcome =
      'assets/images/onboarding/01_splash_woman_art.webp';
  static const String onboardingSafety =
      'assets/images/onboarding/02_onboarding_safety_art.webp';
  static const String onboardingCommunity =
      'assets/images/onboarding/03_onboarding_community_art.webp';

  static const String loginHeroWomanFloral =
      'assets/images/illustrations/login_hero_woman_floral.webp';
  static const String authBotanicalLogin =
      'assets/images/illustrations/botanical_login_tall.png';
  static const String authBotanicalProfile =
      'assets/images/illustrations/botanical_profile_bloom.png';
  static const String authBotanicalOtp =
      'assets/images/illustrations/botanical_otp_berry.png';
  static const String authBotanicalConsent =
      'assets/images/illustrations/botanical_consent_open.png';

  // Reusable Hand-Drawn Botanical Flower Elements (12 distinct species)
  static const String flowerPoppyBlush =
      'assets/images/illustrations/flowers/flower_poppy_blush.png';
  static const String flowerLavenderSprig =
      'assets/images/illustrations/flowers/flower_lavender_sprig.png';
  static const String flowerLilyBloom =
      'assets/images/illustrations/flowers/flower_lily_bloom.png';
  static const String flowerHibiscusRose =
      'assets/images/illustrations/flowers/flower_hibiscus_rose.png';
  static const String flowerPeonySoft =
      'assets/images/illustrations/flowers/flower_peony_soft.png';
  static const String flowerCherryBlossom =
      'assets/images/illustrations/flowers/flower_cherry_blossom.png';
  static const String flowerTulipDuo =
      'assets/images/illustrations/flowers/flower_tulip_duo.png';
  static const String flowerCosmosViolet =
      'assets/images/illustrations/flowers/flower_cosmos_violet.png';
  static const String flowerOrchidBranch =
      'assets/images/illustrations/flowers/flower_orchid_branch.png';
  static const String flowerRoseClassic =
      'assets/images/illustrations/flowers/flower_rose_classic.png';
  static const String flowerBabysBreath =
      'assets/images/illustrations/flowers/flower_babys_breath.png';
  static const String flowerEucalyptusSage =
      'assets/images/illustrations/flowers/flower_eucalyptus_sage.png';

  static const List<String> allReusableFlowers = [
    flowerPoppyBlush,
    flowerLavenderSprig,
    flowerLilyBloom,
    flowerHibiscusRose,
    flowerPeonySoft,
    flowerCherryBlossom,
    flowerTulipDuo,
    flowerCosmosViolet,
    flowerOrchidBranch,
    flowerRoseClassic,
    flowerBabysBreath,
    flowerEucalyptusSage,
  ];

  // Brand logos & Slide reference defaults
  static const String rrLogo = 'assets/brand/rr_logo.png';
  static const String rrLogoDark = 'assets/brand/rr_logo_dark.png';
  static const String rrLogoSvg = 'assets/brand/rr_logo.svg';
  static const String rrLogoDarkSvg = 'assets/brand/rr_logo_dark.svg';
  static const String authHeroBanner = 'assets/brand/auth_hero_banner.png';
  static const String homeHeroBanner = 'assets/images/home/home_hero_banner.png';
  static const String sakhiLogo = 'assets/brand/sakhi_logo.webp';
  static const String sakhiLogoSvg = 'assets/brand/sakhi_logo.svg';
  static const String sakhiShieldLogo = 'assets/brand/sakhi_shield_logo.webp';
  static const String sakhiShieldLogoSvg = 'assets/brand/sakhi_shield_logo.svg';

  // Screen 04: Home Dashboard
  static const String greetingHeroIllustration =
      'assets/images/home/greeting_hero_illustration.webp';
  static const String dailyRitualBreathingThumb =
      'assets/images/wellness/daily_ritual_breathing_thumb.webp';

  // Screen 14: Explore & Category Hubs
  static const String beachSunset = 'assets/images/explore/beach_sunset.webp';
  static const String educationCareerHubBanner =
      'assets/images/explore/education_career_hub_banner.webp';

  // Screen 10, 11, 13: Community & Module 3 Social Wall editorial illustrations
  static const String eveningWalkSunset =
      'assets/images/community/evening_walk_sunset.webp';
  static const String breathingExerciseIllustration =
      'assets/images/community/breathing_exercise_illustration.webp';
  static const String communityCircleGathering =
      'assets/images/community/community_circle_gathering.webp';
  static const String businessArtisanStudio =
      'assets/images/community/business_artisan_studio.webp';
  static const String safetyNightCommuteGuide =
      'assets/images/community/safety_night_commute_guide.webp';
  static const String wellnessMorningJournal =
      'assets/images/community/wellness_morning_journal.webp';
  static const String emptySafetyShieldIllustration =
      'assets/images/community/empty_safety_shield_illustration.webp';

  // Screen 06: Module 2 Profile Tabs Empty States
  static const String emptyPostsIllustration =
      'assets/images/profile/empty_posts_illustration.webp';
  static const String emptySavedIllustration =
      'assets/images/profile/empty_saved_illustration.webp';
  static const String emptyGroupsIllustration =
      'assets/images/profile/empty_groups_illustration.webp';

  // Screen 4: Wellness
  static const String wellnessHeroIllustration =
      'assets/images/wellness/wellness_hero_illustration.webp';
  static const String guidedMeditationThumb =
      'assets/images/wellness/guided_meditation_thumb.webp';

  // Screen 5 & Module 4: Safety & Emergency SOS Reusable Assets
  static const String safetyMapBg = 'assets/images/safety/safety_map_bg.webp';
  static const String module4PastelMapCanvas =
      'assets/module4/illustrations/bg_reusable_pastel_safety_map_canvas.jpg';
  static const String module4ShieldLotus =
      'assets/module4/illustrations/emblem_sakhi_safety_shield_lotus_transparent.png';
  static const String module4SosHeroButton =
      'assets/module4/illustrations/button_sos_pulsing_shield_pin_hero_transparent.png';
  static const String module4Emergency112Emblem =
      'assets/module4/illustrations/emblem_112_emergency_shield_phone_transparent.png';
  static const String module4TrustedContactAvatar =
      'assets/module4/illustrations/avatar_trusted_contact_female_transparent.png';
  static const String module4CommuteSafetyIllustration =
      'assets/module4/illustrations/illustration_commute_and_cab_safety.jpg';
  static const String module4DiscreetSosIllustration =
      'assets/module4/illustrations/illustration_using_discreet_sos_safely.jpg';

  // Module 4 @3x Transparent PNG Category & Row Badges
  static const String icM4EmergencyContacts =
      'assets/module4/icons_png/ic_01_emergency_contacts_circle.png';
  static const String icM4NearestPolice =
      'assets/module4/icons_png/ic_02_nearest_police_circle.png';
  static const String icM4SafetyTips =
      'assets/module4/icons_png/ic_03_safety_tips_circle.png';
  static const String icM4Helplines112 =
      'assets/module4/icons_png/ic_04_helplines_112_circle.png';
  static const String icM4LiveLocationRadar =
      'assets/module4/icons_png/ic_05_live_location_radar_badge.png';
  static const String icM4SosHistoryClock =
      'assets/module4/icons_png/ic_06_sos_history_clock_badge.png';
  static const String icM4SafetyChecklist =
      'assets/module4/icons_png/ic_07_safety_checklist_badge.png';
  static const String icM4HelplineHeadset =
      'assets/module4/icons_png/ic_08_emergency_helpline_headset_badge.png';
  static const String icM4WomenPolice1091 =
      'assets/module4/icons_png/ic_09_women_police_1091_badge.png';
  static const String icM4DomesticSupport181 =
      'assets/module4/icons_png/ic_10_domestic_support_181_badge.png';
  static const String icM4MedicalCyber108 =
      'assets/module4/icons_png/ic_11_medical_cyber_108_1930_badge.png';
  static const String icM4AdminSecurityLock =
      'assets/module4/icons_png/ic_12_admin_security_lock_badge.png';

  // Module 4 Reusable PNG Controls
  static const String btnM4SosPulsingCenter =
      'assets/module4/components_png/btn_sos_pulsing_hero_center.png';
  static const String toggleM4PlumOn =
      'assets/module4/components_png/toggle_switch_plum_on.png';
  static const String toggleM4PlumOff =
      'assets/module4/components_png/toggle_switch_plum_off.png';
  static const String module4WomenQuotesJson =
      'assets/module4/sakhi_women_quotes.json';

  // Module 5: Discreet & Anonymous Complaint System Bespoke Illustrations
  static const String module5HeroSafeVoice =
      'assets/module5/illustrations/01_hero_woman_lotus_safe_voice.jpg';
  static const String module5AnonymousShieldEnvelope =
      'assets/module5/illustrations/02_anonymous_lotus_shield_envelope.jpg';
  static const String module5EvidenceVaultScrubber =
      'assets/module5/illustrations/03_evidence_vault_exif_scrubber.jpg';
  static const String module5CompassionateReviewCounselors =
      'assets/module5/illustrations/04_compassionate_female_review_counselors.jpg';
  static const String module5QuickExitChamomileJournal =
      'assets/module5/illustrations/05_quick_exit_chamomile_wellness_journal.jpg';
  static const String module5ReferenceTokenCard =
      'assets/module5/illustrations/06_anonymous_reference_token_card.jpg';

  // Backwards-compatible names used by the repaired Module 5 screen files.
  static const String m5HeroSafeVoice = module5HeroSafeVoice;
  static const String m5AnonymousShield = module5AnonymousShieldEnvelope;
  static const String m5EvidenceVaultExif = module5EvidenceVaultScrubber;
  static const String m5CompassionateTeam =
      module5CompassionateReviewCounselors;
  static const String m5QuickExitChamomile = module5QuickExitChamomileJournal;
  static const String m5ReferenceTokenCard = module5ReferenceTokenCard;

  // 12 Diverse Original Fictional Women Default Avatars
  static const String avatarSiddhu = 'assets/images/profile/avatar_siddhu.webp';
  static const String avatarAnanya = 'assets/images/profile/avatar_ananya.webp';
  static const String avatarKavya = 'assets/images/profile/avatar_kavya.webp';
  static const String avatarMeera = 'assets/images/profile/avatar_meera.webp';
  static const String avatarIshita = 'assets/images/profile/avatar_ishita.webp';
  static const String avatarPriya = 'assets/images/profile/avatar_priya.webp';
  static const String avatarSneha = 'assets/images/profile/avatar_sneha.webp';
  static const String avatarRiya = 'assets/images/profile/avatar_riya.webp';
  static const String avatarDivya = 'assets/images/profile/avatar_divya.webp';
  static const String avatarZoya = 'assets/images/profile/avatar_zoya.webp';
  static const String avatarLakshmi =
      'assets/images/profile/avatar_lakshmi.webp';
  static const String avatarNisha = 'assets/images/profile/avatar_nisha.webp';

  static const List<String> allDefaultWomenAvatars = [
    avatarSiddhu,
    avatarAnanya,
    avatarMeera,
    avatarKavya,
    avatarIshita,
    avatarPriya,
    avatarSneha,
    avatarRiya,
    avatarDivya,
    avatarZoya,
    avatarLakshmi,
    avatarNisha,
  ];

  static const List<Map<String, String>> defaultAvatarPresets = [
    {'label': 'Siddhu', 'asset': avatarSiddhu},
    {'label': 'Ananya', 'asset': avatarAnanya},
    {'label': 'Meera', 'asset': avatarMeera},
    {'label': 'Kavya', 'asset': avatarKavya},
    {'label': 'Ishita', 'asset': avatarIshita},
    {'label': 'Priya', 'asset': avatarPriya},
    {'label': 'Sneha', 'asset': avatarSneha},
    {'label': 'Riya', 'asset': avatarRiya},
    {'label': 'Divya', 'asset': avatarDivya},
    {'label': 'Zoya', 'asset': avatarZoya},
    {'label': 'Lakshmi', 'asset': avatarLakshmi},
    {'label': 'Nisha', 'asset': avatarNisha},
  ];

  static String forKey(String? key) {
    final cleaned = (key ?? '').trim();
    if (cleaned.startsWith('assets/images/profile/') &&
        allDefaultWomenAvatars.contains(cleaned)) {
      return cleaned;
    }
    if (cleaned.isEmpty) {
      return avatarSiddhu;
    }
    var hash = 0;
    for (var i = 0; i < cleaned.length; i++) {
      hash = (hash * 31 + cleaned.codeUnitAt(i)) & 0x7fffffff;
    }
    return allDefaultWomenAvatars[hash % allDefaultWomenAvatars.length];
  }

  static String resolveRemoteMediaUrl(String rawUrl) {
    final trimmed = rawUrl.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    const baseUrl = String.fromEnvironment(
      'SAKHI_API_BASE_URL',
      // Release builds must resolve relative media paths against the hosted API.
      // Use localhost only for an explicitly local debug build.
      defaultValue: kReleaseMode
          ? 'https://sakhi-staging-api.onrender.com/api/v1'
          : 'http://127.0.0.1:3001/api/v1',
    );
    final parsed = Uri.parse(baseUrl);
    final origin =
        '${parsed.scheme}://${parsed.host}${parsed.hasPort ? ':${parsed.port}' : ''}';
    if (trimmed.startsWith('/api/')) {
      return '$origin$trimmed';
    }
    return '$baseUrl/${trimmed.replaceFirst(RegExp(r'^/+'), '')}';
  }

  // Botanical decorations
  static const String botanicalSprigLeft =
      'assets/images/profile/botanical_sprig_left.webp';
  static const String botanicalSprigRight =
      'assets/images/profile/botanical_sprig_right.webp';
  static const String profileHeaderBanner =
      'assets/images/profile/profile_header_banner.webp';
  static const String botanicalBranchSvg = 'assets/icons/botanical_branch.svg';
}
