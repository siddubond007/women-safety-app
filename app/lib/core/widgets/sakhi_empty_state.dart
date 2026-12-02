import 'package:flutter/material.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_extension.dart';
import 'sakhi_buttons.dart';

class SakhiEmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;
  final String? illustrationAsset;

  const SakhiEmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
    this.illustrationAsset,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    return Center(
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.symmetric(vertical: 8),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 26),
        decoration: BoxDecoration(
          color: t.surface,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: t.borderSubtle),
          boxShadow: [
            BoxShadow(
              color: t.primary.withValues(alpha: 0.06),
              blurRadius: 16,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (illustrationAsset != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: Image.asset(
                  illustrationAsset!,
                  height: 132,
                  fit: BoxFit.contain,
                  filterQuality: FilterQuality.medium,
                  errorBuilder: (_, _, _) => Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: t.surfaceTint,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(icon, size: 32, color: t.primary),
                  ),
                ),
              )
            else
              Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: t.surfaceTint,
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, size: 32, color: t.primary),
              ),
            const SizedBox(height: 14),
            Text(
              title,
              style: AppTypography.sectionTitle.copyWith(
                fontSize: 17,
                color: t.textPrimary,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6),
            Text(
              message,
              style: AppTypography.subtitle.copyWith(
                fontSize: 13,
                height: 1.4,
                color: t.textSecondary,
              ),
              textAlign: TextAlign.center,
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: SakhiPillButton(
                  label: actionLabel!,
                  onPressed: onAction,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
