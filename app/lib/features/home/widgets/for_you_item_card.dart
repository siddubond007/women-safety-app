import 'package:flutter/material.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/sakhi_theme_extension.dart';
import '../../../core/widgets/sakhi_botanical_flower.dart';

class ForYouItemCard extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final Color iconBgColor;
  final String title;
  final String subtitle;
  final String? badgeText;
  final SakhiFlowerType flowerType;
  final VoidCallback onTap;

  const ForYouItemCard({
    super.key,
    required this.icon,
    required this.iconColor,
    required this.iconBgColor,
    required this.title,
    required this.subtitle,
    this.badgeText,
    this.flowerType = SakhiFlowerType.cherryBlossom,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final t = context.sakhiTheme;
    final radius = BorderRadius.circular(18);
    final effectiveAccent = isDark
        ? Color.lerp(iconColor, Colors.white, 0.28) ?? iconColor
        : iconColor;

    return Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: isDark
            ? [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.24),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ]
            : [
                BoxShadow(
                  color: const Color(0xFF3E104D).withValues(alpha: 0.05),
                  blurRadius: 18,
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
              borderRadius: radius,
              gradient: isDark
                  ? t.cardGradient
                  : LinearGradient(
                      begin: const Alignment(-0.9, -1.0),
                      end: const Alignment(0.9, 1.0),
                      colors: [
                        Colors.white,
                        const Color(0xFFFEFAFD),
                        iconBgColor.withValues(alpha: 0.28),
                      ],
                      stops: const [0.0, 0.65, 1.0],
                    ),
              border: Border.all(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.08)
                    : Colors.black.withValues(alpha: 0.06),
                width: 0.85,
              ),
            ),
            child: InkWell(
              onTap: onTap,
              borderRadius: radius,
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      width: 4.5,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            effectiveAccent.withValues(alpha: 0.95),
                            effectiveAccent.withValues(alpha: 0.55),
                          ],
                        ),
                      ),
                    ),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 13,
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 44,
                              height: 44,
                              decoration: BoxDecoration(
                                color: isDark
                                    ? effectiveAccent.withValues(alpha: 0.16)
                                    : iconBgColor,
                                borderRadius: BorderRadius.circular(
                                  AppSpacing.radiusMd,
                                ),
                                border: Border.all(
                                  color: isDark
                                      ? effectiveAccent.withValues(alpha: 0.26)
                                      : Colors.black.withValues(alpha: 0.04),
                                  width: 0.85,
                                ),
                              ),
                              child: Icon(icon, color: effectiveAccent, size: 22),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Row(
                                    children: [
                                      Flexible(
                                        child: Text(
                                          title,
                                          style: AppTypography.cardTitle.copyWith(
                                            fontSize: 14.5,
                                            fontWeight: FontWeight.w700,
                                            color: t.textPrimary,
                                          ),
                                        ),
                                      ),
                                      if (badgeText != null) ...[
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 8,
                                            vertical: 2.5,
                                          ),
                                          decoration: BoxDecoration(
                                            color: isDark
                                                ? effectiveAccent.withValues(
                                                    alpha: 0.18,
                                                  )
                                                : iconBgColor.withValues(
                                                    alpha: 0.9,
                                                  ),
                                            borderRadius:
                                                BorderRadius.circular(10),
                                            border: Border.all(
                                              color: isDark
                                                  ? effectiveAccent.withValues(
                                                      alpha: 0.34,
                                                    )
                                                  : effectiveAccent.withValues(
                                                      alpha: 0.18,
                                                    ),
                                              width: 0.8,
                                            ),
                                          ),
                                          child: Text(
                                            badgeText!,
                                            style: TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w800,
                                              color: isDark
                                                  ? t.textPrimary
                                                  : iconColor,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    subtitle,
                                    style: AppTypography.subtitle.copyWith(
                                      fontSize: 12,
                                      color: t.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Icon(
                              Icons.chevron_right_rounded,
                              color: t.textMuted,
                              size: 22,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
