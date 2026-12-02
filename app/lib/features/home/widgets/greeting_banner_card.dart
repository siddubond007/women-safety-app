import 'package:flutter/material.dart';

import '../../../core/config/sakhi_visual_config_service.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/sakhi_theme_extension.dart';
import '../../../core/widgets/sakhi_visual_asset_image.dart';
import '../../../core/widgets/sakhi_wellness_illustrations.dart';

class GreetingBannerCard extends StatelessWidget {
  final String userName;
  final VoidCallback? onTap;

  const GreetingBannerCard({super.key, required this.userName, this.onTap});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final t = context.sakhiTheme;
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final visual = SakhiVisualConfigService.instance.config;
        final badgeText = visual.homePage.communityBadgeText;
        final headline = visual.resolveGreetingHeadline(userName);
        final subtitle = visual.greetingSubtitle;
        final customBannerUrl = visual.heroBannerUrl.trim();

        return GestureDetector(
          onTap: onTap,
          child: Container(
            height: 164,
            decoration: BoxDecoration(
              gradient: isDark
                  ? const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Color(0xFF2E1838),
                        Color(0xFF391D46),
                        Color(0xFF281632),
                      ],
                      stops: [0.0, 0.52, 1.0],
                    )
                  : const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Color(0xF8FFEBF5),
                        Color(0xF4F2DDFA),
                        Color(0xF8FFF5FB),
                      ],
                      stops: [0.0, 0.52, 1.0],
                    ),
              borderRadius: BorderRadius.circular(26),
              border: Border.all(
                color: isDark
                    ? t.borderSubtle
                    : Colors.white.withValues(alpha: 0.96),
                width: 1.6,
              ),
              boxShadow: isDark
                  ? [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.35),
                        blurRadius: 20,
                        offset: const Offset(0, 8),
                      ),
                    ]
                  : [
                      BoxShadow(
                        color: t.primary.withValues(alpha: 0.10),
                        blurRadius: 24,
                        offset: const Offset(0, 10),
                      ),
                      BoxShadow(
                        color: Colors.white.withValues(alpha: 0.92),
                        blurRadius: 2,
                        offset: const Offset(0, -1),
                      ),
                    ],
            ),
            clipBehavior: Clip.antiAlias,
            child: Stack(
              children: [
                Positioned(
                  left: -24,
                  top: -32,
                  child: IgnorePointer(
                    child: Container(
                      width: 160,
                      height: 110,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: [
                            Colors.white.withValues(alpha: 0.76),
                            Colors.white.withValues(alpha: 0.0),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                Positioned(
                  right: 2,
                  top: 4,
                  bottom: 0,
                  width: 150,
                  child: Align(
                    alignment: Alignment.bottomRight,
                    child: customBannerUrl.isNotEmpty
                        ? ClipRRect(
                            borderRadius: const BorderRadius.only(
                              topLeft: Radius.circular(18),
                            ),
                            child: SakhiVisualAssetImage(
                              key: const Key('home-hero-custom-banner'),
                              remoteUrl: customBannerUrl,
                              width: 146,
                              height: 156,
                              fit: BoxFit.cover,
                              fallbackBuilder: (_) =>
                                  const SakhiAnimatedHomeHeroWoman(
                                    key: Key('home-hero-animated-woman'),
                                    width: 146,
                                    height: 156,
                                  ),
                            ),
                          )
                        : const SakhiAnimatedHomeHeroWoman(
                            key: Key('home-hero-animated-woman'),
                            width: 146,
                            height: 156,
                          ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 14, 146, 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4.5,
                        ),
                        decoration: BoxDecoration(
                          color: isDark
                              ? t.surface.withValues(alpha: 0.9)
                              : Colors.white.withValues(alpha: 0.92),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: isDark ? t.borderSubtle : Colors.white,
                            width: 1.2,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: t.primary.withValues(alpha: 0.06),
                              blurRadius: 8,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.groups_rounded,
                              size: 13,
                              color: t.primary,
                            ),
                            const SizedBox(width: 5),
                            Flexible(
                              child: Text(
                                badgeText,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 9.5,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.5,
                                  color: t.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        headline,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.heroTitle.copyWith(
                          fontSize: 20.5,
                          height: 1.18,
                          letterSpacing: -0.35,
                          color: t.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        subtitle,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.subtitle.copyWith(
                          color: t.textSecondary.withValues(alpha: 0.96),
                          fontSize: 12.5,
                          height: 1.32,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
