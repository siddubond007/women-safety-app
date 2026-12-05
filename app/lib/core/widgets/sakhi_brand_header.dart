import 'package:flutter/material.dart';

import '../config/sakhi_visual_config_service.dart';
import '../constants/app_assets.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_extension.dart';
import 'sakhi_visual_asset_image.dart';

/// Reusable Sakhi branding header supporting the RR/custom logo or shield emblem.
class SakhiBrandHeader extends StatelessWidget {
  final String title;
  final bool useShieldEmblem;
  final bool showLogo;
  final List<Widget>? actions;
  final VoidCallback? onTitleTap;
  final bool showTitleDropdown;

  const SakhiBrandHeader({
    super.key,
    required this.title,
    this.useShieldEmblem = false,
    this.showLogo = true,
    this.actions,
    this.onTitleTap,
    this.showTitleDropdown = false,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final visual = SakhiVisualConfigService.instance.config;
        final remoteUrl = useShieldEmblem ? visual.shieldLogoUrl : visual.logoUrl;
        final fallbackAsset = useShieldEmblem
            ? (isDark ? AppAssets.rrLogoDark : AppAssets.sakhiShieldLogo)
            : (isDark ? AppAssets.rrLogoDark : AppAssets.rrLogo);

        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
          child: Row(
            children: [
              if (showLogo) ...[
                SakhiVisualAssetImage(
                  remoteUrl: remoteUrl,
                  fallbackAsset: fallbackAsset,
                  width: useShieldEmblem ? 30 : 38,
                  height: useShieldEmblem ? 30 : 38,
                  fit: BoxFit.contain,
                  fallbackBuilder: (_) => Icon(
                    useShieldEmblem ? Icons.shield_rounded : Icons.spa_rounded,
                    color: t.primary,
                    size: 28,
                  ),
                ),
                if (title.trim().isNotEmpty) const SizedBox(width: 10),
              ],
              if (title.trim().isNotEmpty)
                GestureDetector(
                  onTap: onTitleTap,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        title,
                        style: AppTypography.appBarTitle.copyWith(
                          color: t.textPrimary,
                        ),
                      ),
                      if (showTitleDropdown) ...[
                        const SizedBox(width: 4),
                        Icon(
                          Icons.keyboard_arrow_down_rounded,
                          color: t.textPrimary,
                          size: 22,
                        ),
                      ],
                    ],
                  ),
                ),
              const Spacer(),
              ...?actions,
            ],
          ),
        );
      },
    );
  }
}
