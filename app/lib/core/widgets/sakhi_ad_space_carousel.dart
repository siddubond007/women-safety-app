import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../config/sakhi_visual_config_service.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_extension.dart';
import 'sakhi_visual_asset_image.dart';

/// Renders one or more Admin-managed promotional Ad cards for a specific
/// [placement] (`login_bottom`, `home_banner`, `explore_feed`, `community_feed`).
/// Renders zero height when no enabled ads exist for that placement.
class SakhiAdSpaceCarousel extends StatefulWidget {
  final String placement;
  final EdgeInsetsGeometry padding;

  const SakhiAdSpaceCarousel({
    super.key,
    required this.placement,
    this.padding = EdgeInsets.zero,
  });

  @override
  State<SakhiAdSpaceCarousel> createState() => _SakhiAdSpaceCarouselState();
}

class _SakhiAdSpaceCarouselState extends State<SakhiAdSpaceCarousel> {
  final PageController _pageController = PageController();
  int _activeIndex = 0;

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _handleAdTap(BuildContext context, SakhiRuntimeAdSpace ad) async {
    final target = ad.ctaUrl.trim();
    if (target.isEmpty) return;
    if (target.startsWith('/')) {
      try {
        await Navigator.of(context).pushNamed(target);
      } catch (_) {}
      return;
    }
    if (target.startsWith('https://')) {
      final uri = Uri.tryParse(target);
      if (uri != null) {
        unawaited(
          launchUrl(uri, mode: LaunchMode.externalApplication).catchError((_) => false),
        );
      }
    }
  }

  Widget _buildAdCard(BuildContext context, SakhiRuntimeAdSpace ad) {
    final t = context.sakhiTheme;
    final hasImage = ad.imageUrl.trim().isNotEmpty;

    return Material(
      color: t.surface,
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        key: Key('sakhi-ad-card-${ad.id}'),
        borderRadius: BorderRadius.circular(20),
        onTap: ad.ctaUrl.trim().isEmpty ? null : () => _handleAdTap(context, ad),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: t.borderSubtle, width: 1.2),
            boxShadow: [
              BoxShadow(
                color: t.primary.withValues(alpha: 0.06),
                blurRadius: 14,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          clipBehavior: Clip.antiAlias,
          child: Row(
            children: [
              if (hasImage)
                SizedBox(
                  width: 96,
                  height: 130,
                  child: SakhiVisualAssetImage(
                    remoteUrl: ad.imageUrl,
                    width: 96,
                    height: 130,
                    fit: BoxFit.cover,
                    fallbackBuilder: (_) => Container(
                      color: t.surfaceTint,
                      alignment: Alignment.center,
                      child: Icon(Icons.campaign_rounded, color: t.primary),
                    ),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (ad.badgeText.trim().isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: t.primary.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            ad.badgeText.toUpperCase(),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.5,
                              color: t.primary,
                            ),
                          ),
                        ),
                      const SizedBox(height: 4),
                      Text(
                        ad.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cardTitle.copyWith(
                          color: t.textPrimary,
                          fontSize: 14.5,
                        ),
                      ),
                      if (ad.subtitle.trim().isNotEmpty) ...[
                        const SizedBox(height: 3),
                        Text(
                          ad.subtitle,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.subtitle.copyWith(
                            color: t.textSecondary,
                            fontSize: 12,
                            height: 1.25,
                          ),
                        ),
                      ],
                      if (ad.ctaLabel.trim().isNotEmpty &&
                          ad.ctaUrl.trim().isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              ad.ctaLabel,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: t.primary,
                              ),
                            ),
                            const SizedBox(width: 2),
                            Icon(
                              Icons.arrow_forward_rounded,
                              size: 13,
                              color: t.primary,
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final ads = SakhiVisualConfigService.instance.config
            .activeAdsForPlacement(widget.placement);
        if (ads.isEmpty) {
          return const SizedBox.shrink();
        }
        final t = context.sakhiTheme;
        if (ads.length == 1) {
          return Padding(
            key: Key('sakhi-ad-space-${widget.placement}'),
            padding: widget.padding,
            child: _buildAdCard(context, ads.first),
          );
        }

        final safeIndex = _activeIndex.clamp(0, ads.length - 1);
        return Padding(
          key: Key('sakhi-ad-space-${widget.placement}'),
          padding: widget.padding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                height: 132,
                child: PageView.builder(
                  controller: _pageController,
                  itemCount: ads.length,
                  onPageChanged: (index) {
                    if (mounted) setState(() => _activeIndex = index);
                  },
                  itemBuilder: (ctx, idx) => Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: _buildAdCard(ctx, ads[idx]),
                  ),
                ),
              ),
              const SizedBox(height: 7),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(ads.length, (idx) {
                  final active = idx == safeIndex;
                  return AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: active ? 16 : 6,
                    height: 6,
                    decoration: BoxDecoration(
                      color: active ? t.primary : t.borderSubtle,
                      borderRadius: BorderRadius.circular(999),
                    ),
                  );
                }),
              ),
            ],
          ),
        );
      },
    );
  }
}
