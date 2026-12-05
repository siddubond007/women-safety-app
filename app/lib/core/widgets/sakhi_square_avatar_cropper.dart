import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../assets/app_assets.dart';
import '../theme/app_typography.dart';
import 'sakhi_remote_media_image.dart';

/// Launches an interactive 1:1 Square Profile Picture Cropper supporting
/// pinch-to-zoom, pan/reposition, zoom slider, and 90° rotation, returning
/// a crisp 1024x1024 EXIF-free PNG byte buffer ready for upload.
Future<Uint8List?> showSakhiSquareAvatarCropper(
  BuildContext context,
  Uint8List sourceBytes,
) {
  return Navigator.of(context).push<Uint8List>(
    MaterialPageRoute<Uint8List>(
      fullscreenDialog: true,
      builder: (_) => _SakhiSquareAvatarCropperScreen(sourceBytes: sourceBytes),
    ),
  );
}

class _SakhiSquareAvatarCropperScreen extends StatefulWidget {
  final Uint8List sourceBytes;

  const _SakhiSquareAvatarCropperScreen({required this.sourceBytes});

  @override
  State<_SakhiSquareAvatarCropperScreen> createState() =>
      _SakhiSquareAvatarCropperScreenState();
}

class _SakhiSquareAvatarCropperScreenState
    extends State<_SakhiSquareAvatarCropperScreen> {
  ui.Image? _decodedImage;
  String? _decodeError;
  int _quarterTurns = 0;
  double _zoom = 1.0;
  Offset _panOffset = Offset.zero; // normalized [-1..1] of max pan range
  bool _isExporting = false;

  @override
  void initState() {
    super.initState();
    _decodeSource();
  }

  @override
  void dispose() {
    _decodedImage?.dispose();
    super.dispose();
  }

  Future<void> _decodeSource() async {
    try {
      final codec = await ui.instantiateImageCodec(widget.sourceBytes);
      final frame = await codec.getNextFrame();
      codec.dispose();
      if (!mounted) {
        frame.image.dispose();
        return;
      }
      setState(() => _decodedImage = frame.image);
    } catch (_) {
      if (mounted) {
        setState(() => _decodeError = 'Unable to decode selected image.');
      }
    }
  }

  Size get _rotatedSourceSize {
    final img = _decodedImage;
    if (img == null) return const Size(1, 1);
    final odd = _quarterTurns.isOdd;
    return Size(
      (odd ? img.height : img.width).toDouble(),
      (odd ? img.width : img.height).toDouble(),
    );
  }

  void _rotateBy(int deltaQuarterTurns) {
    HapticFeedback.selectionClick();
    setState(() {
      _quarterTurns = (_quarterTurns + deltaQuarterTurns) % 4;
      _panOffset = Offset.zero;
    });
  }

  void _resetTransform() {
    HapticFeedback.selectionClick();
    setState(() {
      _zoom = 1.0;
      _panOffset = Offset.zero;
      _quarterTurns = 0;
    });
  }

  Future<void> _exportCroppedSquare() async {
    final src = _decodedImage;
    if (src == null || _isExporting) return;
    setState(() => _isExporting = true);
    HapticFeedback.mediumImpact();

    try {
      const outSize = 1024.0;
      final rotSize = _rotatedSourceSize;
      final baseScale = math.max(outSize / rotSize.width, outSize / rotSize.height);
      final totalScale = baseScale * _zoom;
      final scaledW = rotSize.width * totalScale;
      final scaledH = rotSize.height * totalScale;

      final maxDx = math.max(0.0, (scaledW - outSize) / 2.0);
      final maxDy = math.max(0.0, (scaledH - outSize) / 2.0);
      final dx = (_panOffset.dx.clamp(-1.0, 1.0)) * maxDx;
      final dy = (_panOffset.dy.clamp(-1.0, 1.0)) * maxDy;

      final recorder = ui.PictureRecorder();
      final canvas = Canvas(
        recorder,
        const Rect.fromLTWH(0, 0, outSize, outSize),
      );
      canvas.clipRect(const Rect.fromLTWH(0, 0, outSize, outSize));
      canvas.translate(outSize / 2.0 + dx, outSize / 2.0 + dy);
      canvas.rotate(_quarterTurns * (math.pi / 2.0));
      canvas.scale(totalScale, totalScale);

      final srcW = src.width.toDouble();
      final srcH = src.height.toDouble();
      canvas.drawImageRect(
        src,
        Rect.fromLTWH(0, 0, srcW, srcH),
        Rect.fromLTWH(-srcW / 2.0, -srcH / 2.0, srcW, srcH),
        Paint()
          ..filterQuality = FilterQuality.high
          ..isAntiAlias = true,
      );

      final picture = recorder.endRecording();
      final rendered = await picture.toImage(1024, 1024);
      picture.dispose();
      final byteData = await rendered.toByteData(
        format: ui.ImageByteFormat.png,
      );
      rendered.dispose();
      if (byteData == null) {
        throw StateError('Unable to encode cropped avatar PNG.');
      }
      if (!mounted) return;
      Navigator.of(context).pop(byteData.buffer.asUint8List());
    } catch (_) {
      if (!mounted) return;
      setState(() => _isExporting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Could not crop photo. Please try another image.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    double gestureStartZoom = _zoom;

    return Scaffold(
      backgroundColor: const Color(0xFF0E0812),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0E0812),
        foregroundColor: Colors.white,
        leading: IconButton(
          key: const Key('avatar-cropper-cancel'),
          icon: const Icon(Icons.close_rounded, color: Colors.white),
          onPressed: _isExporting ? null : () => Navigator.of(context).pop(),
        ),
        title: const Text(
          'Crop Profile Photo (1:1)',
          style: TextStyle(
            color: Colors.white,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        actions: [
          TextButton(
            onPressed: _isExporting ? null : _resetTransform,
            child: const Text(
              'Reset',
              style: TextStyle(
                color: Color(0xFFE6BDF5),
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: _decodeError != null
            ? Center(
                child: Text(
                  _decodeError!,
                  style: const TextStyle(color: Colors.white70),
                ),
              )
            : _decodedImage == null
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFFE6BDF5)),
                  )
                : Column(
                    children: [
                      const Padding(
                        padding: EdgeInsets.fromLTRB(20, 6, 20, 12),
                        child: Text(
                          'Pinch to zoom and drag to reposition inside the 1:1 square frame. EXIF & GPS metadata are automatically removed.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Color(0xFFCBB8D4),
                            fontSize: 12.5,
                            height: 1.35,
                          ),
                        ),
                      ),
                      Expanded(
                        child: Center(
                          child: LayoutBuilder(
                            builder: (context, constraints) {
                              final viewportSide = math.min(
                                math.min(
                                  constraints.maxWidth - 32,
                                  constraints.maxHeight - 16,
                                ),
                                360.0,
                              );
                              final rotSize = _rotatedSourceSize;
                              final baseScale = math.max(
                                viewportSide / rotSize.width,
                                viewportSide / rotSize.height,
                              );
                              final scaledW = rotSize.width * baseScale * _zoom;
                              final scaledH =
                                  rotSize.height * baseScale * _zoom;
                              final maxDx =
                                  math.max(0.0, (scaledW - viewportSide) / 2.0);
                              final maxDy =
                                  math.max(0.0, (scaledH - viewportSide) / 2.0);
                              final dx = _panOffset.dx * maxDx;
                              final dy = _panOffset.dy * maxDy;

                              return GestureDetector(
                                key: const Key('avatar-cropper-viewport'),
                                behavior: HitTestBehavior.opaque,
                                onScaleStart: (_) {
                                  gestureStartZoom = _zoom;
                                },
                                onScaleUpdate: (details) {
                                  setState(() {
                                    if (details.pointerCount >= 2 ||
                                        (details.scale - 1.0).abs() > 0.01) {
                                      _zoom = (gestureStartZoom * details.scale)
                                          .clamp(1.0, 4.0);
                                    }
                                    final nextRot = _rotatedSourceSize;
                                    final nextBase = math.max(
                                      viewportSide / nextRot.width,
                                      viewportSide / nextRot.height,
                                    );
                                    final nextMaxDx = math.max(
                                      1.0,
                                      (nextRot.width * nextBase * _zoom -
                                              viewportSide) /
                                          2.0,
                                    );
                                    final nextMaxDy = math.max(
                                      1.0,
                                      (nextRot.height * nextBase * _zoom -
                                              viewportSide) /
                                          2.0,
                                    );
                                    final canPanX =
                                        nextRot.width * nextBase * _zoom >
                                            viewportSide + 0.5;
                                    final canPanY =
                                        nextRot.height * nextBase * _zoom >
                                            viewportSide + 0.5;
                                    _panOffset = Offset(
                                      canPanX
                                          ? (_panOffset.dx +
                                                  details.focalPointDelta.dx /
                                                      nextMaxDx)
                                              .clamp(-1.0, 1.0)
                                          : 0.0,
                                      canPanY
                                          ? (_panOffset.dy +
                                                  details.focalPointDelta.dy /
                                                      nextMaxDy)
                                              .clamp(-1.0, 1.0)
                                          : 0.0,
                                    );
                                  });
                                },
                                child: Container(
                                  width: viewportSide,
                                  height: viewportSide,
                                  decoration: BoxDecoration(
                                    color: Colors.black,
                                    borderRadius: BorderRadius.circular(18),
                                    border: Border.all(
                                      color: Colors.white.withValues(alpha: 0.28),
                                      width: 1.2,
                                    ),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withValues(alpha: 0.5),
                                        blurRadius: 28,
                                        offset: const Offset(0, 10),
                                      ),
                                    ],
                                  ),
                                  clipBehavior: Clip.antiAlias,
                                  child: Stack(
                                    fit: StackFit.expand,
                                    children: [
                                      OverflowBox(
                                        maxWidth: double.infinity,
                                        maxHeight: double.infinity,
                                        child: Transform.translate(
                                          offset: Offset(dx, dy),
                                          child: SizedBox(
                                            width: scaledW,
                                            height: scaledH,
                                            child: RotatedBox(
                                              quarterTurns: _quarterTurns,
                                              child: RawImage(
                                                image: _decodedImage,
                                                fit: BoxFit.fill,
                                                filterQuality:
                                                    FilterQuality.high,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                      // Rule-of-thirds + circular avatar safe-frame guide
                                      const IgnorePointer(
                                        child: CustomPaint(
                                          painter: _SquareCropOverlayPainter(),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
                        decoration: BoxDecoration(
                          color: const Color(0xFF191020),
                          border: Border(
                            top: BorderSide(
                              color: Colors.white.withValues(alpha: 0.08),
                              width: 0.85,
                            ),
                          ),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  Icons.zoom_out_rounded,
                                  color: Colors.white70,
                                  size: 19,
                                ),
                                Expanded(
                                  child: Slider(
                                    key: const Key('avatar-cropper-zoom-slider'),
                                    value: _zoom,
                                    min: 1.0,
                                    max: 4.0,
                                    activeColor: const Color(0xFFE684B8),
                                    inactiveColor: Colors.white24,
                                    onChanged: (v) => setState(() => _zoom = v),
                                  ),
                                ),
                                const Icon(
                                  Icons.zoom_in_rounded,
                                  color: Colors.white70,
                                  size: 19,
                                ),
                                const SizedBox(width: 8),
                                IconButton(
                                  tooltip: 'Rotate Left 90°',
                                  onPressed: () => _rotateBy(3),
                                  icon: const Icon(
                                    Icons.rotate_left_rounded,
                                    color: Colors.white,
                                  ),
                                ),
                                IconButton(
                                  tooltip: 'Rotate Right 90°',
                                  onPressed: () => _rotateBy(1),
                                  icon: const Icon(
                                    Icons.rotate_right_rounded,
                                    color: Colors.white,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            SizedBox(
                              width: double.infinity,
                              height: 50,
                              child: FilledButton.icon(
                                key: const Key('avatar-cropper-confirm'),
                                style: FilledButton.styleFrom(
                                  backgroundColor: const Color(0xFFB93B8F),
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                                onPressed:
                                    _isExporting ? null : _exportCroppedSquare,
                                icon: _isExporting
                                    ? const SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2.2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : const Icon(Icons.check_rounded, size: 20),
                                label: Text(
                                  _isExporting
                                      ? 'Applying 1:1 Crop…'
                                      : 'Use Cropped Photo',
                                  style: AppTypography.bodyMedium.copyWith(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}

class _SquareCropOverlayPainter extends CustomPainter {
  const _SquareCropOverlayPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final circlePath = Path()
      ..addOval(Rect.fromCircle(
        center: rect.center,
        radius: size.shortestSide * 0.46,
      ));
    final outerMask = Path.combine(
      PathOperation.difference,
      Path()..addRect(rect),
      circlePath,
    );
    canvas.drawPath(
      outerMask,
      Paint()..color = Colors.black.withValues(alpha: 0.34),
    );

    final circlePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.65)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    canvas.drawOval(
      Rect.fromCircle(center: rect.center, radius: size.shortestSide * 0.46),
      circlePaint,
    );

    final gridPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.22)
      ..strokeWidth = 0.75;
    for (var i = 1; i <= 2; i++) {
      final dx = size.width * i / 3.0;
      final dy = size.height * i / 3.0;
      canvas.drawLine(Offset(dx, 0), Offset(dx, size.height), gridPaint);
      canvas.drawLine(Offset(0, dy), Offset(size.width, dy), gridPaint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Smooth, edge-to-edge full-screen zoomable profile photo viewer (Instagram style)
/// replacing the legacy white-bordered dialog that distorted uncropped screenshots.
Future<void> showSakhiFullScreenAvatarViewer(
  BuildContext context, {
  required String source,
  required String displayName,
  required String username,
  VoidCallback? onChangePhoto,
}) {
  final trimmed = source.trim();
  if (trimmed.isEmpty) return Future<void>.value();
  final isRemote = trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('/api/v1/');

  return Navigator.of(context).push<void>(
    PageRouteBuilder<void>(
      opaque: false,
      barrierDismissible: true,
      barrierColor: const Color(0xEB09050C),
      pageBuilder: (viewerContext, animation, _) {
        return FadeTransition(
          opacity: animation,
          child: Scaffold(
            backgroundColor: Colors.transparent,
            appBar: AppBar(
              backgroundColor: Colors.transparent,
              foregroundColor: Colors.white,
              elevation: 0,
              leading: IconButton(
                tooltip: 'Close',
                icon: const Icon(Icons.close_rounded, color: Colors.white),
                onPressed: () => Navigator.of(viewerContext).pop(),
              ),
              title: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    displayName,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 15.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (username.isNotEmpty)
                    Text(
                      username,
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 12,
                      ),
                    ),
                ],
              ),
              actions: [
                if (onChangePhoto != null)
                  TextButton.icon(
                    onPressed: () {
                      Navigator.of(viewerContext).pop();
                      onChangePhoto();
                    },
                    icon: const Icon(
                      Icons.camera_alt_outlined,
                      size: 17,
                      color: Color(0xFFF3A6CE),
                    ),
                    label: const Text(
                      'Change',
                      style: TextStyle(
                        color: Color(0xFFF3A6CE),
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
              ],
            ),
            body: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => Navigator.of(viewerContext).pop(),
              child: Center(
                child: GestureDetector(
                  onTap: () {}, // keep taps on photo from dismissing viewer
                  child: InteractiveViewer(
                    minScale: 1.0,
                    maxScale: 4.5,
                    clipBehavior: Clip.none,
                    child: Builder(
                      builder: (ctx) {
                        final side = math.min(
                          MediaQuery.sizeOf(ctx).width - 36,
                          360.0,
                        );
                        return Container(
                          width: side,
                          height: side,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: const Color(0xFF1D1224),
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.16),
                              width: 1.5,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.55),
                                blurRadius: 36,
                                offset: const Offset(0, 14),
                              ),
                            ],
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: ClipOval(
                            clipBehavior: Clip.antiAlias,
                            child: isRemote
                                ? SakhiRemoteMediaImage(
                                    source: trimmed,
                                    width: side,
                                    height: side,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, _, _) => const Center(
                                      child: Icon(
                                        Icons.person_rounded,
                                        size: 72,
                                        color: Colors.white54,
                                      ),
                                    ),
                                  )
                                : Image.asset(
                                    AppAssets.forKey(trimmed),
                                    width: side,
                                    height: side,
                                    fit: BoxFit.cover,
                                    filterQuality: FilterQuality.high,
                                  ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    ),
  );
}
