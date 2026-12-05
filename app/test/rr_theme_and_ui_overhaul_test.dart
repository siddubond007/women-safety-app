import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:women_safety_app/core/branding/app_brand.dart';
import 'package:women_safety_app/core/theme/app_theme.dart';
import 'package:women_safety_app/core/theme/sakhi_theme_controller.dart';
import 'package:women_safety_app/core/widgets/sakhi_bottom_nav.dart';
import 'package:women_safety_app/core/widgets/sakhi_theme_selector_card.dart';
import 'package:women_safety_app/features/home/widgets/greeting_banner_card.dart';

void main() {
  test('AppBrand exposes RR rebrand strings', () {
    expect(AppBrand.appName, 'RR');
    expect(AppBrand.shortName, 'RR');
    expect(AppBrand.appName.contains('Sakhi'), isFalse);
  });

  testWidgets(
    'SakhiThemeSelectorCard switches Light, Dark, and System modes live',
    (tester) async {
      final controller = SakhiThemeController.instance;
      controller.setPreviewThemeMode(null);
      await controller.setThemeMode(ThemeMode.light);

      await tester.pumpWidget(
        ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            return MaterialApp(
              theme: AppTheme.lightTheme,
              darkTheme: AppTheme.darkTheme,
              themeMode: controller.effectiveThemeMode(ThemeMode.system),
              home: const Scaffold(
                body: Padding(
                  padding: EdgeInsets.all(16),
                  child: SakhiThemeSelectorCard(),
                ),
              ),
            );
          },
        ),
      );

      expect(controller.effectiveThemeMode(ThemeMode.system), ThemeMode.light);

      await tester.tap(find.byKey(const Key('theme-mode-dark')));
      await tester.pumpAndSettle();
      expect(controller.effectiveThemeMode(ThemeMode.light), ThemeMode.dark);

      await tester.tap(find.byKey(const Key('theme-mode-system')));
      await tester.pumpAndSettle();
      expect(controller.effectiveThemeMode(ThemeMode.light), ThemeMode.system);
    },
  );

  testWidgets(
    'SakhiBottomNav focal + button and GreetingBannerCard render cleanly in Dark Mode',
    (tester) async {
      var createTapped = false;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.darkTheme,
          home: Scaffold(
            body: const GreetingBannerCard(userName: 'Ananya'),
            bottomNavigationBar: SakhiBottomNav(
              currentIndex: 0,
              onTabSelected: (_) {},
              onCenterAddTap: () => createTapped = true,
            ),
          ),
        ),
      );

      expect(find.byKey(const Key('home-hero-animated-woman')), findsOneWidget);
      final plusBtn = find.byKey(const Key('bottom-nav-create-hub-button'));
      expect(plusBtn, findsOneWidget);
      await tester.tap(plusBtn);
      await tester.pump();
      expect(createTapped, isTrue);
    },
  );
}
