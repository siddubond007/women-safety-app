import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../assets/app_assets.dart';
import '../branding/app_brand.dart';
import 'sakhi_visual_config_service.dart';

/// Preloads bundled high-DPI RR brand & hero assets and prefetches any configured
/// Visual Studio remote URLs during app startup BEFORE Login/Registration opens,
/// eliminating late logo/banner pop-in and blank frame flicker.
class SakhiVisualAssetCacheService {
  SakhiVisualAssetCacheService._();

  static final SakhiVisualAssetCacheService instance =
      SakhiVisualAssetCacheService._();

  final Map<String, Uint8List> _memoryBytes = <String, Uint8List>{};
  final Set<String> _inFlight = <String>{};
  bool _localAssetsPrecached = false;

  Uint8List? getMemoryBytes(String resolvedUrl) => _memoryBytes[resolvedUrl];

  void putMemoryBytes(String resolvedUrl, Uint8List bytes) {
    if (bytes.isEmpty || bytes.length > 6 * 1024 * 1024) return;
    if (_memoryBytes.length >= 24 && !_memoryBytes.containsKey(resolvedUrl)) {
      _memoryBytes.remove(_memoryBytes.keys.first);
    }
    _memoryBytes[resolvedUrl] = bytes;
  }

  /// Warms Flutter's raster imageCache with all bundled RR brand marks & banners
  /// plus any configured Visual Studio remote URLs.
  Future<void> preloadCriticalAssets(
    BuildContext context, {
    Duration remoteTimeout = const Duration(milliseconds: 1400),
  }) async {
    final localAssets = <String>[
      AppAssets.rrLogo,
      AppAssets.rrLogoDark,
      AppAssets.authHeroBanner,
      AppAssets.homeHeroBanner,
      AppBrand.logoAsset,
    ];

    if (!_localAssetsPrecached) {
      _localAssetsPrecached = true;
      await Future.wait(
        localAssets.map((assetPath) async {
          try {
            if (!context.mounted) return;
            await precacheImage(AssetImage(assetPath), context);
          } catch (_) {}
        }),
      );
    }

    final cfg = SakhiVisualConfigService.instance.config;
    final remoteCandidates = <String>[
      cfg.logoUrl,
      cfg.shieldLogoUrl,
      cfg.authPage.heroBannerUrl,
      cfg.heroBannerUrl,
    ].map((u) => u.trim()).where((u) => u.isNotEmpty).toSet();

    if (remoteCandidates.isEmpty || !context.mounted) return;

    await Future.wait(
      remoteCandidates.map((rawUrl) async {
        final resolved = AppAssets.resolveRemoteMediaUrl(rawUrl);
        try {
          await prefetchRemoteUrl(resolved).timeout(remoteTimeout);
          if (!context.mounted) return;
          final bytes = _memoryBytes[resolved];
          if (bytes != null) {
            await precacheImage(MemoryImage(bytes), context);
          }
        } catch (_) {}
      }),
    );
  }

  Future<void> prefetchRemoteUrl(String resolvedUrl) async {
    if (_memoryBytes.containsKey(resolvedUrl) ||
        _inFlight.contains(resolvedUrl)) {
      return;
    }
    final uri = Uri.tryParse(resolvedUrl);
    if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) return;
    _inFlight.add(resolvedUrl);
    try {
      final bundle = NetworkAssetBundle(uri);
      final data = await bundle.load(uri.toString());
      final bytes = data.buffer.asUint8List(
        data.offsetInBytes,
        data.lengthInBytes,
      );
      putMemoryBytes(resolvedUrl, bytes);
    } catch (_) {
      // Ignore network prefetch misses; local preloaded fallback renders cleanly.
    } finally {
      _inFlight.remove(resolvedUrl);
    }
  }

  @visibleForTesting
  void clearForTesting() {
    _memoryBytes.clear();
    _inFlight.clear();
    _localAssetsPrecached = false;
  }
}
