import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:flutter/material.dart';
import 'package:web/web.dart' as web;

import '../config/sakhi_policy_documents_service.dart';
import '../config/sakhi_visual_config_service.dart';
import '../theme/sakhi_theme_controller.dart';

class SakhiWebPreviewController extends ChangeNotifier {
  SakhiWebPreviewController._();

  static final SakhiWebPreviewController instance =
      SakhiWebPreviewController._();

  bool _initialized = false;
  bool _isPreviewMode = false;
  String _activeScreen = 'login';

  bool get isPreviewMode => _isPreviewMode;
  String get activeScreen => _activeScreen;

  void initialize() {
    if (_initialized) return;
    _initialized = true;

    const definePreview = bool.fromEnvironment(
      'SAKHI_WEB_PREVIEW_MODE',
      defaultValue: false,
    );
    final queryPreview = Uri.base.queryParameters['rr_preview'] == '1';
    final windowObj = web.window as JSObject;
    final jsFlag = windowObj.getProperty('__RR_VISUAL_PREVIEW_MODE__'.toJS);
    final hasWindowFlag = jsFlag != null && !jsFlag.isUndefinedOrNull;

    _isPreviewMode = definePreview || queryPreview || hasWindowFlag;
    if (!_isPreviewMode) return;

    final initialScreen = Uri.base.queryParameters['screen']?.trim();
    if (initialScreen != null && initialScreen.isNotEmpty) {
      _activeScreen = initialScreen;
    }

    // Read initial synchronous payload injected into srcdoc window if present
    final initialJsonJs = windowObj.getProperty(
      '__RR_INITIAL_PREVIEW_JSON__'.toJS,
    );
    if (initialJsonJs != null &&
        !initialJsonJs.isUndefinedOrNull &&
        initialJsonJs.typeofEquals('string')) {
      _applySyncJson((initialJsonJs as JSString).toDart);
    }

    // Listen to live postMessage sync events from VisualStudioPage.tsx
    web.window.addEventListener(
      'message',
      ((web.Event event) {
        try {
          final msgEvent = event as web.MessageEvent;
          final rawData = msgEvent.data;
          if (rawData == null || rawData.isUndefinedOrNull) return;
          if (rawData.typeofEquals('string')) {
            _applySyncJson((rawData as JSString).toDart);
          } else {
            final stringified = _jsonStringify(rawData);
            if (stringified != null) {
              _applySyncJson(stringified);
            }
          }
        } catch (e) {
          debugPrint('RR Web Preview message parse skipped: $e');
        }
      }).toJS,
    );

    // Notify parent Visual Studio frame that the real Flutter engine is mounted
    try {
      final parent = web.window.parent;
      if (parent != null) {
        (parent as JSObject).callMethod(
          'postMessage'.toJS,
          jsonEncode(<String, Object?>{
            'type': 'RR_VISUAL_PREVIEW_READY',
            'screen': _activeScreen,
          }).toJS,
          '*'.toJS,
        );
      }
    } catch (_) {}
  }

  String? _jsonStringify(JSAny value) {
    try {
      final jsonGlobal =
          (web.window as JSObject).getProperty('JSON'.toJS) as JSObject?;
      if (jsonGlobal == null) return null;
      final res = jsonGlobal.callMethod<JSString?>('stringify'.toJS, value);
      return res?.toDart;
    } catch (_) {
      return null;
    }
  }

  void _applySyncJson(String raw) {
    if (raw.trim().isEmpty) return;
    final Object? decoded;
    try {
      decoded = jsonDecode(raw);
    } catch (_) {
      return;
    }
    if (decoded is! Map<String, dynamic>) return;
    if (decoded['type'] != 'RR_VISUAL_PREVIEW_SYNC') return;

    var screenChanged = false;
    final nextScreen = (decoded['screen'] as String?)?.trim();
    if (nextScreen != null &&
        nextScreen.isNotEmpty &&
        nextScreen != _activeScreen) {
      _activeScreen = nextScreen;
      screenChanged = true;
    }

    final nextTheme = (decoded['themeMode'] as String?)?.trim().toLowerCase();
    if (nextTheme == 'dark') {
      SakhiThemeController.instance.setPreviewThemeMode(ThemeMode.dark);
    } else if (nextTheme == 'light') {
      SakhiThemeController.instance.setPreviewThemeMode(ThemeMode.light);
    } else if (nextTheme == 'system') {
      SakhiThemeController.instance.setPreviewThemeMode(ThemeMode.system);
    }

    final visualEnvelope = decoded['visualEnvelope'];
    if (visualEnvelope is Map<String, dynamic>) {
      SakhiVisualConfigService.instance.applyLivePreviewEnvelope(
        visualEnvelope,
      );
    }

    final policyEnvelope = decoded['policyEnvelope'];
    if (policyEnvelope is Map<String, dynamic>) {
      SakhiPolicyDocumentsService.instance.applyLivePreviewEnvelope(
        policyEnvelope,
      );
    }

    if (screenChanged) {
      notifyListeners();
    }
  }
}
