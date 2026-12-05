import 'package:flutter/material.dart';

import '../../../core/assets/app_assets.dart';
import '../../../core/config/sakhi_visual_config_service.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/sakhi_visual_asset_image.dart';

class GreetingBannerCard extends StatelessWidget {
  final String userName;
  final VoidCallback? onTap;

  const GreetingBannerCard({super.key, required this.userName, this.onTap});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final radius = BorderRadius.circular(22);

    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final visual = SakhiVisualConfigService.instance.config;
        final badgeText = visual.homePage.communityBadgeText;
        final headline = visual.resolveGreetingHeadline(userName);
        final subtitle = visual.greetingSubtitle;
        final customBannerUrl = visual.heroBannerUrl.trim();

        return Container(
          decoration: BoxDecoration(
            borderRadius: radius,
            boxShadow: isDark
                ? [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.34),
                      blurRadius: 22,
                      offset: const Offset(0, 8),
                    ),
                  ]
                : [
                    BoxShadow(
                      color: const Color(0xFF3E104D).withValues(alpha: 0.14),
                      blurRadius: 24,
                      offset: const Offset(0, 10),
                    ),
                  ],
          ),
          child: ClipRRect(
            borderRadius: radius,
            clipBehavior: Clip.antiAlias,
            child: Material(
              color: const Color(0xFF230E30),
              child: InkWell(
                onTap: onTap,
                borderRadius: radius,
                child: AspectRatio(
                  aspectRatio: 2.08,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      // Full-bleed high-DPI (3x) Home Hero Banner with high filter quality
                      if (customBannerUrl.isNotEmpty)
                        SakhiVisualAssetImage(
                          key: const Key('home-hero-custom-banner'),
                          remoteUrl: customBannerUrl,
                          fallbackAsset: AppAssets.homeHeroBanner,
                          fit: BoxFit.cover,
                          alignment: Alignment.centerRight,
                        )
                      else
                        Image.asset(
                          key: const Key('home-hero-animated-woman'),
                          AppAssets.homeHeroBanner,
                          fit: BoxFit.cover,
                          alignment: Alignment.centerRight,
                          filterQuality: FilterQuality.high,
                          gaplessPlayback: true,
                        ),

                      // Subtle left-to-right gradient scrim for WCAG AAA text legibility
                      DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.centerLeft,
                            end: Alignment.centerRight,
                            colors: [
                              const Color(0xFF1A0926).withValues(alpha: 0.92),
                              const Color(0xFF281038).withValues(alpha: 0.78),
                              const Color(0xFF281038).withValues(alpha: 0.22),
                              Colors.transparent,
                            ],
                            stops: const [0.0, 0.42, 0.68, 1.0],
                          ),
                        ),
                      ),

                      // Clean anti-aliased inner hairline border
                      IgnorePointer(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: radius,
                            border: Border.all(
                              color: Colors.white.withValues(alpha: 0.12),
                              width: 0.9,
                            ),
                          ),
                        ),
                      ),

                      Padding(
                        padding: const EdgeInsets.fromLTRB(18, 16, 138, 16),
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
                                color: Colors.white.withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: Colors.white.withValues(alpha: 0.22),
                                  width: 0.85,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.groups_rounded,
                                    size: 13,
                                    color: Color(0xFFF6C2E5),
                                  ),
                                  const SizedBox(width: 5),
                                  Flexible(
                                    child: Text(
                                      badgeText,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 0.55,
                                        color: Color(0xFFFCE7F5),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 9),
                            Text(
                              headline,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: AppTypography.heroTitle.copyWith(
                                fontSize: 21,
                                height: 1.16,
                                letterSpacing: -0.35,
                                color: Colors.white,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              subtitle,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: AppTypography.subtitle.copyWith(
                                color: const Color(0xFFEBD9F2),
                                fontSize: 12.2,
                                height: 1.32,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
