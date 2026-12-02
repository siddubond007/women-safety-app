import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:women_safety_app/core/config/sakhi_policy_documents_service.dart';
import 'package:women_safety_app/core/config/sakhi_visual_config_service.dart';
import 'package:women_safety_app/core/constants/mock_data.dart';
import 'package:women_safety_app/core/theme/app_theme.dart';
import 'package:women_safety_app/features/auth/auth_service.dart';
import 'package:women_safety_app/features/auth/sakhi_registration_screen.dart';
import 'package:women_safety_app/features/auth/widgets/auth_widgets.dart';
import 'package:women_safety_app/features/community/widgets/feed_post_card.dart';
import 'package:women_safety_app/features/home/widgets/greeting_banner_card.dart';

void main() {
  tearDown(() {
    SakhiVisualConfigService.instance.resetToDefaultsForTesting();
    SakhiPolicyDocumentsService.instance.resetToDefaultsForTesting();
  });

  test(
    'SakhiRuntimeVisualConfig parses schema v2 pageContent, adSpaces, and rejects unsafe URLs',
    () {
      final parsed = SakhiRuntimeVisualConfig.fromEnvelope({
        'schemaVersion': 2,
        'publishedVersion': 5,
        'config': {
          'branding': {
            'appName': 'RR Sakhi',
            'tagline': 'A safe space for every woman',
            'logoUrl':
                '/api/v1/module2/visual-config/assets/550e8400-e29b-41d4-a716-446655440000',
            'shieldLogoUrl': 'data:image/png;base64,blocked',
          },
          'theme': {'defaultMode': 'dark', 'primaryColor': '#79318A'},
          'dashboard': {
            'greetingHeadline': 'Namaste, {name}!',
            'announcementEnabled': true,
            'announcementText': 'Helpline 112 ready',
            'announcementTone': 'mint',
          },
          'pageContent': {
            'auth': {
              'createAccountHeading': 'Create your account',
              'heroBannerUrl': 'https://cdn.example.com/auth-hero.webp',
              'primaryCtaLabel': 'Get OTP',
              'showGoogleSignIn': false,
            },
            'home': {
              'communityBadgeText': 'YOUR RR COMMUNITY',
              'verificationCardVisible': false,
            },
            'explore': {'instagramScrollEnabled': true},
            'profile': {'instagramScrollEnabled': true},
          },
          'adSpaces': [
            {
              'id': 'ad-2',
              'placement': 'login_bottom',
              'title': 'Second Ad',
              'ctaUrl': 'https://example.com/two',
              'enabled': true,
              'displayOrder': 2,
            },
            {
              'id': 'ad-1',
              'placement': 'login_bottom',
              'title': 'First Ad',
              'ctaUrl': '/businesses',
              'enabled': true,
              'displayOrder': 0,
            },
            {
              'id': 'ad-disabled',
              'placement': 'login_bottom',
              'title': 'Hidden Ad',
              'enabled': false,
              'displayOrder': 1,
            },
            {
              'id': 'ad-unsafe',
              'placement': 'home_banner',
              'title': 'Unsafe Link Ad',
              'ctaUrl': 'javascript:alert(1)',
              'enabled': true,
              'displayOrder': 0,
            },
          ],
        },
      });

      expect(parsed.schemaVersion, 2);
      expect(parsed.publishedVersion, 5);
      expect(parsed.appName, 'RR Sakhi');
      expect(parsed.logoUrl, contains('/visual-config/assets/'));
      // Inline base64 data: URLs are stripped safely
      expect(parsed.shieldLogoUrl, isEmpty);
      expect(parsed.defaultThemeMode, ThemeMode.dark);
      expect(parsed.primaryColor, const Color(0xFF79318A));
      expect(parsed.resolveGreetingHeadline('Megha'), 'Namaste, Megha!');
      expect(parsed.authPage.createAccountHeading, 'Create your account');
      expect(parsed.authPage.primaryCtaLabel, 'Get OTP');
      expect(parsed.authPage.showGoogleSignIn, isFalse);
      expect(parsed.homePage.communityBadgeText, 'YOUR RR COMMUNITY');
      expect(parsed.homePage.verificationCardVisible, isFalse);

      final loginAds = parsed.activeAdsForPlacement('login_bottom');
      expect(loginAds.map((a) => a.id).toList(), ['ad-1', 'ad-2']);

      final homeAds = parsed.activeAdsForPlacement('home_banner');
      expect(homeAds.first.ctaUrl, isEmpty);

      final fallback = SakhiRuntimeVisualConfig.fromEnvelope({'bad': true});
      expect(fallback.appName, 'Sakhi');
      expect(fallback.authPage.createAccountHeading, 'Create your account');
    },
  );

  testWidgets(
    'Registration screen shows "Create your account" and renders multiple login_bottom Ad Spaces',
    (tester) async {
      SakhiVisualConfigService.instance.applyConfigForTesting(
        const SakhiRuntimeVisualConfig(
          adSpaces: [
            SakhiRuntimeAdSpace(
              id: 'promo-1',
              placement: 'login_bottom',
              title: 'RR Women Expo 2026',
              subtitle: 'Discover 100+ verified women entrepreneurs.',
              badgeText: 'FEATURED',
              ctaLabel: 'Explore',
              ctaUrl: '/businesses',
              displayOrder: 0,
            ),
            SakhiRuntimeAdSpace(
              id: 'promo-2',
              placement: 'login_bottom',
              title: 'Free Self-Defense Workshop',
              subtitle: 'Register for weekend safety sessions.',
              badgeText: 'COMMUNITY',
              ctaLabel: 'Join',
              ctaUrl: '/safety',
              displayOrder: 1,
            ),
          ],
        ),
      );

      tester.view.physicalSize = const Size(1080, 2200);
      tester.view.devicePixelRatio = 2.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: SakhiRegistrationScreen(authService: DemoAuthService()),
        ),
      );
      await tester.pump();

      expect(find.text('Create your account'), findsOneWidget);
      expect(find.text('Create your Sakhi account'), findsNothing);
      expect(find.byKey(const Key('auth-dynamic-hero-banner')), findsOneWidget);
      expect(find.byKey(const Key('sakhi-ad-space-login_bottom')), findsOneWidget);
      expect(find.text('RR Women Expo 2026'), findsOneWidget);
    },
  );

  testWidgets(
    'GreetingBannerCard uses YOUR RR COMMUNITY default and updates live from Visual Config',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: const Scaffold(
            body: GreetingBannerCard(userName: 'Megha'),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 250));

      expect(find.text('YOUR RR COMMUNITY'), findsOneWidget);
      expect(find.text('Good Morning, Megha!'), findsOneWidget);

      SakhiVisualConfigService.instance.applyConfigForTesting(
        const SakhiRuntimeVisualConfig(
          greetingHeadline: 'Welcome, {name}!',
          homePage: SakhiRuntimeHomePageConfig(
            communityBadgeText: 'FESTIVE RR CIRCLE',
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 250));

      expect(find.text('FESTIVE RR CIRCLE'), findsOneWidget);
      expect(find.text('Welcome, Megha!'), findsOneWidget);
    },
  );

  testWidgets(
    'SakhiPolicyDocumentScreen displays live published Terms & Privacy Policy versions',
    (tester) async {
      SakhiPolicyDocumentsService.instance.applyEnvelopeForTesting({
        'terms': {
          'documentType': 'TERMS',
          'version': 'v2.4',
          'title': 'Updated RR Sakhi Terms',
          'summary': 'Effective for all staging members.',
          'bodyMarkdown':
              '# Updated Terms\n\n## 1. Community Respect\n- Always maintain a safe space.',
          'contentHash': 'abcdef1234567890',
          'effectiveAt': '2026-12-01T10:00:00.000Z',
          'publishedBy': 'Super Admin',
        },
      });

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: const SakhiPolicyDocumentScreen(title: 'Terms and Conditions'),
        ),
      );
      await tester.pump();

      expect(find.text('Updated RR Sakhi Terms'), findsOneWidget);
      expect(find.textContaining('PUBLISHED LEGAL DOCUMENT · v2.4'), findsOneWidget);
      expect(find.text('1. Community Respect'), findsOneWidget);
      expect(find.text('Always maintain a safe space.'), findsOneWidget);
    },
  );

  testWidgets(
    'FeedPostCard renders Instagram-style header, likes, caption, and actions',
    (tester) async {
      final post = FeedPostModel(
        id: 'post-ig-1',
        authorAccountId: 'acc-1',
        authorName: 'Ananya',
        authorUsername: '@ananya',
        authorAvatar: '',
        timestamp: '2h ago',
        categoryBadge: 'Safety Awareness',
        content: 'Stay safe and share live location with trusted contacts.',
        likesCount: 12,
        commentsCount: 2,
        isLiked: false,
        isSaved: false,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: SingleChildScrollView(
              child: FeedPostCard(
                post: post,
                onLikeTap: () async => true,
                onSaveTap: () async => true,
              ),
            ),
          ),
        ),
      );

      expect(find.text('Ananya'), findsWidgets);
      expect(find.text('12 likes'), findsOneWidget);
      expect(find.text('View all 2 comments'), findsOneWidget);
      expect(find.byIcon(Icons.favorite_border_rounded), findsOneWidget);
      expect(find.byIcon(Icons.bookmark_border_rounded), findsOneWidget);
      await tester.pump(const Duration(seconds: 4));
    },
  );
}
