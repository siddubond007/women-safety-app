import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../platform/sakhi_io_compat.dart';

@immutable
class SakhiRuntimePolicyDocument {
  final String documentType;
  final String version;
  final String title;
  final String summary;
  final String bodyMarkdown;
  final String contentHash;
  final String effectiveAt;
  final String publishedBy;
  final bool isFromServer;

  const SakhiRuntimePolicyDocument({
    required this.documentType,
    required this.version,
    required this.title,
    required this.summary,
    required this.bodyMarkdown,
    required this.contentHash,
    required this.effectiveAt,
    required this.publishedBy,
    this.isFromServer = false,
  });

  factory SakhiRuntimePolicyDocument.fromJson(
    Map<String, dynamic> json,
    SakhiRuntimePolicyDocument fallback,
  ) {
    final title = (json['title'] as String?)?.trim() ?? '';
    final version = (json['version'] as String?)?.trim() ?? '';
    final body = (json['bodyMarkdown'] as String?)?.trim() ?? '';
    if (title.isEmpty || body.isEmpty) return fallback;
    return SakhiRuntimePolicyDocument(
      documentType: (json['documentType'] as String?)?.trim().isNotEmpty == true
          ? (json['documentType'] as String).trim()
          : fallback.documentType,
      version: version.isNotEmpty ? version : fallback.version,
      title: title,
      summary: (json['summary'] as String?)?.trim() ?? fallback.summary,
      bodyMarkdown: body,
      contentHash:
          (json['contentHash'] as String?)?.trim() ?? fallback.contentHash,
      effectiveAt:
          (json['effectiveAt'] as String?)?.trim() ?? fallback.effectiveAt,
      publishedBy:
          (json['publishedBy'] as String?)?.trim() ?? fallback.publishedBy,
      isFromServer: true,
    );
  }
}

/// Fetches and caches live published Terms & Conditions and Privacy Policy documents
/// from `GET /api/v1/module2/policy-documents` with safe offline fallback.
class SakhiPolicyDocumentsService extends ChangeNotifier {
  SakhiPolicyDocumentsService._();
  static final SakhiPolicyDocumentsService instance =
      SakhiPolicyDocumentsService._();

  static const String _cacheStorageKey = 'sakhi_runtime_policy_docs_v1';
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  static const bool _backendEnabled = bool.fromEnvironment(
    'SAKHI_BACKEND_ENABLED',
    defaultValue: false,
  );
  static const String _apiBaseUrl = String.fromEnvironment(
    'SAKHI_API_BASE_URL',
    defaultValue: 'https://sakhi-staging-api.onrender.com/api/v1',
  );

  static const SakhiRuntimePolicyDocument defaultTerms =
      SakhiRuntimePolicyDocument(
        documentType: 'TERMS',
        version: 'v1.0',
        title: 'Terms and Conditions',
        summary:
            'Baseline terms governing eligibility, SOS safety features, and respectful community participation.',
        bodyMarkdown: '''# Terms and Conditions

Welcome to RR — a women-focused safety, community, and wellness platform. By creating an account or using the RR mobile application, you agree to these Terms and Conditions.

## 1. Eligibility & Safe Community Standards
- RR is a dedicated women-only safety and community space. Members must meet the configured minimum registration age and complete female eligibility verification where required.
- Harassment, impersonation, hate speech, non-consensual content sharing, doxxing, or misuse of SOS alerts are strictly prohibited.

## 2. Emergency SOS & Safety Features
- SOS alerts, live location sharing, and verified helpline shortcuts are assistive safety tools and depend on device battery, GPS availability, and network connectivity.
- In an immediate emergency in India, always contact 112 ERSS, 100 Police, or 181 Women Helpline directly.

## 3. User Content & Moderation
- You retain ownership of posts and business listings you publish while granting RR permission to display them under your selected visibility preferences.
- Reported content is reviewed by authorized RR Trust & Safety moderators.

## 4. Discreet Complaints & Confidentiality
- Confidential reports submitted through Safe Voice are accessible only to authorized complaint reviewers under strict role-based controls.''',
        contentHash: 'baseline-local',
        effectiveAt: '2026-01-01T00:00:00.000Z',
        publishedBy: 'RR Baseline',
      );

  static const SakhiRuntimePolicyDocument defaultPrivacy =
      SakhiRuntimePolicyDocument(
        documentType: 'PRIVACY',
        version: 'v1.0',
        title: 'Privacy Policy',
        summary:
            'Baseline privacy notice covering DPDP data minimization, safety data boundaries, and member rights.',
        bodyMarkdown: '''# Privacy Policy

RR is built around privacy, dignity, and data minimization aligned with India's Digital Personal Data Protection (DPDP) principles.

## 1. Information We Collect
- Mobile phone number for OTP authentication, display name, username, date of birth, and optional email address.
- Opt-in emergency contacts, SOS alert events, and live location coordinates shared strictly during active safety sessions.
- Community posts, comments, saves, and business directory listings you choose to share.

## 2. Sensitive Data Isolation
- Raw 12-digit Aadhaar numbers and one-time passcodes are never stored in plain text or exposed to administrators.
- Personal menstrual cycle logs and private wellness entries remain strictly isolated to your account.

## 3. Your Rights & Controls
- You can manage active sessions, privacy visibility, blocked accounts, notification preferences, and account deletion directly in Settings.''',
        contentHash: 'baseline-local',
        effectiveAt: '2026-01-01T00:00:00.000Z',
        publishedBy: 'RR Baseline',
      );

  SakhiRuntimePolicyDocument _terms = defaultTerms;
  SakhiRuntimePolicyDocument _privacy = defaultPrivacy;
  bool _refreshing = false;
  bool _cacheHydrated = false;
  String? _lastEnvelopeJson;

  SakhiRuntimePolicyDocument get terms => _terms;
  SakhiRuntimePolicyDocument get privacy => _privacy;
  bool get isRefreshing => _refreshing;

  @visibleForTesting
  void applyEnvelopeForTesting(Map<String, dynamic> envelope) {
    _applyDecoded(envelope);
    notifyListeners();
  }

  @visibleForTesting
  void resetToDefaultsForTesting() {
    _terms = defaultTerms;
    _privacy = defaultPrivacy;
    _lastEnvelopeJson = null;
    _cacheHydrated = false;
    notifyListeners();
  }

  void _applyDecoded(Map<String, dynamic> decoded) {
    final rawTerms = decoded['terms'];
    final rawPrivacy = decoded['privacy'];
    if (rawTerms is Map<String, dynamic>) {
      _terms = SakhiRuntimePolicyDocument.fromJson(rawTerms, defaultTerms);
    }
    if (rawPrivacy is Map<String, dynamic>) {
      _privacy = SakhiRuntimePolicyDocument.fromJson(
        rawPrivacy,
        defaultPrivacy,
      );
    }
  }

  /// Applies a live Visual Studio policy envelope (used by the Admin live mirror bridge).
  void applyLivePreviewEnvelope(Map<String, dynamic> decoded) {
    _applyDecoded(decoded);
    notifyListeners();
  }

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
        _applyDecoded(decoded);
        notifyListeners();
      }
    } catch (_) {
      // Safe fallback when secure storage is unavailable in unit tests
    }
  }

  Future<void> refresh({bool force = false}) async {
    if (!_backendEnabled && !force) return;
    if (!_cacheHydrated) {
      await hydrateFromCache();
    }
    if (_refreshing) return;
    _refreshing = true;
    try {
      final base = _apiBaseUrl.replaceAll(RegExp(r'/+$'), '');
      final uri = Uri.parse('$base/module2/policy-documents');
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
          if (decoded is Map<String, dynamic> && _lastEnvelopeJson != body) {
            _lastEnvelopeJson = body;
            _applyDecoded(decoded);
            notifyListeners();
            unawaited(
              _storage
                  .write(key: _cacheStorageKey, value: body)
                  .catchError((_) {}),
            );
          }
        }
      } finally {
        client.close(force: true);
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('SakhiPolicyDocumentsService fallback: $e');
      }
    } finally {
      _refreshing = false;
    }
  }
}
