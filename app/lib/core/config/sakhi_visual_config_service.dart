import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../branding/app_brand.dart';
import '../theme/app_colors.dart';

/// Immutable runtime visual configuration fetched from `GET /api/v1/module2/visual-config`.
/// Never executes remote code; validates every color/field and falls back safely offline.
@immutable
class SakhiRuntimeVisualConfig {
  final int schemaVersion;
  final int publishedVersion;
  final String appName;
  final String tagline;
  final ThemeMode defaultThemeMode;
  final Color primaryColor;
  final Color accentRoseColor;
  final String greetingHeadline;
  final String greetingSubtitle;
  final bool announcementEnabled;
  final String announcementText;
  final String safetyTitle;
  final String safetySubtitle;

  const SakhiRuntimeVisualConfig({
    this.schemaVersion = 1,
    this.publishedVersion = 1,
    this.appName = AppBrand.appName,
    this.tagline = AppBrand.tagline,
    this.defaultThemeMode = ThemeMode.system,
    this.primaryColor = AppColors.primaryPurple,
    this.accentRoseColor = const Color(0xFFB94776),
    this.greetingHeadline = 'Welcome back, Sakhi',
    this.greetingSubtitle = 'Your safety, community & wellness circle is here.',
    this.announcementEnabled = false,
    this.announcementText = '',
    this.safetyTitle = 'Emergency & Personal Safety',
    this.safetySubtitle = '3-second SOS guard, trusted contacts & verified helplines',
  });

  static const SakhiRuntimeVisualConfig defaults = SakhiRuntimeVisualConfig();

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

  factory SakhiRuntimeVisualConfig.fromEnvelope(Map<String, dynamic> json) {
    final schemaVersion = (json['schemaVersion'] as num?)?.toInt() ?? 1;
    final publishedVersion = (json['publishedVersion'] as num?)?.toInt() ?? 1;
    final config = json['config'];
    if (config is! Map<String, dynamic>) return defaults;

    final branding = config['branding'] as Map<String, dynamic>? ?? const {};
    final theme = config['theme'] as Map<String, dynamic>? ?? const {};
    final dashboard = config['dashboard'] as Map<String, dynamic>? ?? const {};
    final banners = config['moduleBanners'] as Map<String, dynamic>? ?? const {};

    final appNameRaw = (branding['appName'] as String?)?.trim() ?? '';
    final taglineRaw = (branding['tagline'] as String?)?.trim() ?? '';

    return SakhiRuntimeVisualConfig(
      schemaVersion: schemaVersion,
      publishedVersion: publishedVersion,
      appName: appNameRaw.isNotEmpty ? appNameRaw : defaults.appName,
      tagline: taglineRaw.isNotEmpty ? taglineRaw : defaults.tagline,
      defaultThemeMode: _parseThemeMode(theme['defaultMode']),
      primaryColor: _parseHexColor(theme['primaryColor'], defaults.primaryColor),
      accentRoseColor: _parseHexColor(
        theme['accentRoseColor'],
        defaults.accentRoseColor,
      ),
      greetingHeadline:
          (dashboard['greetingHeadline'] as String?)?.trim().isNotEmpty == true
              ? (dashboard['greetingHeadline'] as String).trim()
              : defaults.greetingHeadline,
      greetingSubtitle:
          (dashboard['greetingSubtitle'] as String?)?.trim().isNotEmpty == true
              ? (dashboard['greetingSubtitle'] as String).trim()
              : defaults.greetingSubtitle,
      announcementEnabled: dashboard['announcementEnabled'] == true,
      announcementText: (dashboard['announcementText'] as String?)?.trim() ?? '',
      safetyTitle:
          (banners['safetyTitle'] as String?)?.trim().isNotEmpty == true
              ? (banners['safetyTitle'] as String).trim()
              : defaults.safetyTitle,
      safetySubtitle:
          (banners['safetySubtitle'] as String?)?.trim().isNotEmpty == true
              ? (banners['safetySubtitle'] as String).trim()
              : defaults.safetySubtitle,
    );
  }
}

/// Manages fetching, caching, and safe offline fallback of published visual config.
class SakhiVisualConfigService extends ChangeNotifier {
  SakhiVisualConfigService._();
  static final SakhiVisualConfigService instance = SakhiVisualConfigService._();

  static const bool _backendEnabled = bool.fromEnvironment(
    'SAKHI_BACKEND_ENABLED',
    defaultValue: false,
  );
  static const String _apiBaseUrl = String.fromEnvironment(
    'SAKHI_API_BASE_URL',
    defaultValue: 'https://sakhi-staging-api.onrender.com/api/v1',
  );

  SakhiRuntimeVisualConfig _config = SakhiRuntimeVisualConfig.defaults;
  bool _refreshing = false;

  SakhiRuntimeVisualConfig get config => _config;
  bool get isRefreshing => _refreshing;

  /// Fetches published visual config non-blockingly; ignores network/parse errors
  /// so the app always remains usable offline with safe defaults.
  Future<void> refresh({bool force = false}) async {
    if (!_backendEnabled && !force) return;
    if (_refreshing) return;
    _refreshing = true;
    try {
      final base = _apiBaseUrl.replaceAll(RegExp(r'/+$'), '');
      final uri = Uri.parse('$base/module2/visual-config');
      final client = HttpClient()..connectionTimeout = const Duration(seconds: 4);
      try {
        final request = await client.getUrl(uri);
        request.headers.set(HttpHeaders.acceptHeader, 'application/json');
        final response = await request.close().timeout(const Duration(seconds: 5));
        if (response.statusCode == 200) {
          final body = await response.transform(utf8.decoder).join();
          final decoded = jsonDecode(body);
          if (decoded is Map<String, dynamic>) {
            final parsed = SakhiRuntimeVisualConfig.fromEnvelope(decoded);
            if (parsed.publishedVersion != _config.publishedVersion ||
                parsed.appName != _config.appName ||
                parsed.primaryColor != _config.primaryColor ||
                parsed.defaultThemeMode != _config.defaultThemeMode) {
              _config = parsed;
              notifyListeners();
            }
          }
        }
      } finally {
        client.close(force: true);
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('SakhiVisualConfigService fallback to defaults: $e');
      }
    } finally {
      _refreshing = false;
    }
  }
}
