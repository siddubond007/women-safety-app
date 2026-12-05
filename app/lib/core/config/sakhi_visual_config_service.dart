import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../branding/app_brand.dart';
import '../platform/sakhi_io_compat.dart';
import '../theme/app_colors.dart';

@immutable
class SakhiRuntimeOnboardingSlide {
  final String id;
  final String title;
  final String subtitle;
  final String imageUrl;
  final bool visible;

  const SakhiRuntimeOnboardingSlide({
    required this.id,
    required this.title,
    required this.subtitle,
    this.imageUrl = '',
    this.visible = true,
  });
}

@immutable
class SakhiRuntimeAdSpace {
  final String id;
  final String placement;
  final String title;
  final String subtitle;
  final String badgeText;
  final String imageUrl;
  final String ctaLabel;
  final String ctaUrl;
  final bool enabled;
  final int displayOrder;
  final DateTime? startsAt;
  final DateTime? endsAt;

  const SakhiRuntimeAdSpace({
    required this.id,
    required this.placement,
    required this.title,
    this.subtitle = '',
    this.badgeText = 'SPONSORED',
    this.imageUrl = '',
    this.ctaLabel = 'Learn more',
    this.ctaUrl = '',
    this.enabled = true,
    this.displayOrder = 0,
    this.startsAt,
    this.endsAt,
  });

  bool isActiveAt(DateTime now) {
    if (!enabled) return false;
    if (startsAt != null && now.isBefore(startsAt!)) return false;
    if (endsAt != null && now.isAfter(endsAt!)) return false;
    return true;
  }
}

@immutable
class SakhiRuntimeAuthPageConfig {
  final String createAccountHeading;
  final String createAccountSubtitle;
  final String signInHeading;
  final String heroBannerUrl;
  final String primaryCtaLabel;
  final bool showGoogleSignIn;

  const SakhiRuntimeAuthPageConfig({
    this.createAccountHeading = 'Create your account',
    this.createAccountSubtitle = 'A safe space for every woman',
    this.signInHeading = 'Welcome back',
    this.heroBannerUrl = '',
    this.primaryCtaLabel = 'Send OTP',
    this.showGoogleSignIn = true,
  });
}

@immutable
class SakhiRuntimeHomePageConfig {
  final String communityBadgeText;
  final String safetyConcernBadge;
  final String safetyConcernTitle;
  final String safetyConcernSubtitle;
  final String safetyConcernBannerUrl;
  final String safetyConcernPrimaryCta;
  final String safetyConcernSecondaryCta;
  final String verificationCardTitle;
  final String verificationCardSubtitle;
  final bool verificationCardVisible;
  final String forYouSectionTitle;

  const SakhiRuntimeHomePageConfig({
    this.communityBadgeText = 'YOUR RR COMMUNITY',
    this.safetyConcernBadge = '100% PRIVATE • SAFE VOICE',
    this.safetyConcernTitle = 'Report a Safety Concern',
    this.safetyConcernSubtitle =
        'Privately report harassment, stalking, cyberbullying, or workplace issues—anonymously or confidentially.',
    this.safetyConcernBannerUrl = '',
    this.safetyConcernPrimaryCta = 'Report Safely',
    this.safetyConcernSecondaryCta = 'Track My Report',
    this.verificationCardTitle = 'Female Eligibility Verification',
    this.verificationCardSubtitle =
        'Open Decentro DigiLocker verification or run the staging demo',
    this.verificationCardVisible = true,
    this.forYouSectionTitle = 'For You Today',
  });
}

@immutable
class SakhiRuntimeExplorePageConfig {
  final String headerTitle;
  final String bannerTitle;
  final String bannerSubtitle;
  final String bannerImageUrl;
  final bool instagramScrollEnabled;

  const SakhiRuntimeExplorePageConfig({
    this.headerTitle = 'Explore RR',
    this.bannerTitle = 'Discover Verified Circles & Guides',
    this.bannerSubtitle =
        'Curated safety guides, wellness hubs, and women-led stories.',
    this.bannerImageUrl = '',
    this.instagramScrollEnabled = true,
  });
}

@immutable
class SakhiRuntimeProfilePageConfig {
  final String bannerImageUrl;
  final String tagline;
  final bool instagramScrollEnabled;

  const SakhiRuntimeProfilePageConfig({
    this.bannerImageUrl = '',
    this.tagline = 'Verified Member',
    this.instagramScrollEnabled = true,
  });
}

/// Immutable runtime visual configuration fetched from `GET /api/v1/module2/visual-config`.
/// Never executes remote code; validates every color/URL/field and falls back safely offline.
@immutable
class SakhiRuntimeVisualConfig {
  final int schemaVersion;
  final int publishedVersion;
  final String appName;
  final String tagline;
  final String logoUrl;
  final String shieldLogoUrl;
  final ThemeMode defaultThemeMode;
  final Color primaryColor;
  final Color accentRoseColor;
  final Color backgroundColor;
  final Color surfaceColor;
  final String greetingHeadline;
  final String greetingSubtitle;
  final String heroBannerUrl;
  final bool announcementEnabled;
  final String announcementText;
  final String announcementTone;
  final List<SakhiRuntimeOnboardingSlide> onboardingSlides;
  final String safetyTitle;
  final String safetySubtitle;
  final String wellnessHeroUrl;
  final String communityNotice;
  final SakhiRuntimeAuthPageConfig authPage;
  final SakhiRuntimeHomePageConfig homePage;
  final SakhiRuntimeExplorePageConfig explorePage;
  final SakhiRuntimeProfilePageConfig profilePage;
  final List<SakhiRuntimeAdSpace> adSpaces;

  const SakhiRuntimeVisualConfig({
    this.schemaVersion = 2,
    this.publishedVersion = 1,
    this.appName = AppBrand.appName,
    this.tagline = 'A safe space for every woman',
    this.logoUrl = '',
    this.shieldLogoUrl = '',
    this.defaultThemeMode = ThemeMode.system,
    this.primaryColor = AppColors.primaryPurple,
    this.accentRoseColor = const Color(0xFFB94776),
    this.backgroundColor = AppColors.scaffoldBackground,
    this.surfaceColor = Colors.white,
    this.greetingHeadline = 'Good Morning, {name}!',
    this.greetingSubtitle =
        'A safer, stronger, and more connected community for you.',
    this.heroBannerUrl = '',
    this.announcementEnabled = false,
    this.announcementText = '',
    this.announcementTone = 'plum',
    this.onboardingSlides = const [],
    this.safetyTitle = 'Emergency & Personal Safety',
    this.safetySubtitle =
        '3-second SOS guard, trusted contacts & verified helplines',
    this.wellnessHeroUrl = '',
    this.communityNotice =
        'Be kind, supportive, and respectful in every RR circle.',
    this.authPage = const SakhiRuntimeAuthPageConfig(),
    this.homePage = const SakhiRuntimeHomePageConfig(),
    this.explorePage = const SakhiRuntimeExplorePageConfig(),
    this.profilePage = const SakhiRuntimeProfilePageConfig(),
    this.adSpaces = const [],
  });

  static const SakhiRuntimeVisualConfig defaults = SakhiRuntimeVisualConfig();

  List<SakhiRuntimeAdSpace> activeAdsForPlacement(
    String placement, {
    DateTime? now,
  }) {
    final clock = now ?? DateTime.now();
    final filtered = adSpaces
        .where((ad) => ad.placement == placement && ad.isActiveAt(clock))
        .toList(growable: false);
    filtered.sort((a, b) => a.displayOrder.compareTo(b.displayOrder));
    return filtered;
  }

  String resolveGreetingHeadline(String userName) {
    final raw = greetingHeadline.trim();
    if (raw.isEmpty ||
        raw == 'Good Morning, RR!' ||
        raw == 'Welcome back, RR') {
      return 'Good Morning, $userName!';
    }
    return raw.replaceAll('{name}', userName);
  }

  static Color _parseHexColor(Object? raw, Color fallback) {
    if (raw is! String) return fallback;
    final trimmed = raw.trim();
    if (!RegExp(r'^#[0-9A-Fa-f]{6}$').hasMatch(trimmed)) return fallback;
    final value = int.tryParse(trimmed.substring(1), radix: 16);
    if (value == null) return fallback;
    return Color(0xFF000000 | value);
  }

  static ThemeMode _parseThemeMode(Object? raw) {
    switch (raw) {
      case 'light':
        return ThemeMode.light;
      case 'dark':
        return ThemeMode.dark;
      case 'system':
      default:
        return ThemeMode.system;
    }
  }

  static final RegExp _legacyBrandWord = RegExp(
    r'(?<![A-Za-z0-9_/-])Sakhi(?![A-Za-z0-9_-])',
  );

  static String _safeText(Object? raw, String fallback) {
    if (raw is! String) return fallback;
    final trimmed = raw.trim().replaceAll(_legacyBrandWord, 'RR');
    return trimmed.isNotEmpty ? trimmed : fallback;
  }

  static String _safeAssetUrl(Object? raw) {
    if (raw is! String) return '';
    final trimmed = raw.trim();
    if (trimmed.isEmpty ||
        trimmed.length > 512 ||
        trimmed.contains('..') ||
        trimmed.contains('\\') ||
        trimmed.startsWith('data:')) {
      return '';
    }
    if (trimmed.startsWith('https://') || trimmed.startsWith('/api/v1/')) {
      return trimmed;
    }
    return '';
  }

  static String _safeCtaUrl(Object? raw) {
    if (raw is! String) return '';
    final trimmed = raw.trim();
    if (trimmed.isEmpty ||
        trimmed.length > 512 ||
        trimmed.contains('..') ||
        trimmed.contains('\\') ||
        trimmed.startsWith('//')) {
      return '';
    }
    if (trimmed.startsWith('https://') || trimmed.startsWith('/')) {
      return trimmed;
    }
    return '';
  }

  static DateTime? _parseOptionalIso(Object? raw) {
    if (raw is! String || raw.trim().isEmpty) return null;
    return DateTime.tryParse(raw.trim());
  }

  factory SakhiRuntimeVisualConfig.fromEnvelope(Map<String, dynamic> json) {
    final schemaVersion = (json['schemaVersion'] as num?)?.toInt() ?? 1;
    final publishedVersion = (json['publishedVersion'] as num?)?.toInt() ?? 1;
    final config = json['config'];
    if (config is! Map<String, dynamic>) return defaults;

    final branding = config['branding'] as Map<String, dynamic>? ?? const {};
    final theme = config['theme'] as Map<String, dynamic>? ?? const {};
    final dashboard = config['dashboard'] as Map<String, dynamic>? ?? const {};
    final banners = config['moduleBanners'] as Map<String, dynamic>? ?? const {};
    final pageContent =
        config['pageContent'] as Map<String, dynamic>? ?? const {};
    final rawAuth = pageContent['auth'] as Map<String, dynamic>? ?? const {};
    final rawHome = pageContent['home'] as Map<String, dynamic>? ?? const {};
    final rawExplore =
        pageContent['explore'] as Map<String, dynamic>? ?? const {};
    final rawProfile =
        pageContent['profile'] as Map<String, dynamic>? ?? const {};

    final rawSlides = config['onboardingSlides'];
    final slides = <SakhiRuntimeOnboardingSlide>[];
    if (rawSlides is List) {
      for (var i = 0; i < rawSlides.length && i < 6; i++) {
        final item = rawSlides[i];
        if (item is Map<String, dynamic>) {
          slides.add(
            SakhiRuntimeOnboardingSlide(
              id: _safeText(item['id'], 'slide-${i + 1}'),
              title: _safeText(item['title'], 'RR'),
              subtitle: (item['subtitle'] as String?)?.trim() ?? '',
              imageUrl: _safeAssetUrl(item['imageUrl']),
              visible: item['visible'] is bool ? item['visible'] as bool : true,
            ),
          );
        }
      }
    }

    final rawAds = config['adSpaces'];
    final ads = <SakhiRuntimeAdSpace>[];
    if (rawAds is List) {
      for (var i = 0; i < rawAds.length && i < 20; i++) {
        final item = rawAds[i];
        if (item is Map<String, dynamic>) {
          ads.add(
            SakhiRuntimeAdSpace(
              id: _safeText(item['id'], 'ad-${i + 1}'),
              placement: _safeText(item['placement'], 'login_bottom'),
              title: _safeText(item['title'], 'Featured'),
              subtitle: (item['subtitle'] as String?)?.trim() ?? '',
              badgeText: (item['badgeText'] as String?)?.trim() ?? 'SPONSORED',
              imageUrl: _safeAssetUrl(item['imageUrl']),
              ctaLabel: _safeText(item['ctaLabel'], 'Learn more'),
              ctaUrl: _safeCtaUrl(item['ctaUrl']),
              enabled: item['enabled'] is bool ? item['enabled'] as bool : true,
              displayOrder: (item['displayOrder'] as num?)?.toInt() ?? i,
              startsAt: _parseOptionalIso(item['startsAt']),
              endsAt: _parseOptionalIso(item['endsAt']),
            ),
          );
        }
      }
    }

    return SakhiRuntimeVisualConfig(
      schemaVersion: schemaVersion,
      publishedVersion: publishedVersion,
      appName: _safeText(branding['appName'], defaults.appName),
      tagline: _safeText(branding['tagline'], defaults.tagline),
      logoUrl: _safeAssetUrl(branding['logoUrl']),
      shieldLogoUrl: _safeAssetUrl(branding['shieldLogoUrl']),
      defaultThemeMode: _parseThemeMode(theme['defaultMode']),
      primaryColor: _parseHexColor(theme['primaryColor'], defaults.primaryColor),
      accentRoseColor: _parseHexColor(
        theme['accentRoseColor'],
        defaults.accentRoseColor,
      ),
      backgroundColor: _parseHexColor(
        theme['backgroundColor'],
        defaults.backgroundColor,
      ),
      surfaceColor: _parseHexColor(theme['surfaceColor'], defaults.surfaceColor),
      greetingHeadline: _safeText(
        dashboard['greetingHeadline'],
        defaults.greetingHeadline,
      ),
      greetingSubtitle: _safeText(
        dashboard['greetingSubtitle'],
        defaults.greetingSubtitle,
      ),
      heroBannerUrl: _safeAssetUrl(dashboard['heroBannerUrl']),
      announcementEnabled: dashboard['announcementEnabled'] == true,
      announcementText: (dashboard['announcementText'] as String?)?.trim() ?? '',
      announcementTone: _safeText(dashboard['announcementTone'], 'plum'),
      onboardingSlides: List<SakhiRuntimeOnboardingSlide>.unmodifiable(slides),
      safetyTitle: _safeText(banners['safetyTitle'], defaults.safetyTitle),
      safetySubtitle: _safeText(
        banners['safetySubtitle'],
        defaults.safetySubtitle,
      ),
      wellnessHeroUrl: _safeAssetUrl(banners['wellnessHeroUrl']),
      communityNotice: _safeText(
        banners['communityNotice'],
        defaults.communityNotice,
      ),
      authPage: SakhiRuntimeAuthPageConfig(
        createAccountHeading: _safeText(
          rawAuth['createAccountHeading'],
          defaults.authPage.createAccountHeading,
        ),
        createAccountSubtitle: _safeText(
          rawAuth['createAccountSubtitle'],
          defaults.authPage.createAccountSubtitle,
        ),
        signInHeading: _safeText(
          rawAuth['signInHeading'],
          defaults.authPage.signInHeading,
        ),
        heroBannerUrl: _safeAssetUrl(rawAuth['heroBannerUrl']),
        primaryCtaLabel: _safeText(
          rawAuth['primaryCtaLabel'],
          defaults.authPage.primaryCtaLabel,
        ),
        showGoogleSignIn: rawAuth['showGoogleSignIn'] is bool
            ? rawAuth['showGoogleSignIn'] as bool
            : defaults.authPage.showGoogleSignIn,
      ),
      homePage: SakhiRuntimeHomePageConfig(
        communityBadgeText: _safeText(
          rawHome['communityBadgeText'],
          defaults.homePage.communityBadgeText,
        ),
        safetyConcernBadge: _safeText(
          rawHome['safetyConcernBadge'],
          defaults.homePage.safetyConcernBadge,
        ),
        safetyConcernTitle: _safeText(
          rawHome['safetyConcernTitle'],
          defaults.homePage.safetyConcernTitle,
        ),
        safetyConcernSubtitle: _safeText(
          rawHome['safetyConcernSubtitle'],
          defaults.homePage.safetyConcernSubtitle,
        ),
        safetyConcernBannerUrl: _safeAssetUrl(rawHome['safetyConcernBannerUrl']),
        safetyConcernPrimaryCta: _safeText(
          rawHome['safetyConcernPrimaryCta'],
          defaults.homePage.safetyConcernPrimaryCta,
        ),
        safetyConcernSecondaryCta: _safeText(
          rawHome['safetyConcernSecondaryCta'],
          defaults.homePage.safetyConcernSecondaryCta,
        ),
        verificationCardTitle: _safeText(
          rawHome['verificationCardTitle'],
          defaults.homePage.verificationCardTitle,
        ),
        verificationCardSubtitle: _safeText(
          rawHome['verificationCardSubtitle'],
          defaults.homePage.verificationCardSubtitle,
        ),
        verificationCardVisible: rawHome['verificationCardVisible'] is bool
            ? rawHome['verificationCardVisible'] as bool
            : defaults.homePage.verificationCardVisible,
        forYouSectionTitle: _safeText(
          rawHome['forYouSectionTitle'],
          defaults.homePage.forYouSectionTitle,
        ),
      ),
      explorePage: SakhiRuntimeExplorePageConfig(
        headerTitle: _safeText(
          rawExplore['headerTitle'],
          defaults.explorePage.headerTitle,
        ),
        bannerTitle: _safeText(
          rawExplore['bannerTitle'],
          defaults.explorePage.bannerTitle,
        ),
        bannerSubtitle: _safeText(
          rawExplore['bannerSubtitle'],
          defaults.explorePage.bannerSubtitle,
        ),
        bannerImageUrl: _safeAssetUrl(rawExplore['bannerImageUrl']),
        instagramScrollEnabled: rawExplore['instagramScrollEnabled'] is bool
            ? rawExplore['instagramScrollEnabled'] as bool
            : defaults.explorePage.instagramScrollEnabled,
      ),
      profilePage: SakhiRuntimeProfilePageConfig(
        bannerImageUrl: _safeAssetUrl(rawProfile['bannerImageUrl']),
        tagline: _safeText(
          rawProfile['tagline'],
          defaults.profilePage.tagline,
        ),
        instagramScrollEnabled: rawProfile['instagramScrollEnabled'] is bool
            ? rawProfile['instagramScrollEnabled'] as bool
            : defaults.profilePage.instagramScrollEnabled,
      ),
      adSpaces: List<SakhiRuntimeAdSpace>.unmodifiable(ads),
    );
  }
}

/// Manages fetching, local cache persistence, and safe offline fallback of published visual config.
class SakhiVisualConfigService extends ChangeNotifier {
  SakhiVisualConfigService._();
  static final SakhiVisualConfigService instance = SakhiVisualConfigService._();

  static const String _cacheStorageKey = 'sakhi_runtime_visual_config_v2';
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  static const bool _backendEnabled = bool.fromEnvironment(
    'SAKHI_BACKEND_ENABLED',
    defaultValue: false,
  );
  static const String _apiBaseUrl = String.fromEnvironment(
    'SAKHI_API_BASE_URL',
    defaultValue: 'https://sakhi-staging-api.onrender.com/api/v1',
  );

  SakhiRuntimeVisualConfig _config = SakhiRuntimeVisualConfig.defaults;
  String? _lastEnvelopeJson;
  bool _refreshing = false;
  bool _cacheHydrated = false;

  SakhiRuntimeVisualConfig get config => _config;
  bool get isRefreshing => _refreshing;
  bool get isBackendEnabled => _backendEnabled;

  /// Applies a live Visual Studio preview envelope (used by the Admin live mirror bridge).
  void applyLivePreviewEnvelope(Map<String, dynamic> envelope) {
    _config = SakhiRuntimeVisualConfig.fromEnvelope(envelope);
    notifyListeners();
  }

  @visibleForTesting
  void applyConfigForTesting(SakhiRuntimeVisualConfig next) {
    _config = next;
    _lastEnvelopeJson = null;
    notifyListeners();
  }

  @visibleForTesting
  void resetToDefaultsForTesting() {
    _config = SakhiRuntimeVisualConfig.defaults;
    _lastEnvelopeJson = null;
    _cacheHydrated = false;
    notifyListeners();
  }

  /// Hydrates the last persisted published config so restarts preserve visual
  /// updates immediately even when offline.
  Future<void> hydrateFromCache() async {
    if (_cacheHydrated) return;
    _cacheHydrated = true;
    try {
      final cachedRaw = await _storage
          .read(key: _cacheStorageKey)
          .timeout(const Duration(seconds: 2));
      if (cachedRaw == null || cachedRaw.trim().isEmpty) return;
      final decoded = jsonDecode(cachedRaw);
      if (decoded is Map<String, dynamic>) {
        _lastEnvelopeJson = cachedRaw;
        _config = SakhiRuntimeVisualConfig.fromEnvelope(decoded);
        notifyListeners();
      }
    } catch (_) {
      // Safe fallback to defaults when secure storage is unavailable (e.g. unit tests)
    }
  }

  /// Fetches published visual config non-blockingly; persists to local cache on
  /// success and ignores network/parse errors so the app remains usable offline.
  Future<void> refresh({bool force = false}) async {
    if (!_backendEnabled && !force) return;
    if (!_cacheHydrated) {
      await hydrateFromCache();
    }
    if (_refreshing) return;
    _refreshing = true;
    try {
      final base = _apiBaseUrl.replaceAll(RegExp(r'/+$'), '');
      final uri = Uri.parse('$base/module2/visual-config');
      final client = HttpClient()
        ..connectionTimeout = const Duration(seconds: 4);
      try {
        final request = await client.getUrl(uri);
        request.headers.set(HttpHeaders.acceptHeader, 'application/json');
        final response = await request.close().timeout(
          const Duration(seconds: 5),
        );
        if (response.statusCode == 200) {
          final body = await response.transform(utf8.decoder).join();
          final decoded = jsonDecode(body);
          if (decoded is Map<String, dynamic>) {
            if (_lastEnvelopeJson != body) {
              _lastEnvelopeJson = body;
              _config = SakhiRuntimeVisualConfig.fromEnvelope(decoded);
              notifyListeners();
              unawaited(
                _storage
                    .write(key: _cacheStorageKey, value: body)
                    .catchError((_) {}),
              );
            }
          }
        }
      } finally {
        client.close(force: true);
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('SakhiVisualConfigService fallback to cached/defaults: $e');
      }
    } finally {
      _refreshing = false;
    }
  }
}
