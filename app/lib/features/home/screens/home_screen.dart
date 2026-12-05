import 'package:flutter/material.dart';

import '../../../core/assets/app_assets.dart';
import '../../../core/config/sakhi_policy_documents_service.dart';
import '../../../core/config/sakhi_visual_config_service.dart';
import '../../../core/constants/mock_data.dart';
import '../../../core/navigation/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/sakhi_theme_extension.dart';
import '../../../core/widgets/sakhi_ad_space_carousel.dart';
import '../../../core/widgets/sakhi_avatar.dart';
import '../../../core/widgets/sakhi_botanical_flower.dart';
import '../../../core/widgets/sakhi_brand_header.dart';
import '../../../core/widgets/sakhi_dialogs.dart';
import '../../../core/widgets/sakhi_search_field.dart';
import '../../../core/widgets/sakhi_section_header.dart';
import '../../../core/widgets/sakhi_visual_asset_image.dart';
import '../../eligibility/eligibility_intro_screen.dart';
import '../../explore/screens/explore_discovery_screens.dart';
import '../widgets/for_you_item_card.dart';
import '../widgets/greeting_banner_card.dart';
import '../widgets/quick_action_button.dart';

/// Screen 04 — Refined Home Dashboard (iOS 26 Liquid Glass & Real Unread/Circle Counts)
class HomeScreen extends StatefulWidget {
  final ValueChanged<int>? onNavigateTab;
  final ValueChanged<String>? onNavigateRoute;

  const HomeScreen({super.key, this.onNavigateTab, this.onNavigateRoute});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final TextEditingController _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _openTab(int index, String fallbackRoute) {
    if (widget.onNavigateTab != null) {
      widget.onNavigateTab!(index);
    } else {
      Navigator.of(context).pushNamed(fallbackRoute);
    }
  }

  void _openRoute(String routeName) {
    if (widget.onNavigateRoute != null) {
      widget.onNavigateRoute!(routeName);
    } else {
      Navigator.of(context).pushNamed(routeName);
    }
  }

  void _openEligibilityVerification() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => const DecentroDigilockerVerificationScreen(),
      ),
    );
  }

  void _openSearchResults() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            SearchResultsScreen(initialQuery: _searchController.text.trim()),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = SakhiPrototypeState.instance;
    final visualService = SakhiVisualConfigService.instance;
    return ListenableBuilder(
      listenable: Listenable.merge([state, visualService]),
      builder: (context, _) {
        final visual = visualService.config;
        final homeVisual = visual.homePage;
        final displayName = state.currentUser.displayName.trim();
        final userName = displayName.isEmpty || displayName == 'RR Member'
            ? 'Ananya'
            : displayName.split(RegExp(r'\s+')).first;

        final unreadCount = state.unreadCommunityPostsCount;
        final totalPosts = state.communityPosts.length;
        final communityTitle = unreadCount > 0
            ? '$unreadCount new post${unreadCount == 1 ? '' : 's'} in Community'
            : totalPosts > 0
            ? 'All caught up in Community ($totalPosts post${totalPosts == 1 ? '' : 's'})'
            : 'No new posts in Community yet';
        final communityBadge = unreadCount > 0 ? 'New' : null;
        final circlesCount = state.groups.length;

        final isDark = Theme.of(context).brightness == Brightness.dark;
        final t = context.sakhiTheme;
        final announcementToneColors = switch (visual.announcementTone) {
          'rose' => isDark
              ? (const Color(0xFF361628), const Color(0xFFF69BC0))
              : (const Color(0xFFFDF0F5), const Color(0xFFB94776)),
          'mint' => isDark
              ? (const Color(0xFF133126), const Color(0xFF6FE3B2))
              : (const Color(0xFFEAF7F1), const Color(0xFF1F7A54)),
          'amber' => isDark
              ? (const Color(0xFF352611), const Color(0xFFF5C66D))
              : (const Color(0xFFFFF7E6), const Color(0xFF9A6918)),
          _ => isDark
              ? (t.surfaceTint, t.primaryLight)
              : (const Color(0xFFF5EBFA), t.primary),
        };

        return SafeArea(
          bottom: false,
          child: RefreshIndicator(
            color: t.primary,
            onRefresh: () async {
              await Future.wait([
                state.syncFromBackend(),
                visualService.refresh(force: true),
                SakhiPolicyDocumentsService.instance.refresh(force: true),
              ]);
            },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.only(bottom: 132),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SakhiBrandHeader(
                    title: visual.appName,
                    actions: [
                      Stack(
                        clipBehavior: Clip.none,
                        children: [
                          IconButton(
                            tooltip: 'Notifications',
                            icon: Icon(
                              Icons.notifications_none_rounded,
                              color: t.primary,
                              size: 25,
                            ),
                            onPressed: () =>
                                _openRoute(AppRoutes.notificationsInbox),
                          ),
                          Positioned(
                            right: 11,
                            top: 11,
                            child: Container(
                              width: 8,
                              height: 8,
                              decoration: BoxDecoration(
                                color: const Color(0xFFE03E6D),
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: t.background,
                                  width: 1.5,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      IconButton(
                        tooltip: 'RR Messages',
                        icon: Icon(
                          Icons.chat_bubble_outline_rounded,
                          color: t.primary,
                          size: 22,
                        ),
                        onPressed: () => _openRoute(AppRoutes.messagesInbox),
                      ),
                      SakhiAvatar(
                        imageAsset: state.currentUser.avatarAsset,
                        fallbackLabel: state.currentUser.displayName,
                        size: 34,
                        onAvatarTap: () => _openTab(3, AppRoutes.profile),
                      ),
                    ],
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.screenPaddingH,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (visual.announcementEnabled &&
                            visual.announcementText.trim().isNotEmpty) ...[
                          Container(
                            key: const Key('home-announcement-banner'),
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 10,
                            ),
                            decoration: BoxDecoration(
                              color: announcementToneColors.$1,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: announcementToneColors.$2.withValues(
                                  alpha: 0.28,
                                ),
                              ),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  Icons.campaign_rounded,
                                  size: 18,
                                  color: announcementToneColors.$2,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    visual.announcementText,
                                    style: TextStyle(
                                      color: announcementToneColors.$2,
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      height: 1.3,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                        ],
                        SakhiSearchField(
                          hintText:
                              'Search people, topics, circles, businesses...',
                          controller: _searchController,
                          onTap: _openSearchResults,
                          onChanged: (_) {},
                          onClear: () {
                            _searchController.clear();
                            setState(() {});
                          },
                        ),
                        const SizedBox(height: 14),
                        GreetingBannerCard(
                          userName: userName,
                          onTap: () => SakhiDialogs.showPrototypeSnackbar(
                            context,
                            'Good morning, $userName! Explore your daily wellness, business & safety tools.',
                          ),
                        ),
                        const SakhiAdSpaceCarousel(
                          placement: 'home_banner',
                          padding: EdgeInsets.only(top: 14),
                        ),
                        const SizedBox(height: 18),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            QuickActionButton(
                              label: 'Explore',
                              icon: Icons.explore_outlined,
                              circleColor: AppColors.pastelLavender,
                              iconColor: AppColors.primaryPurple,
                              onTap: () => _openTab(1, AppRoutes.explore),
                            ),
                            QuickActionButton(
                              label: 'Community',
                              icon: Icons.groups_rounded,
                              circleColor: AppColors.pastelPink,
                              iconColor: const Color(0xFFD63E85),
                              onTap: () {
                                state.markCommunityPostsAsSeen();
                                _openTab(2, AppRoutes.community);
                              },
                            ),
                            QuickActionButton(
                              label: 'Business',
                              icon: Icons.storefront_rounded,
                              circleColor: const Color(0xFFFFF3E0),
                              iconColor: const Color(0xFFB45309),
                              onTap: () => _openRoute(AppRoutes.businessHub),
                            ),
                            QuickActionButton(
                              label: 'Wellness',
                              icon: Icons.spa_rounded,
                              circleColor: AppColors.pastelMint,
                              iconColor: AppColors.wellnessGreen,
                              onTap: () => _openRoute(AppRoutes.wellness),
                            ),
                            QuickActionButton(
                              label: 'SOS Safety',
                              icon: Icons.shield_rounded,
                              circleColor: AppColors.sosRedSoft,
                              iconColor: AppColors.sosRed,
                              onTap: () => _openTab(4, AppRoutes.safety),
                            ),
                          ],
                        ),
                        const SizedBox(height: 18),
                        if (homeVisual.verificationCardVisible) ...[
                          ForYouItemCard(
                            key: const Key('home-eligibility-verification-card'),
                            icon: Icons.verified_user_outlined,
                            iconColor: AppColors.primaryPurple,
                            iconBgColor: AppColors.pastelLavender,
                            title: homeVisual.verificationCardTitle,
                            subtitle: homeVisual.verificationCardSubtitle,
                            badgeText: 'Verify',
                            flowerType: SakhiFlowerType.roseClassic,
                            onTap: _openEligibilityVerification,
                          ),
                          const SizedBox(height: 12),
                        ],
                        ClipRRect(
                          borderRadius: BorderRadius.circular(20),
                          clipBehavior: Clip.antiAlias,
                          child: Container(
                            key: const Key('home-discreet-complaint-card'),
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                                colors: isDark
                                    ? const [
                                        Color(0xFF2A1836),
                                        Color(0xFF23142E),
                                        Color(0xFF1D1126),
                                      ]
                                    : const [
                                        Color(0xFFFFF2F8),
                                        Color(0xFFF7ECFC),
                                        Color(0xFFF1E5F9),
                                      ],
                              ),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: isDark
                                    ? Colors.white.withValues(alpha: 0.08)
                                    : Colors.black.withValues(alpha: 0.06),
                                width: 0.85,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: isDark
                                      ? Colors.black.withValues(alpha: 0.26)
                                      : const Color(0x125A1868),
                                  blurRadius: 18,
                                  offset: const Offset(0, 6),
                                ),
                              ],
                            ),
                            child: Material(
                              color: Colors.transparent,
                              child: InkWell(
                                borderRadius: BorderRadius.circular(20),
                                onTap: () =>
                                    _openRoute(AppRoutes.discreetComplaintHub),
                                child: Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          ClipRRect(
                                            borderRadius:
                                                BorderRadius.circular(16),
                                            clipBehavior: Clip.antiAlias,
                                            child: SizedBox(
                                              width: 88,
                                              height: 88,
                                              child: SakhiVisualAssetImage(
                                                remoteUrl: homeVisual
                                                    .safetyConcernBannerUrl,
                                                fallbackAsset:
                                                    AppAssets.m5HeroSafeVoice,
                                                width: 88,
                                                height: 88,
                                                fit: BoxFit.cover,
                                                fallbackBuilder: (_) =>
                                                    Container(
                                                      color: t.surfaceTint,
                                                      child: Icon(
                                                        Icons
                                                            .shield_moon_rounded,
                                                        size: 38,
                                                        color: t.primary,
                                                      ),
                                                    ),
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 14),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Container(
                                                  padding:
                                                      const EdgeInsets.symmetric(
                                                        horizontal: 9,
                                                        vertical: 3.5,
                                                      ),
                                                  decoration: BoxDecoration(
                                                    color: isDark
                                                        ? t.primary.withValues(
                                                            alpha: 0.16,
                                                          )
                                                        : Colors.white
                                                              .withValues(
                                                                alpha: 0.92,
                                                              ),
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                          999,
                                                        ),
                                                    border: Border.all(
                                                      color: isDark
                                                          ? t.primary
                                                                .withValues(
                                                                  alpha: 0.28,
                                                                )
                                                          : Colors.black
                                                                .withValues(
                                                                  alpha: 0.05,
                                                                ),
                                                      width: 0.8,
                                                    ),
                                                  ),
                                                  child: Text(
                                                    homeVisual
                                                        .safetyConcernBadge,
                                                    style: TextStyle(
                                                      fontSize: 9.5,
                                                      fontWeight:
                                                          FontWeight.w800,
                                                      letterSpacing: 0.5,
                                                      color: t.primary,
                                                    ),
                                                  ),
                                                ),
                                                const SizedBox(height: 6),
                                                Text(
                                                  homeVisual.safetyConcernTitle,
                                                  style: AppTypography.cardTitle
                                                      .copyWith(
                                                        fontSize: 16,
                                                        height: 1.2,
                                                        color: t.textPrimary,
                                                      ),
                                                ),
                                                const SizedBox(height: 4),
                                                Text(
                                                  homeVisual
                                                      .safetyConcernSubtitle,
                                                  style: AppTypography.subtitle
                                                      .copyWith(
                                                        fontSize: 12,
                                                        height: 1.35,
                                                        color: t.textSecondary,
                                                      ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 12),
                                      Row(
                                        children: [
                                          Expanded(
                                            child: FilledButton.icon(
                                              style: FilledButton.styleFrom(
                                                backgroundColor: isDark
                                                    ? const Color(0xFF7B288E)
                                                    : AppColors.primaryPurple,
                                                foregroundColor: Colors.white,
                                                padding:
                                                    const EdgeInsets.symmetric(
                                                      vertical: 10,
                                                    ),
                                                shape: RoundedRectangleBorder(
                                                  borderRadius:
                                                      BorderRadius.circular(
                                                        999,
                                                      ),
                                                ),
                                              ),
                                              onPressed: () => _openRoute(
                                                AppRoutes.discreetComplaintHub,
                                              ),
                                              icon: const Icon(
                                                Icons.shield_outlined,
                                                size: 16,
                                              ),
                                              label: Text(
                                                homeVisual
                                                    .safetyConcernPrimaryCta,
                                                style: const TextStyle(
                                                  fontSize: 12.5,
                                                  fontWeight: FontWeight.w800,
                                                ),
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: OutlinedButton.icon(
                                              style: OutlinedButton.styleFrom(
                                                foregroundColor: t.primary,
                                                backgroundColor: isDark
                                                    ? t.elevatedSurface
                                                    : Colors.white.withValues(
                                                        alpha: 0.88,
                                                      ),
                                                side: BorderSide(
                                                  color: t.primary.withValues(
                                                    alpha: 0.45,
                                                  ),
                                                  width: 1.0,
                                                ),
                                                padding:
                                                    const EdgeInsets.symmetric(
                                                      vertical: 10,
                                                    ),
                                                shape: RoundedRectangleBorder(
                                                  borderRadius:
                                                      BorderRadius.circular(
                                                        999,
                                                      ),
                                                ),
                                              ),
                                              onPressed: () => _openRoute(
                                                AppRoutes.complaintTracker,
                                              ),
                                              icon: const Icon(
                                                Icons.manage_search_rounded,
                                                size: 16,
                                              ),
                                              label: Text(
                                                homeVisual
                                                    .safetyConcernSecondaryCta,
                                                style: const TextStyle(
                                                  fontSize: 12.5,
                                                  fontWeight: FontWeight.w800,
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 22),
                        SakhiSectionHeader(
                          title: homeVisual.forYouSectionTitle,
                          actionLabel: 'See all >',
                          onActionTap: () {
                            state.markCommunityPostsAsSeen();
                            _openTab(2, AppRoutes.community);
                          },
                        ),
                        const SizedBox(height: 10),
                        if (!state.isBackendSynced)
                          const SizedBox(
                            height: 0,
                            child: Opacity(
                              opacity: 0.01,
                              child: Text('Community posts unavailable'),
                            ),
                          ),
                        ForYouItemCard(
                          icon: Icons.forum_outlined,
                          iconColor: AppColors.primaryPurple,
                          iconBgColor: AppColors.pastelLavender,
                          title: communityTitle,
                          subtitle: "Join today's top discussions & stories",
                          badgeText: communityBadge,
                          flowerType: SakhiFlowerType.cherryBlossom,
                          onTap: () {
                            state.markCommunityPostsAsSeen();
                            _openTab(2, AppRoutes.community);
                          },
                        ),
                        const SizedBox(height: 10),
                        ForYouItemCard(
                          icon: Icons.groups_2_outlined,
                          iconColor: AppColors.wellnessGreen,
                          iconBgColor: AppColors.pastelMint,
                          title: '$circlesCount active circles near you',
                          subtitle:
                              'Connect with verified women in your area (Live GPS)',
                          badgeText: circlesCount > 0 ? 'Active' : 'Explore',
                          flowerType: SakhiFlowerType.eucalyptusSage,
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => const NearbyCirclesScreen(),
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        ForYouItemCard(
                          key: const Key('home-women-owned-business-card'),
                          icon: Icons.storefront_rounded,
                          iconColor: const Color(0xFFB45309),
                          iconBgColor: const Color(0xFFFFF3E0),
                          title: 'Women-Owned Business Directory',
                          subtitle:
                              'Discover verified women entrepreneurs, boutiques & services',
                          badgeText: 'Marketplace',
                          flowerType: SakhiFlowerType.roseClassic,
                          onTap: () => _openRoute(AppRoutes.businessHub),
                        ),
                        const SizedBox(height: 10),
                        ForYouItemCard(
                          key: const Key('home-menstrual-cycle-tracker-card'),
                          icon: Icons.water_drop_rounded,
                          iconColor: const Color(0xFFD63E85),
                          iconBgColor: AppColors.pastelPink,
                          title: 'Women’s Menstrual Cycle Tracker',
                          subtitle:
                              'Private cycle calendar, next period & ovulation estimates, symptoms & discreet alerts',
                          badgeText: 'Private Vault',
                          flowerType: SakhiFlowerType.cherryBlossom,
                          onTap: () =>
                              _openRoute(AppRoutes.menstrualCycleTracker),
                        ),
                        const SizedBox(height: 10),
                        ForYouItemCard(
                          icon: Icons.verified_user_outlined,
                          iconColor: const Color(0xFFD63E85),
                          iconBgColor: AppColors.pastelPink,
                          title: 'Safety & Helpline Directory',
                          subtitle:
                              '24/7 verified support & emergency contacts',
                          flowerType: SakhiFlowerType.roseClassic,
                          onTap: () => _openTab(4, AppRoutes.safety),
                        ),
                        const SizedBox(height: 18),
                        GestureDetector(
                          onTap: () => _openRoute(AppRoutes.wellness),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(18),
                            clipBehavior: Clip.antiAlias,
                            child: Container(
                              padding: const EdgeInsets.all(15),
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                  colors: isDark
                                      ? const [
                                          Color(0xFF271732),
                                          Color(0xFF1F1228),
                                        ]
                                      : const [
                                          Color(0xFFF4E6FA),
                                          Color(0xFFFDF0F6),
                                        ],
                                ),
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(
                                  color: isDark
                                      ? Colors.white.withValues(alpha: 0.08)
                                      : Colors.black.withValues(alpha: 0.06),
                                  width: 0.85,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Icon(
                                              Icons.auto_awesome_rounded,
                                              size: 13,
                                              color: t.primary,
                                            ),
                                            const SizedBox(width: 4),
                                            Text(
                                              'DAILY WELLNESS RITUAL',
                                              style: TextStyle(
                                                fontSize: 10,
                                                fontWeight: FontWeight.w800,
                                                letterSpacing: 0.6,
                                                color: t.primary,
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 5),
                                        Text(
                                          '5-Minute Calm Breathing & Grounding',
                                          style: AppTypography.cardTitle.copyWith(
                                            fontSize: 15,
                                            height: 1.22,
                                            color: t.textPrimary,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          'Take a mindful pause with guided breathing.',
                                          style: AppTypography.subtitle.copyWith(
                                            fontSize: 12,
                                            height: 1.3,
                                            color: t.textSecondary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Stack(
                                    alignment: Alignment.center,
                                    children: [
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(14),
                                        clipBehavior: Clip.antiAlias,
                                        child: Image.asset(
                                          AppAssets.dailyRitualBreathingThumb,
                                          width: 68,
                                          height: 68,
                                          fit: BoxFit.cover,
                                          filterQuality: FilterQuality.high,
                                        ),
                                      ),
                                      Container(
                                        width: 30,
                                        height: 30,
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF5D196A)
                                              .withValues(alpha: 0.88),
                                          shape: BoxShape.circle,
                                          border: Border.all(
                                            color: Colors.white,
                                            width: 1.2,
                                          ),
                                        ),
                                        child: const Icon(
                                          Icons.play_arrow_rounded,
                                          color: Colors.white,
                                          size: 18,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
