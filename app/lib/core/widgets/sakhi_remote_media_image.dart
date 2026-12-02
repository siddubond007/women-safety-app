import 'package:flutter/material.dart';

import '../../features/auth/backend_api_client.dart';
import '../assets/app_assets.dart';
import '../theme/sakhi_theme_extension.dart';

/// Loads a protected Sakhi media URL with the active session's bearer token.
/// Caches the header future per widget lifecycle, applies display-bounded
/// `cacheWidth` decoding, and uses `gaplessPlayback` so high-refresh-rate
/// Social Wall scrolling (60/90/120/165 Hz) never flashes spinners on rebuild.
class SakhiRemoteMediaImage extends StatefulWidget {
  final String source;
  final BoxFit fit;
  final double? width;
  final double? height;
  final int? cacheWidth;
  final ImageErrorWidgetBuilder? errorBuilder;

  const SakhiRemoteMediaImage({
    super.key,
    required this.source,
    this.fit = BoxFit.cover,
    this.width,
    this.height,
    this.cacheWidth,
    this.errorBuilder,
  });

  @override
  State<SakhiRemoteMediaImage> createState() => _SakhiRemoteMediaImageState();
}

class _SakhiRemoteMediaImageState extends State<SakhiRemoteMediaImage> {
  late Future<Map<String, String>> _headersFuture;

  @override
  void initState() {
    super.initState();
    _headersFuture = BackendApiClient.imageRequestHeaders();
  }

  @override
  void didUpdateWidget(covariant SakhiRemoteMediaImage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.source != widget.source) {
      _headersFuture = BackendApiClient.imageRequestHeaders();
    }
  }

  Widget _fallback(BuildContext context, Object error, StackTrace? stack) {
    if (widget.errorBuilder != null) {
      return widget.errorBuilder!(context, error, stack);
    }
    final t = context.sakhiTheme;
    return Container(
      width: widget.width ?? double.infinity,
      height: widget.height ?? 220,
      color: t.surfaceTint,
      alignment: Alignment.center,
      child: Icon(
        Icons.broken_image_outlined,
        color: t.primary,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final viewportWidth = MediaQuery.sizeOf(context).width;
    final targetWidth = widget.width != null && widget.width!.isFinite
        ? widget.width!
        : viewportWidth;
    final resolvedCacheWidth =
        widget.cacheWidth ?? (targetWidth * dpr).round().clamp(160, 1440);

    return FutureBuilder<Map<String, String>>(
      future: _headersFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return Container(
            width: widget.width ?? double.infinity,
            height: widget.height,
            color: t.surfaceTint,
            alignment: Alignment.center,
            child: SizedBox(
              width: 22,
              height: 22,
              child: CircularProgressIndicator(
                strokeWidth: 2.2,
                color: t.primary,
              ),
            ),
          );
        }
        final headers = snapshot.data ?? const <String, String>{};
        if (headers.isEmpty) {
          return _fallback(
            context,
            StateError('Sign in to view this media.'),
            null,
          );
        }
        return Image.network(
          AppAssets.resolveRemoteMediaUrl(widget.source),
          headers: headers,
          width: widget.width,
          height: widget.height,
          cacheWidth: resolvedCacheWidth,
          fit: widget.fit,
          gaplessPlayback: true,
          filterQuality: FilterQuality.medium,
          isAntiAlias: true,
          loadingBuilder: (context, child, loadingProgress) {
            if (loadingProgress == null) return child;
            return Container(
              width: widget.width ?? double.infinity,
              height: widget.height,
              color: t.surfaceTint,
              alignment: Alignment.center,
              child: SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  color: t.primary,
                ),
              ),
            );
          },
          errorBuilder: _fallback,
        );
      },
    );
  }
}
