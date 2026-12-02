import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

import '../../features/community/widgets/feed_post_card.dart';
import '../constants/mock_data.dart';
import '../theme/sakhi_theme_extension.dart';

/// Full-screen Instagram-style vertical scrolling post feed opened from Explore
/// or Profile grids so members can smoothly swipe/scroll post-to-post at 120 Hz.
class SakhiInstagramPostFeedViewer extends StatefulWidget {
  final String title;
  final List<FeedPostModel> posts;
  final int initialIndex;

  const SakhiInstagramPostFeedViewer({
    super.key,
    required this.title,
    required this.posts,
    this.initialIndex = 0,
  });

  @override
  State<SakhiInstagramPostFeedViewer> createState() =>
      _SakhiInstagramPostFeedViewerState();
}

class _SakhiInstagramPostFeedViewerState
    extends State<SakhiInstagramPostFeedViewer> {
  final List<GlobalKey> _itemKeys = <GlobalKey>[];

  @override
  void initState() {
    super.initState();
    _itemKeys.addAll(
      List<GlobalKey>.generate(widget.posts.length, (_) => GlobalKey()),
    );
    if (widget.initialIndex > 0 && widget.initialIndex < _itemKeys.length) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final targetContext = _itemKeys[widget.initialIndex].currentContext;
        if (targetContext != null) {
          Scrollable.ensureVisible(
            targetContext,
            duration: Duration.zero,
            alignment: 0.0,
          );
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final state = SakhiPrototypeState.instance;

    return Scaffold(
      backgroundColor: t.background,
      appBar: AppBar(title: Text(widget.title)),
      body: AnimatedBuilder(
        animation: state,
        builder: (context, _) {
          return CustomScrollView(
            key: const Key('instagram-vertical-post-viewer'),
            physics: const AlwaysScrollableScrollPhysics(),
            scrollCacheExtent: const ScrollCacheExtent.pixels(900),
            slivers: [
              SliverList.builder(
                itemCount: widget.posts.length,
                itemBuilder: (context, index) {
                  final post = widget.posts[index];
                  return KeyedSubtree(
                    key: _itemKeys[index],
                    child: FeedPostCard(
                      post: post,
                      showVerifiedCheck: true,
                      onLikeTap: () => state.togglePostLike(post),
                      onSaveTap: () => state.togglePostSaved(post),
                    ),
                  );
                },
              ),
              const SliverToBoxAdapter(child: SizedBox(height: 48)),
            ],
          );
        },
      ),
    );
  }
}
