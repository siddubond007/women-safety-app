import 'package:flutter/material.dart';

import '../theme/sakhi_theme_extension.dart';

/// Smooth, anti-aliased surface card with refined 0.85px translucent border
/// (`Colors.white @ 0.08` in Dark mode, `Colors.black @ 0.06` in Light mode)
/// and soft diffused ambient elevation.
class SakhiCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? backgroundColor;
  final Gradient? gradient;
  final double borderRadius;
  final VoidCallback? onTap;
  final Color? borderColor;

  const SakhiCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.backgroundColor,
    this.gradient,
    this.borderRadius = 18.0,
    this.onTap,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final radius = BorderRadius.circular(borderRadius);

    // Prevent legacy light-only backgroundColor overrides from producing blinding white cards in Dark mode
    Color? safeBackgroundColor = backgroundColor;
    if (isDark && safeBackgroundColor != null) {
      final lum = safeBackgroundColor.computeLuminance();
      if (lum > 0.65) {
        safeBackgroundColor = t.cardSurface;
      }
    }

    final effectiveGradient = gradient ??
        (safeBackgroundColor == null
            ? t.cardGradient
            : LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  safeBackgroundColor,
                  safeBackgroundColor.withValues(alpha: 0.94),
                ],
              ));

    final smoothBorderColor = borderColor ??
        (isDark
            ? Colors.white.withValues(alpha: 0.08)
            : Colors.black.withValues(alpha: 0.06));

    return Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: isDark
            ? [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.24),
                  blurRadius: 18,
                  offset: const Offset(0, 6),
                ),
              ]
            : [
                BoxShadow(
                  color: const Color(0xFF3E104D).withValues(alpha: 0.05),
                  blurRadius: 20,
                  offset: const Offset(0, 6),
                ),
              ],
      ),
      child: ClipRRect(
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: Material(
          color: Colors.transparent,
          child: Ink(
            decoration: BoxDecoration(
              gradient: effectiveGradient,
              borderRadius: radius,
              border: Border.all(
                color: smoothBorderColor,
                width: 0.85,
              ),
            ),
            child: onTap == null
                ? Padding(padding: padding, child: child)
                : InkWell(
                    onTap: onTap,
                    borderRadius: radius,
                    child: Padding(padding: padding, child: child),
                  ),
          ),
        ),
      ),
    );
  }
}
