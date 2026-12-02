import 'package:flutter/material.dart';

import '../assets/app_assets.dart';

/// Displays an Admin-published Visual Studio binary asset (`/api/v1/module2/visual-config/assets/:id`
/// or `https://...`) with bounded `cacheWidth` decoding and `gaplessPlayback`,
/// falling back cleanly to a bundled Flutter [fallbackAsset] (or [fallbackBuilder]) offline.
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

    return Image.network(
      resolvedUrl,
      width: width,
      height: height,
      fit: fit,
      alignment: alignment,
      cacheWidth: decodeW,
      gaplessPlayback: true,
      filterQuality: FilterQuality.medium,
      isAntiAlias: true,
      errorBuilder: (ctx, _, _) => _buildFallback(ctx),
    );
  }
}
