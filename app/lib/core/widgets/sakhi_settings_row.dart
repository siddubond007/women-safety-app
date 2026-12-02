import 'package:flutter/material.dart';
import '../theme/app_spacing.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_extension.dart';
import 'sakhi_card.dart';

/// Reusable settings row card used in Privacy (8), Notifications (9),
/// Account & Security (11), and More Options Menu (12).
class SakhiSettingsRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;
  final Color? iconColor;
  final Color? iconBgColor;
  final bool useCardContainer;

  const SakhiSettingsRow({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.trailing,
    this.onTap,
    this.iconColor,
    this.iconBgColor,
    this.useCardContainer = true,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final rowContent = Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            color: iconBgColor ?? t.surfaceTint,
            borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
          ),
          child: Icon(
            icon,
            color: iconColor ?? t.primary,
            size: 21,
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTypography.cardTitle.copyWith(
                  fontSize: 14.5,
                  color: t.textPrimary,
                ),
              ),
              if (subtitle != null && subtitle!.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(
                  subtitle!,
                  style: AppTypography.subtitle.copyWith(color: t.textMuted),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(width: 8),
        trailing ??
            Icon(
              Icons.chevron_right_rounded,
              color: t.textMuted,
              size: 22,
            ),
      ],
    );

    if (!useCardContainer) {
      return InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: rowContent,
        ),
      );
    }

    return SakhiCard(
      onTap: onTap,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: rowContent,
    );
  }
}
