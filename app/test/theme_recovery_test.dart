import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:women_safety_app/core/theme/app_theme.dart';
import 'package:women_safety_app/core/theme/sakhi_theme_extension.dart';
import 'package:women_safety_app/core/widgets/sakhi_bottom_nav.dart';
import 'package:women_safety_app/core/widgets/sakhi_create_hub_sheet.dart';
import 'package:women_safety_app/core/widgets/sakhi_empty_state.dart';
import 'package:women_safety_app/core/widgets/sakhi_section_header.dart';
import 'package:women_safety_app/core/widgets/sakhi_settings_row.dart';
import 'package:women_safety_app/features/home/widgets/for_you_item_card.dart';
import 'package:women_safety_app/features/home/widgets/greeting_banner_card.dart';
import 'package:women_safety_app/features/home/widgets/quick_action_button.dart';

void main() {
  for (final mode in [ThemeMode.light, ThemeMode.dark]) {
    testWidgets('Core Sakhi widgets render with high-contrast tokens in $mode', (
      tester,
    ) async {
      final isDark = mode == ThemeMode.dark;
      bool plusTapped = false;

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          darkTheme: AppTheme.darkTheme,
          themeMode: mode,
          home: Builder(
            builder: (context) {
              final t = context.sakhiTheme;
              expect(
                t.background,
                isDark
                    ? SakhiThemeExtension.dark.background
                    : SakhiThemeExtension.light.background,
              );
              return Scaffold(
                backgroundColor: t.background,
                body: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    const SakhiSectionHeader(
                      title: 'For You Today',
                      actionLabel: 'See all',
                    ),
                    const SizedBox(height: 12),
                    const GreetingBannerCard(userName: 'Ananya'),
                    const SizedBox(height: 12),
                    QuickActionButton(
                      label: 'Safety',
                      icon: Icons.shield_outlined,
                      circleColor: t.sosRedSoft,
                      iconColor: t.sosRed,
                      onTap: () {},
                    ),
                    const SizedBox(height: 12),
                    ForYouItemCard(
                      icon: Icons.groups_rounded,
                      iconColor: t.primary,
                      iconBgColor: t.surfaceTint,
                      title: 'Community Updates',
                      subtitle: 'All caught up',
                      onTap: () {},
                    ),
                    const SizedBox(height: 12),
                    const SakhiSettingsRow(
                      icon: Icons.lock_outline_rounded,
                      title: 'Privacy Settings',
                      subtitle: 'Manage visibility',
                    ),
                    const SizedBox(height: 12),
                    const SakhiEmptyState(
                      icon: Icons.inbox_outlined,
                      title: 'Nothing here yet',
                      message: 'Start exploring Sakhi.',
                    ),
                  ],
                ),
                bottomNavigationBar: SakhiBottomNav(
                  currentIndex: 0,
                  onTabSelected: (_) {},
                  onCenterAddTap: () {
                    plusTapped = true;
                    showSakhiCreateHub(context);
                  },
                ),
              );
            },
          ),
        ),
      );

      expect(find.text('For You Today'), findsOneWidget);
      expect(find.text('Good Morning, Ananya!'), findsOneWidget);
      expect(find.byKey(const Key('bottom-nav-create-hub-button')), findsOneWidget);

      await tester.tap(find.byKey(const Key('bottom-nav-create-hub-button')));
      await tester.pump(const Duration(milliseconds: 400));

      expect(plusTapped, isTrue);
      expect(find.text('Create on Sakhi'), findsOneWidget);
    });
  }
}
