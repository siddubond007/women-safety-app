import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/assets/app_assets.dart';
import '../../core/config/sakhi_visual_config_service.dart';
import '../../core/theme/sakhi_design_system.dart';
import '../../core/widgets/sakhi_visual_asset_image.dart';
import '../../shared/widgets/sakhi_action_button.dart';
import '../../shared/widgets/sakhi_brand_logo.dart';
import '../../shared/widgets/sakhi_page_indicator.dart';

class SakhiOnboardingScreen extends StatefulWidget {
  const SakhiOnboardingScreen({super.key, required this.onGetStarted});

  /// Inject the destination from the app shell; no auth route exists yet.
  final VoidCallback onGetStarted;

  @override
  State<SakhiOnboardingScreen> createState() => _SakhiOnboardingScreenState();
}

class _SakhiOnboardingScreenState extends State<SakhiOnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  static const List<_OnboardingSlide> _slides = [
    _OnboardingSlide(
      artworkPath: AppAssets.onboardingWelcome,
      title: 'A Safer, Brighter\nTomorrow for Every Woman',
      description: 'Safety • Community • Wellness • Opportunities',
      alignment: Alignment(0, -0.02),
    ),
    _OnboardingSlide(
      artworkPath: AppAssets.onboardingSafety,
      title: 'Safety That Starts\nWith You',
      description: 'Explore practical guidance and support designed to help you feel more prepared and confident.',
      category: 'SAFETY & GUIDANCE',
      alignment: Alignment(0, -0.02),
    ),
    _OnboardingSlide(
      artworkPath: AppAssets.onboardingCommunity,
      title: 'Stronger, Together',
      description: 'A welcoming vision for wellbeing, community support, and new opportunities for every woman.',
      category: 'COMMUNITY & WELLBEING',
      alignment: Alignment(0, -0.02),
    ),
  ];

  List<_OnboardingSlide> _resolvedSlides() {
    final remoteSlides = SakhiVisualConfigService
        .instance
        .config
        .onboardingSlides
        .where((s) => s.visible)
        .toList(growable: false);
    if (remoteSlides.isEmpty) {
      return _slides;
    }
    return List<_OnboardingSlide>.generate(remoteSlides.length, (i) {
      final remote = remoteSlides[i];
      final fallback = _slides[i.clamp(0, _slides.length - 1)];
      return _OnboardingSlide(
        artworkPath: fallback.artworkPath,
        remoteImageUrl: remote.imageUrl,
        title: remote.title.isNotEmpty ? remote.title : fallback.title,
        description:
            remote.subtitle.isNotEmpty ? remote.subtitle : fallback.description,
        category: fallback.category,
        alignment: fallback.alignment,
      );
    });
  }

  void _goToPage(int page, int total) {
    if (!mounted ||
        !_pageController.hasClients ||
        page < 0 ||
        page >= total ||
        page == _currentPage) {
      return;
    }
    _pageController.animateToPage(
      page,
      duration: const Duration(milliseconds: 360),
      curve: Curves.easeInOutCubic,
    );
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final activeSlides = _resolvedSlides();
        final total = activeSlides.length;
        return PopScope<Object?>(
          canPop: _currentPage == 0,
          onPopInvokedWithResult: (didPop, result) {
            if (!didPop && _currentPage > 0) {
              _goToPage(_currentPage - 1, total);
            }
          },
          child: AnnotatedRegion<SystemUiOverlayStyle>(
            value: const SystemUiOverlayStyle(
              statusBarColor: Colors.transparent,
              statusBarIconBrightness: Brightness.dark,
              systemNavigationBarColor: Colors.transparent,
              systemNavigationBarDividerColor: Colors.transparent,
              systemNavigationBarIconBrightness: Brightness.dark,
            ),
            child: Scaffold(
              backgroundColor: SakhiColors.blush,
              body: PageView.builder(
                key: const Key('sakhi-onboarding-page-view'),
                controller: _pageController,
                itemCount: total,
                physics: const BouncingScrollPhysics(),
                onPageChanged: (page) {
                  if (mounted) setState(() => _currentPage = page);
                },
                itemBuilder: (context, index) => _SakhiOnboardingPage(
                  slide: activeSlides[index],
                  pageIndex: index,
                  totalPages: total,
                  onSkip: () => _goToPage(total - 1, total),
                  onNext: () => _goToPage(index + 1, total),
                  onPageSelected: (target) => _goToPage(target, total),
                  onGetStarted: widget.onGetStarted,
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _OnboardingSlide {
  const _OnboardingSlide({
    required this.artworkPath,
    required this.title,
    required this.description,
    required this.alignment,
    this.remoteImageUrl = '',
    this.category,
  });

  final String artworkPath;
  final String remoteImageUrl;
  final String title;
  final String description;
  final Alignment alignment;
  final String? category;
}

class _SakhiOnboardingPage extends StatelessWidget {
  const _SakhiOnboardingPage({
    required this.slide,
    required this.pageIndex,
    required this.totalPages,
    required this.onSkip,
    required this.onNext,
    required this.onPageSelected,
    required this.onGetStarted,
  });

  final _OnboardingSlide slide;
  final int pageIndex;
  final int totalPages;
  final VoidCallback onSkip;
  final VoidCallback onNext;
  final ValueChanged<int> onPageSelected;
  final VoidCallback onGetStarted;

  @override
  Widget build(BuildContext context) {
    final isLastPage = pageIndex == totalPages - 1;
    final isSafetyPage = pageIndex == 1;
    final size = MediaQuery.sizeOf(context);
    final shortScreen = size.height < 740;
    final titleStyle = SakhiTypography.onboardingTitle.copyWith(
      fontSize: size.width < 360 ? 24 : (size.width < 400 ? 26 : 29),
    );
    final descriptionStyle = pageIndex == 0
        ? SakhiTypography.body
        : SakhiTypography.body.copyWith(
            color: SakhiColors.plum.withValues(alpha: 0.88),
            fontWeight: FontWeight.w600,
          );

    return Stack(
      fit: StackFit.expand,
      children: [
        Positioned.fill(
          child: SakhiVisualAssetImage(
            key: Key('onboarding-artwork-$pageIndex'),
            remoteUrl: slide.remoteImageUrl,
            fallbackAsset: slide.artworkPath,
            fit: BoxFit.cover,
            alignment: slide.alignment,
          ),
        ),
        const Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                stops: [0.0, 0.42, 0.62, 0.82, 1.0],
                colors: [
                  Color(0x00FFF5FA),
                  Color(0x00FFF5FA),
                  Color(0x08FFF4F7),
                  Color(0x25FFF4F7),
                  Color(0x45FFF4F7),
                ],
              ),
            ),
          ),
        ),
        if (pageIndex > 0)
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            height: size.height * (shortScreen ? 0.50 : 0.46),
            child: const IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    stops: [0.0, 0.30, 1.0],
                    colors: [
                      Color(0x00FFF5FA),
                      Color(0x82FFF5FA),
                      Color(0xE8FFF5FA),
                    ],
                  ),
                ),
              ),
            ),
          ),
        if (isSafetyPage) ...[
          Positioned(
            top: size.height * (shortScreen ? 0.28 : 0.26),
            left: size.width * 0.02,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: size.width * (shortScreen ? 0.39 : 0.36),
              ),
              child: const _SafetyFeatureCallout(
                semanticsKey: Key('safety-callout-emergency-sos'),
                label: 'Emergency SOS',
                icon: Icons.phone_in_talk_rounded,
                accent: SakhiColors.pinkAccent,
                semanticsLabel: 'Emergency SOS introductory feature',
              ),
            ),
          ),
          Positioned(
            top: size.height * (shortScreen ? 0.23 : 0.19),
            right: size.width * 0.02,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: size.width * (shortScreen ? 0.39 : 0.36),
              ),
              child: const _SafetyFeatureCallout(
                semanticsKey: Key('safety-visual-cue'),
                label: 'Trusted Contacts',
                icon: Icons.people_alt_rounded,
                accent: SakhiColors.purple,
                semanticsLabel: 'Trusted Contacts introductory feature',
              ),
            ),
          ),
          Positioned(
            top: size.height * (shortScreen ? 0.39 : 0.44),
            left: size.width * 0.02,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: size.width * (shortScreen ? 0.39 : 0.36),
              ),
              child: const _SafetyFeatureCallout(
                semanticsKey: Key('safety-callout-find-nearby-help'),
                label: 'Find Nearby Help',
                icon: Icons.location_on_rounded,
                accent: SakhiColors.purple,
                semanticsLabel: 'Find Nearby Help introductory feature',
              ),
            ),
          ),
          Positioned(
            top: size.height * (shortScreen ? 0.37 : 0.39),
            right: size.width * 0.02,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: size.width * (shortScreen ? 0.39 : 0.36),
              ),
              child: const _SafetyFeatureCallout(
                semanticsKey: Key('safety-callout-report-concern'),
                label: 'Report a Concern',
                icon: Icons.chat_bubble_outline_rounded,
                accent: SakhiColors.pinkAccent,
                semanticsLabel: 'Report a Concern introductory feature',
              ),
            ),
          ),
        ],
        SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              SakhiSpacing.lg,
              SakhiSpacing.xs,
              SakhiSpacing.lg,
              shortScreen ? SakhiSpacing.xxs : SakhiSpacing.xs,
            ),
            child: Column(
              children: [
                Center(
                  child: SakhiBrandLogo(
                    width: shortScreen ? 126 : 142,
                    height: shortScreen ? 91 : 116,
                  ),
                ),
                Spacer(flex: shortScreen ? 2 : 4),
                if (slide.category != null) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: SakhiSpacing.md,
                      vertical: SakhiSpacing.xs,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.72),
                      borderRadius: BorderRadius.circular(SakhiRadii.pill),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.7),
                      ),
                    ),
                    child: Text(
                      slide.category!,
                      textAlign: TextAlign.center,
                      style: SakhiTypography.categoryLabel,
                    ),
                  ),
                  SizedBox(
                    height: shortScreen ? SakhiSpacing.sm : SakhiSpacing.md,
                  ),
                ],
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 560),
                  child: Text(
                    slide.title,
                    textAlign: TextAlign.center,
                    style: titleStyle,
                  ),
                ),
                const SizedBox(height: SakhiSpacing.sm),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 560),
                  child: Text(
                    slide.description,
                    textAlign: TextAlign.center,
                    style: descriptionStyle,
                  ),
                ),
                SizedBox(
                  height: shortScreen ? SakhiSpacing.sm : SakhiSpacing.md,
                ),
                SakhiPageIndicator(
                  currentPage: pageIndex,
                  count: totalPages,
                  onSelected: onPageSelected,
                ),
                const SizedBox(height: SakhiSpacing.xs),
                if (isLastPage)
                  SakhiPrimaryButton(
                    key: const Key('get-started-button'),
                    label: 'Get started',
                    onPressed: onGetStarted,
                    expand: true,
                  )
                else
                  Row(
                    children: [
                      TextButton(
                        key: const Key('skip-onboarding-button'),
                        onPressed: onSkip,
                        style: TextButton.styleFrom(
                          foregroundColor: SakhiColors.plum,
                          minimumSize: const Size(76, 54),
                          textStyle: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        child: const Text('Skip'),
                      ),
                      const Spacer(),
                      SizedBox(
                        width: size.width < 360 ? 132 : 150,
                        child: SakhiPrimaryButton(
                          key: const Key('next-onboarding-button'),
                          label: 'Next',
                          onPressed: onNext,
                          expand: true,
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// Decorative onboarding callout. It introduces a feature without implying
/// that an emergency service or external integration is already active.
class _SafetyFeatureCallout extends StatelessWidget {
  const _SafetyFeatureCallout({
    required this.semanticsKey,
    required this.label,
    required this.icon,
    required this.accent,
    required this.semanticsLabel,
  });

  final Key semanticsKey;
  final String label;
  final IconData icon;
  final Color accent;
  final String semanticsLabel;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      key: semanticsKey,
      container: true,
      label: semanticsLabel,
      child: ExcludeSemantics(
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: SakhiSpacing.xxs,
            vertical: SakhiSpacing.xxs,
          ),
          decoration: BoxDecoration(
            color: const Color(0xE8FFFBFD),
            borderRadius: BorderRadius.circular(SakhiRadii.pill),
            border: Border.all(color: Colors.white.withValues(alpha: 0.82)),
            boxShadow: [
              BoxShadow(
                color: SakhiColors.plum.withValues(alpha: 0.09),
                blurRadius: 12,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 27,
                height: 27,
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.13),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, size: 16, color: accent),
              ),
              const SizedBox(width: SakhiSpacing.xxs),
              Flexible(
                fit: FlexFit.loose,
                child: Text(
                  label,
                  maxLines: 2,
                  softWrap: true,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: SakhiColors.plum,
                    fontSize: 11,
                    height: 1.1,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
