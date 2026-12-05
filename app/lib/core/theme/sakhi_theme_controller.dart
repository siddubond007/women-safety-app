import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Manages the persistent user-selected Appearance / ThemeMode (Light, Dark, System)
/// and applies changes immediately across the entire app without restarting.
class SakhiThemeController extends ChangeNotifier {
  SakhiThemeController._();

  static final SakhiThemeController instance = SakhiThemeController._();

  static const String _storageKey = 'sakhi.user_theme_mode.v1';
  static const FlutterSecureStorage _storage = FlutterSecureStorage();

  ThemeMode? _userThemeMode;
  ThemeMode? _previewThemeMode;
  bool _hydrated = false;

  ThemeMode? get userThemeMode => _userThemeMode;
  ThemeMode? get previewThemeMode => _previewThemeMode;
  bool get hasUserPreference => _userThemeMode != null;

  ThemeMode effectiveThemeMode(ThemeMode fallbackMode) {
    return _previewThemeMode ?? _userThemeMode ?? fallbackMode;
  }

  Future<void> hydrate() async {
    if (_hydrated) return;
    _hydrated = true;
    try {
      final stored = await _storage
          .read(key: _storageKey)
          .timeout(const Duration(seconds: 2), onTimeout: () => null);
      final parsed = parseMode(stored);
      if (parsed != null && _userThemeMode == null) {
        _userThemeMode = parsed;
        notifyListeners();
      }
    } catch (e) {
      debugPrint('SakhiThemeController hydrate skipped: $e');
    }
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    if (_userThemeMode == mode && _previewThemeMode == null) return;
    _userThemeMode = mode;
    _previewThemeMode = null;
    notifyListeners();
    unawaited(
      _storage
          .write(key: _storageKey, value: modeToString(mode))
          .catchError((Object e) {
            debugPrint('SakhiThemeController persist skipped: $e');
          }),
    );
  }

  /// Transient override used by Visual Studio live preview bridge.
  void setPreviewThemeMode(ThemeMode? mode) {
    if (_previewThemeMode == mode) return;
    _previewThemeMode = mode;
    notifyListeners();
  }

  @visibleForTesting
  void resetForTesting() {
    _userThemeMode = null;
    _previewThemeMode = null;
    _hydrated = false;
    notifyListeners();
  }

  static ThemeMode? parseMode(String? raw) {
    switch (raw?.trim().toLowerCase()) {
      case 'light':
        return ThemeMode.light;
      case 'dark':
        return ThemeMode.dark;
      case 'system':
        return ThemeMode.system;
      default:
        return null;
    }
  }

  static String modeToString(ThemeMode mode) {
    switch (mode) {
      case ThemeMode.light:
        return 'light';
      case ThemeMode.dark:
        return 'dark';
      case ThemeMode.system:
        return 'system';
    }
  }
}
