import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../config/sakhi_visual_config_service.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_controller.dart';
import '../theme/sakhi_theme_extension.dart';
import 'sakhi_card.dart';

/// Persistent 3-mode Appearance / Theme switcher (Light, Dark, System)
/// rendered in Settings for instant app-wide theme switching without restart.
class SakhiThemeSelectorCard extends StatelessWidget {
  const SakhiThemeSelectorCard({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final controller = SakhiThemeController.instance;
    final visualService = SakhiVisualConfigService.instance;

    return ListenableBuilder(
      listenable: Listenable.merge([controller, visualService]),
      builder: (context, _) {
        final fallback = visualService.config.defaultThemeMode;
        final activeMode = controller.effectiveThemeMode(fallback);

        Widget buildOption({
          required Key key,
          required ThemeMode mode,
          required IconData icon,
          required String label,
        }) {
          final selected = activeMode == mode;
          return Expanded(
            child: GestureDetector(
              key: key,
              behavior: HitTestBehavior.opaque,
              onTap: () {
                HapticFeedback.selectionClick();
                controller.setThemeMode(mode);
              },
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                curve: Curves.easeOutCubic,
                padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
                decoration: BoxDecoration(
                  color: selected ? t.primary : Colors.transparent,
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: selected
                      ? [
                          BoxShadow(
                            color: t.primary.withValues(alpha: isDark ? 0.28 : 0.22),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ]
                      : null,
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      icon,
                      size: 16,
                      color: selected
                          ? (isDark ? const Color(0xFF1A0920) : Colors.white)
                          : t.textSecondary,
                    ),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                          color: selected
                              ? (isDark ? const Color(0xFF1A0920) : Colors.white)
                              : t.textSecondary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }

        return SakhiCard(
          key: const Key('settings-theme-selector-card'),
          padding: const EdgeInsets.all(15),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: t.surfaceTint,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(
                      isDark ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
                      color: t.primary,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Appearance & Theme',
                          style: AppTypography.cardTitle.copyWith(
                            fontSize: 14.5,
                            color: t.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Choose Light, Dark, or follow your device System setting',
                          style: AppTypography.subtitle.copyWith(
                            color: t.textMuted,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: isDark ? t.surface : t.surfaceTint,
                  borderRadius: BorderRadius.circular(15),
                  border: Border.all(
                    color: t.borderSubtle,
                    width: 0.85,
                  ),
                ),
                child: Row(
                  children: [
                    buildOption(
                      key: const Key('theme-mode-light'),
                      mode: ThemeMode.light,
                      icon: Icons.wb_sunny_rounded,
                      label: 'Light',
                    ),
                    const SizedBox(width: 4),
                    buildOption(
                      key: const Key('theme-mode-dark'),
                      mode: ThemeMode.dark,
                      icon: Icons.nights_stay_rounded,
                      label: 'Dark',
                    ),
                    const SizedBox(width: 4),
                    buildOption(
                      key: const Key('theme-mode-system'),
                      mode: ThemeMode.system,
                      icon: Icons.brightness_auto_rounded,
                      label: 'System',
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
