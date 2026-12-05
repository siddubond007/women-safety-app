import 'dart:async';
import 'package:flutter/material.dart';

import '../assets/app_assets.dart';
import '../config/sakhi_visual_asset_cache.dart';

/// Displays an Admin-published Visual Studio binary asset (`/api/v1/module2/visual-config/assets/:id`
/// or `https://...`) with synchronous memory-cache lookup, high-DPI anti-aliased decoding,
/// and instant Frame-1 preloaded local asset fallback so there is ZERO blank pop-in or layout shift.
class SakhiVisualAssetImage extends StatelessWidget {
  final String remoteUrl;
  final String? fallbackAsset;
  final WidgetBuilder? fallbackBuilder;
  final BoxFit fit;
  final Alignment alignment;
  final double? width;
  final double? height;
  final int? cacheWidth;

  const SakhiVisualAssetImage({
    super.key,
    required this.remoteUrl,
    this.fallbackAsset,
    this.fallbackBuilder,
    this.fit = BoxFit.cover,
    this.alignment = Alignment.center,
    this.width,
    this.height,
    this.cacheWidth,
  });

  Widget _buildFallback(BuildContext context) {
    final asset = fallbackAsset?.trim() ?? '';
    if (asset.isNotEmpty) {
      return Image.asset(
        asset,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        gaplessPlayback: true,
        filterQuality: FilterQuality.high,
        isAntiAlias: true,
        errorBuilder: fallbackBuilder != null
            ? (ctx, _, _) => fallbackBuilder!(ctx)
            : null,
      );
    }
    if (fallbackBuilder != null) {
      return fallbackBuilder!(context);
    }
    return SizedBox(width: width, height: height);
  }

  @override
  Widget build(BuildContext context) {
    final trimmed = remoteUrl.trim();
    if (trimmed.isEmpty) {
      return _buildFallback(context);
    }

    final resolvedUrl = AppAssets.resolveRemoteMediaUrl(trimmed);
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final targetW = width != null && width!.isFinite
        ? width!
        : MediaQuery.sizeOf(context).width;
    final decodeW = cacheWidth ?? (targetW * dpr).round().clamp(160, 1440);

    final cachedBytes =
        SakhiVisualAssetCacheService.instance.getMemoryBytes(resolvedUrl);
    if (cachedBytes != null) {
      return Image.memory(
        cachedBytes,
        width: width,
        height: height,
        fit: fit,
        alignment: alignment,
        cacheWidth: decodeW,
        gaplessPlayback: true,
        filterQuality: FilterQuality.high,
        isAntiAlias: true,
        errorBuilder: (ctx, _, _) => _buildFallback(ctx),
      );
    }

    unawaited(SakhiVisualAssetCacheService.instance.prefetchRemoteUrl(resolvedUrl));

    return Image.network(
      resolvedUrl,
      width: width,
      height: height,
      fit: fit,
      alignment: alignment,
      cacheWidth: decodeW,
      gaplessPlayback: true,
      filterQuality: FilterQuality.high,
      isAntiAlias: true,
      frameBuilder: (ctx, child, frame, wasSynchronouslyLoaded) {
        if (wasSynchronouslyLoaded || frame != null) {
          return child;
        }
        // Render preloaded local high-DPI fallback immediately on Frame 1 while remote loads!
        return _buildFallback(ctx);
      },
      errorBuilder: (ctx, _, _) => _buildFallback(ctx),
    );
  }
}
