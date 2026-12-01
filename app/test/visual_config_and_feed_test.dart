import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:women_safety_app/core/config/sakhi_visual_config_service.dart';
import 'package:women_safety_app/core/constants/mock_data.dart';
import 'package:women_safety_app/core/theme/app_theme.dart';
import 'package:women_safety_app/features/community/widgets/feed_post_card.dart';

void main() {
  test('SakhiRuntimeVisualConfig parses valid envelope and falls back safely', () {
    final parsed = SakhiRuntimeVisualConfig.fromEnvelope({
      'schemaVersion': 1,
      'publishedVersion': 4,
      'config': {
        'branding': {'appName': 'Sakhi Plus', 'tagline': 'United'},
        'theme': {'defaultMode': 'dark', 'primaryColor': '#79318A'},
        'dashboard': {
          'greetingHeadline': 'Hello Sakhi',
          'announcementEnabled': true,
          'announcementText': 'Helpline 112 ready',
        },
      },
    });
    expect(parsed.publishedVersion, 4);
    expect(parsed.appName, 'Sakhi Plus');
    expect(parsed.defaultThemeMode, ThemeMode.dark);
    expect(parsed.primaryColor, const Color(0xFF79318A));
    expect(parsed.announcementEnabled, isTrue);

    final fallback = SakhiRuntimeVisualConfig.fromEnvelope({'bad': true});
    expect(fallback.appName, 'Sakhi');
  });

  testWidgets('FeedPostCard renders Instagram-style header, likes, caption, and actions', (
    tester,
  ) async {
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
  });
}
