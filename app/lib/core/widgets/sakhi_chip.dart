import 'package:flutter/material.dart';
import '../theme/app_spacing.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_extension.dart';

/// Filter chip, hashtag chip, or interest chip matching Screens 2, 6, and 7.
class SakhiChip extends StatelessWidget {
  final String label;
  final bool isSelected;
  final bool isOutlinedAction;
  final VoidCallback? onTap;
  final VoidCallback? onDelete;

  const SakhiChip({
    super.key,
    required this.label,
    this.isSelected = false,
    this.isOutlinedAction = false,
    this.onTap,
    this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isSelected
        ? t.primary
        : isOutlinedAction
            ? t.surface
            : t.surfaceTint;
    final textColor = isSelected
        ? (isDark ? const Color(0xFF1A0920) : Colors.white)
        : t.primary;

    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
          border: Border.all(
            color: isSelected
                ? t.primary
                : isOutlinedAction
                    ? t.primary.withValues(alpha: 0.35)
                    : t.borderSubtle,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: AppTypography.chipLabel.copyWith(color: textColor),
            ),
            if (onDelete != null) ...[
              const SizedBox(width: 6),
              GestureDetector(
                onTap: onDelete,
                child: Icon(
                  Icons.close_rounded,
                  size: 14,
                  color: textColor.withValues(alpha: 0.8),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
