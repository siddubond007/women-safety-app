import 'dart:ui';
import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/sakhi_theme_extension.dart';

/// Ambient aurora mesh background for RR surfaces across Light and Dark modes.
class SakhiLiquidGlassAmbientMesh extends StatelessWidget {
  final Widget child;

  const SakhiLiquidGlassAmbientMesh({
    super.key,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Stack(
      fit: StackFit.expand,
      children: [
        RepaintBoundary(
          child: IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: isDark
                      ? const [
                          Color(0xFF130B18),
                          Color(0xFF190E20),
                          Color(0xFF150C1B),
                          Color(0xFF110A16),
                        ]
                      : const [
                          Color(0xFFFCF4F9),
                          Color(0xFFF6ECFC),
                          Color(0xFFFDF7F3),
                          Color(0xFFF4FAF7),
                        ],
                  stops: const [0.0, 0.36, 0.72, 1.0],
                ),
              ),
              child: isDark
                  ? const SizedBox.expand()
                  : const CustomPaint(
                      painter: _AuroraGlassOrbsPainter(),
                    ),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

class _AuroraGlassOrbsPainter extends CustomPainter {
  const _AuroraGlassOrbsPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final p1 = Paint()
      ..shader = RadialGradient(
        colors: [
          AppColors.auroraOrchidOrb.withValues(alpha: 0.45),
          AppColors.auroraOrchidOrb.withValues(alpha: 0.0),
        ],
      ).createShader(
        Rect.fromCircle(
          center: Offset(size.width * 0.88, size.height * 0.12),
          radius: size.width * 0.62,
        ),
      );
    canvas.drawCircle(
      Offset(size.width * 0.88, size.height * 0.12),
      size.width * 0.62,
      p1,
    );

    final p2 = Paint()
      ..shader = RadialGradient(
        colors: [
          AppColors.auroraRoseOrb.withValues(alpha: 0.42),
          AppColors.auroraRoseOrb.withValues(alpha: 0.0),
        ],
      ).createShader(
        Rect.fromCircle(
          center: Offset(size.width * 0.12, size.height * 0.38),
          radius: size.width * 0.58,
        ),
      );
    canvas.drawCircle(
      Offset(size.width * 0.12, size.height * 0.38),
      size.width * 0.58,
      p2,
    );

    final p3 = Paint()
      ..shader = RadialGradient(
        colors: [
          AppColors.auroraMintOrb.withValues(alpha: 0.34),
          AppColors.auroraMintOrb.withValues(alpha: 0.0),
        ],
      ).createShader(
        Rect.fromCircle(
          center: Offset(size.width * 0.82, size.height * 0.68),
          radius: size.width * 0.55,
        ),
      );
    canvas.drawCircle(
      Offset(size.width * 0.82, size.height * 0.68),
      size.width * 0.55,
      p3,
    );

    final p4 = Paint()
      ..shader = RadialGradient(
        colors: [
          AppColors.auroraChampagneOrb.withValues(alpha: 0.38),
          AppColors.auroraChampagneOrb.withValues(alpha: 0.0),
        ],
      ).createShader(
        Rect.fromCircle(
          center: Offset(size.width * 0.22, size.height * 0.86),
          radius: size.width * 0.52,
        ),
      );
    canvas.drawCircle(
      Offset(size.width * 0.22, size.height * 0.86),
      size.width * 0.52,
      p4,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Smooth anti-aliased Liquid Glass Card with crisp 0.85px translucent border
/// (`white @ 0.08` in Dark mode, `black @ 0.06` in Light mode) and diffused shadow.
class SakhiLiquidGlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final double borderRadius;
  final double blurSigma;
  final Color? tintColor;
  final Color? borderColor;
  final List<BoxShadow>? boxShadow;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final bool enableBackdropBlur;

  const SakhiLiquidGlassCard({
    super.key,
    required this.child,
    this.padding,
    this.margin,
    this.borderRadius = 20.0,
    this.blurSigma = 18.0,
    this.tintColor,
    this.borderColor,
    this.boxShadow,
    this.onTap,
    this.onLongPress,
    this.enableBackdropBlur = false,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final radius = BorderRadius.circular(borderRadius);

    Color resolvedTint = tintColor ?? (isDark ? t.cardSurface : const Color(0xF5FFFFFF));
    if (isDark && tintColor != null && tintColor!.computeLuminance() > 0.65) {
      resolvedTint = t.cardSurface;
    }

    final edgeColor = borderColor ??
        (isDark
            ? Colors.white.withValues(alpha: 0.08)
            : Colors.black.withValues(alpha: 0.06));

    Widget glassSurface = Container(
      padding: padding,
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: LinearGradient(
          begin: const Alignment(-0.9, -1.0),
          end: const Alignment(0.9, 1.0),
          colors: isDark
              ? [
                  resolvedTint,
                  const Color(0xFF251830),
                  const Color(0xFF1F1328),
                ]
              : [
                  resolvedTint,
                  const Color(0xFFFDF8FC),
                  const Color(0xFFFAF3FA),
                ],
          stops: const [0.0, 0.52, 1.0],
        ),
        border: Border.all(
          color: edgeColor,
          width: 0.85,
        ),
      ),
      child: child,
    );

    if (enableBackdropBlur && blurSigma > 0) {
      glassSurface = ClipRRect(
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
          child: glassSurface,
        ),
      );
    } else {
      glassSurface = ClipRRect(
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: glassSurface,
      );
    }

    if (onTap != null || onLongPress != null) {
      glassSurface = Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: radius,
          onTap: onTap,
          onLongPress: onLongPress,
          child: glassSurface,
        ),
      );
    }

    return Container(
      margin: margin,
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: boxShadow ??
            (isDark
                ? [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.28),
                      blurRadius: 20,
                      offset: const Offset(0, 8),
                    ),
                  ]
                : [
                    BoxShadow(
                      color: const Color(0xFF3E104D).withValues(alpha: 0.06),
                      blurRadius: 22,
                      offset: const Offset(0, 8),
                    ),
                  ]),
      ),
      child: glassSurface,
    );
  }
}

/// Floating pill badge or chip with full Light & Dark mode support.
class SakhiLiquidGlassPill extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? backgroundColor;
  final Color? borderColor;
  final VoidCallback? onTap;

  const SakhiLiquidGlassPill({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
    this.backgroundColor,
    this.borderColor,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Color baseBg = backgroundColor ?? (isDark ? t.elevatedSurface : Colors.white);
    if (isDark && backgroundColor != null && backgroundColor!.computeLuminance() > 0.65) {
      baseBg = t.elevatedSurface;
    }

    final pill = ClipRRect(
      borderRadius: BorderRadius.circular(999),
      clipBehavior: Clip.antiAlias,
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: baseBg.withValues(alpha: isDark ? 0.92 : 0.90),
          border: Border.all(
            color: borderColor ??
                (isDark
                    ? Colors.white.withValues(alpha: 0.10)
                    : Colors.black.withValues(alpha: 0.06)),
            width: 0.85,
          ),
        ),
        child: child,
      ),
    );

    if (onTap == null) return pill;
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: pill,
    );
  }
}

/// Curated official RR community & application interests list.
const List<String> kSakhiCuratedInterests = <String>[
  'Mental Wellness',
  'Safety & Support',
  'WomenInTech',
  'Health & Wellness',
  'Women Businesses',
  'Education & Career',
  'Menstrual Care',
  'Fitness & Nutrition',
  'Mindfulness & Yoga',
  'Travel',
  'Reading',
  'Art & Creativity',
  'Legal Rights',
  'Motherhood & Family',
  'Financial Independence',
  'Sustainable Living',
];
