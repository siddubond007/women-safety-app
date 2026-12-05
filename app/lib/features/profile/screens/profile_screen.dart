import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/config/sakhi_visual_config_service.dart';
import '../../../core/constants/app_assets.dart';
import '../../../core/constants/mock_data.dart';
import '../../../core/navigation/app_routes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/sakhi_theme_extension.dart';
import '../../../core/widgets/sakhi_avatar.dart';
import '../../../core/widgets/sakhi_card.dart';
import '../../../core/widgets/sakhi_chip.dart';
import '../../../core/widgets/sakhi_empty_state.dart';
import '../../../core/widgets/sakhi_instagram_post_feed_viewer.dart';
import '../../../core/widgets/sakhi_quote_loader.dart';
import '../../../core/widgets/sakhi_remote_media_image.dart';
import '../../../core/widgets/sakhi_square_avatar_cropper.dart';
import '../../business/screens/business_hub_screen.dart';
import '../../community/widgets/feed_post_card.dart';
import '../../explore/screens/explore_discovery_screens.dart';

/// Instagram-Style User Profile Screen with 1:1 Square Avatar Cropper,
/// Full-Screen Zoomable Avatar Lightbox, Aligned Stats Header, Full-Width
/// Action Buttons, and Tabbed 3-Column 1:1 Square Content Grid.
class ProfileScreen extends StatefulWidget {
  final ValueChanged<String>? onNavigateRoute;
  final ValueChanged<int>? onNavigateTab;
  final VoidCallback? onCreateTap;

  const ProfileScreen({
    super.key,
    this.onNavigateRoute,
    this.onNavigateTab,
    this.onCreateTap,
  });

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  int _selectedTabIndex = 0; // 0: Posts, 1: Saved, 2: Circles
  bool _showInstagramFeedList = false;
  bool _profilePhotoUploading = false;
  bool _loadingSavedPosts = false;
  bool _savedPostsLoaded = false;
  bool _savedPostsUnavailable = false;
  List<FeedPostModel> _savedPosts = const <FeedPostModel>[];
  final ImagePicker _imagePicker = ImagePicker();

  void _selectProfileTab(int index) {
    setState(() => _selectedTabIndex = index);
    if (index == 1 && !_savedPostsLoaded && !_loadingSavedPosts) {
      _loadSavedPosts();
    }
  }

  Future<void> _loadSavedPosts({bool retryConnection = false}) async {
    if (_loadingSavedPosts) return;
    final state = SakhiPrototypeState.instance;
    setState(() {
      _loadingSavedPosts = true;
      _savedPostsUnavailable = false;
    });

    if (!state.isBackendSynced && retryConnection) {
      await state.syncFromBackend();
    }
    if (!mounted) return;
    if (!state.isBackendSynced) {
      setState(() {
        _loadingSavedPosts = false;
        _savedPostsUnavailable = false;
        _savedPosts = const <FeedPostModel>[];
      });
      return;
    }

    final result = await state.fetchPosts(savedOnly: true, limit: 60);
    if (!mounted) return;
    setState(() {
      _loadingSavedPosts = false;
      _savedPostsLoaded = result != null;
      _savedPostsUnavailable = result == null;
      _savedPosts = (result ?? const <FeedPostModel>[])
          .map((post) {
            post.isSaved = true;
            return post;
          })
          .toList(growable: false);
    });
  }

  void _navigateTo(BuildContext context, String routeName) {
    if (widget.onNavigateRoute != null) {
      widget.onNavigateRoute!(routeName);
    } else {
      Navigator.of(context).pushNamed(routeName);
    }
  }

  void _showProfilePhotoOptions() {
    final t = context.sakhiTheme;
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Center(
                child: Container(
                  width: 42,
                  height: 4,
                  decoration: BoxDecoration(
                    color: t.borderSubtle,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'Update Profile Photo',
                style: AppTypography.sectionTitle.copyWith(color: t.textPrimary),
              ),
              const SizedBox(height: 8),
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined),
                title: const Text('Take a Photo (1:1 Crop)'),
                onTap: () {
                  Navigator.pop(sheetContext);
                  _pickAndUploadProfilePhoto(ImageSource.camera);
                },
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('Choose from Gallery (1:1 Crop)'),
                onTap: () {
                  Navigator.pop(sheetContext);
                  _pickAndUploadProfilePhoto(ImageSource.gallery);
                },
              ),
              ListTile(
                leading: const Icon(Icons.face_retouching_natural_outlined),
                title: const Text('Use an Illustrated RR Avatar'),
                onTap: () {
                  Navigator.pop(sheetContext);
                  _navigateTo(context, AppRoutes.editProfile);
                },
              ),
              ListTile(
                leading: const Icon(Icons.person_outline_rounded),
                title: const Text('Use Default Avatar'),
                onTap: () {
                  Navigator.pop(sheetContext);
                  SakhiPrototypeState.instance.updateAvatar(
                    AppAssets.allDefaultWomenAvatars.first,
                  );
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Default profile avatar selected.'),
                    ),
                  );
                },
              ),
              const SizedBox(height: 6),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => Navigator.pop(sheetContext),
                  child: const Text('Cancel'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _pickAndUploadProfilePhoto(ImageSource source) async {
    if (_profilePhotoUploading) return;
    try {
      final file = await _imagePicker.pickImage(
        source: source,
        maxWidth: 1920,
        maxHeight: 1920,
        imageQuality: 92,
      );
      if (file == null || !mounted) return;

      final extension = file.name.toLowerCase().split('.').last;
      final allowed = switch (extension) {
        'jpg' || 'jpeg' || 'png' || 'webp' => true,
        _ => false,
      };
      if (!allowed) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Choose a JPG, PNG, or WebP profile photo.'),
          ),
        );
        return;
      }
      final rawBytes = await file.readAsBytes();
      if (!mounted) return;
      if (rawBytes.isEmpty || rawBytes.length > 8 * 1024 * 1024) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Profile photos must be 8 MB or smaller.'),
          ),
        );
        return;
      }

      // Launch interactive 1:1 square cropper (pinch-to-zoom, pan, rotate -> 1024x1024 PNG)
      final croppedPngBytes = await showSakhiSquareAvatarCropper(
        context,
        rawBytes,
      );
      if (croppedPngBytes == null || !mounted) return;

      setState(() => _profilePhotoUploading = true);
      final baseName = file.name.replaceAll(RegExp(r'\.[^.]+$'), '');
      final safeName = '${baseName.isEmpty ? 'avatar' : baseName}_1x1.png';
      final result = await SakhiPrototypeState.instance.uploadMediaFile(
        purpose: 'avatar',
        fileName: safeName,
        fileBytes: croppedPngBytes,
        contentType: 'image/png',
      );
      if (!mounted) return;
      if (result == null || (result['mediaUrl'] ?? '').isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'The profile photo was not uploaded. Check your connection and retry.',
            ),
          ),
        );
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile photo cropped & updated.')),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Could not access or upload that photo. Check app permissions and retry.',
            ),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _profilePhotoUploading = false);
    }
  }

  void _showAvatarLightbox() {
    final user = SakhiPrototypeState.instance.currentUser;
    final handle = user.username.trim().isNotEmpty
        ? user.username.trim()
        : '@rr_member';
    showSakhiFullScreenAvatarViewer(
      context,
      source: user.avatarAsset,
      displayName: user.displayName,
      username: handle,
      onChangePhoto: _showProfilePhotoOptions,
    );
  }

  Future<void> _showLocationVisibilityPicker(
    BuildContext context,
    SakhiPrototypeState state,
  ) async {
    final t = context.sakhiTheme;
    final current = state.privacySettings.firstWhere(
      (setting) => setting.id == 'show_location',
    );
    final selected = await showModalBottomSheet<String>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: t.borderSubtle,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Location Visibility',
                style: AppTypography.sectionTitle.copyWith(color: t.textPrimary),
              ),
              const SizedBox(height: 5),
              Text(
                'RR only shares a general city label, never your live GPS location.',
                textAlign: TextAlign.center,
                style: AppTypography.subtitle.copyWith(color: t.textMuted),
              ),
              const SizedBox(height: 12),
              ...current.options.map((option) {
                final isSelected = current.selectedValue == option;
                return ListTile(
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  tileColor: isSelected ? t.surfaceTint : Colors.transparent,
                  leading: Icon(
                    option == 'Hide Location'
                        ? Icons.location_off_outlined
                        : option == 'Followers Only'
                        ? Icons.people_alt_outlined
                        : Icons.verified_user_outlined,
                    color: t.primary,
                  ),
                  title: Text(option, style: AppTypography.bodyMedium),
                  trailing: isSelected
                      ? Icon(Icons.check_circle_rounded, color: t.primary)
                      : null,
                  onTap: () => Navigator.of(sheetContext).pop(option),
                );
              }),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => Navigator.of(sheetContext).pop(),
                  child: const Text('Cancel'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (selected == null || !mounted || selected == current.selectedValue) {
      return;
    }
    final saved = await state.updatePrivacySetting('show_location', selected);
    if (!mounted || !context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          saved
              ? 'Location visibility updated.'
              : 'Location visibility could not be saved. Your previous setting was kept.',
        ),
      ),
    );
  }

  Future<void> _shareProfile() async {
    final user = SakhiPrototypeState.instance.currentUser;
    final handle = user.username.isEmpty ? '@rr_member' : user.username;
    try {
      await SharePlus.instance.share(
        ShareParams(
          text:
              'Connect with me on RR, a community for women. My handle is $handle.',
          subject: 'My RR profile',
        ),
      );
    } catch (_) {
      if (!mounted) return;
      await Clipboard.setData(
        ClipboardData(text: 'Connect with me on RR. My handle is $handle.'),
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Profile handle copied because the share sheet was unavailable.',
            ),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = SakhiPrototypeState.instance;
    final visualService = SakhiVisualConfigService.instance;
    return ListenableBuilder(
      listenable: Listenable.merge([state, visualService]),
      builder: (context, _) {
        final t = context.sakhiTheme;
        final isDark = Theme.of(context).brightness == Brightness.dark;
        final profileVisual = visualService.config.profilePage;
        final user = state.currentUser;
        final handle = user.username.trim().isNotEmpty
            ? (user.username.trim().startsWith('@')
                  ? user.username.trim()
                  : '@${user.username.trim()}')
            : '@rr_member';
        final locationVisibility = state.privacySettings
            .firstWhere((setting) => setting.id == 'show_location')
            .selectedValue;
        final bioText = user.bio.trim().isNotEmpty
            ? user.bio.trim()
            : 'Mental wellness advocate, peer counselor & community builder 🌸 Helping women thrive together. 💜';
        final cityText = user.location.trim().isNotEmpty
            ? user.location.trim()
            : 'Bangalore, India';
        final interestsList = user.interests.isNotEmpty
            ? user.interests
            : const <String>[
                'Mental Wellness',
                'Travel',
                'Reading',
                'WomenInTech',
                'Art',
              ];

        final tabSliver = _buildTabContentSliver(
          context,
          state,
          instagramScrollEnabled: profileVisual.instagramScrollEnabled,
        );

        return SafeArea(
          bottom: false,
          child: RefreshIndicator(
            color: t.primary,
            onRefresh: () async {
              await Future.wait([
                state.syncFromBackend(),
                visualService.refresh(force: true),
              ]);
              if (_selectedTabIndex == 1) {
                await _loadSavedPosts(retryConnection: false);
              }
            },
            child: CustomScrollView(
              key: const Key('profile-instagram-scroll-view'),
              scrollCacheExtent: const ScrollCacheExtent.pixels(900),
              physics: const AlwaysScrollableScrollPhysics(),
              slivers: [
                SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // 1. Instagram-Style Top Bar: @username handle on left, + / Business / Menu on right
                      Padding(
                        padding: const EdgeInsets.fromLTRB(18, 10, 8, 6),
                        child: Row(
                          children: [
                            Flexible(
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Flexible(
                                    child: Text(
                                      handle,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 20,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: -0.35,
                                        color: t.textPrimary,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 5),
                                  Icon(
                                    Icons.verified_rounded,
                                    color: t.primary,
                                    size: 18,
                                  ),
                                ],
                              ),
                            ),
                            const Spacer(),
                            IconButton(
                              tooltip: 'Create Post',
                              icon: Icon(
                                Icons.add_box_outlined,
                                color: t.textPrimary,
                                size: 24,
                              ),
                              onPressed:
                                  widget.onCreateTap ??
                                  () => _navigateTo(context, AppRoutes.community),
                            ),
                            IconButton(
                              tooltip: 'Women-Owned Business Hub',
                              icon: Icon(
                                Icons.storefront_outlined,
                                color: t.textPrimary,
                                size: 23,
                              ),
                              onPressed: () => Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => const WomenBusinessHubScreen(
                                    showBackButton: true,
                                  ),
                                ),
                              ),
                            ),
                            IconButton(
                              key: const Key('profile-settings-menu-button'),
                              tooltip: 'Settings & Theme',
                              icon: Icon(
                                Icons.menu_rounded,
                                color: t.textPrimary,
                                size: 26,
                              ),
                              onPressed: () =>
                                  _navigateTo(context, AppRoutes.moreOptions),
                            ),
                          ],
                        ),
                      ),

                      if (_profilePhotoUploading)
                        Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.screenPaddingH,
                          ),
                          child: LinearProgressIndicator(
                            color: t.primary,
                            minHeight: 2.5,
                          ),
                        ),

                      // 2. Instagram Header Row: Left Circular Avatar + Right Aligned Stats Row
                      Padding(
                        padding: const EdgeInsets.fromLTRB(
                          AppSpacing.screenPaddingH,
                          10,
                          AppSpacing.screenPaddingH,
                          12,
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(2.5),
                              decoration: const BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: LinearGradient(
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                  colors: [
                                    Color(0xFFF06A9B),
                                    Color(0xFFB9479F),
                                    Color(0xFF6B1E82),
                                  ],
                                ),
                              ),
                              child: Container(
                                padding: const EdgeInsets.all(2),
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: t.background,
                                ),
                                child: SakhiAvatar(
                                  imageAsset: user.avatarAsset,
                                  fallbackLabel: user.displayName,
                                  size: 82,
                                  borderWidth: 0,
                                  showEditCameraBadge: true,
                                  onAvatarTap: _showAvatarLightbox,
                                  onCameraTap: _showProfilePhotoOptions,
                                ),
                              ),
                            ),
                            const SizedBox(width: 18),
                            Expanded(
                              child: Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceAround,
                                children: [
                                  _ProfileStatColumn(
                                    count: '${user.postsCount}',
                                    label: 'Posts',
                                    onTap: () => _selectProfileTab(0),
                                  ),
                                  _ProfileStatColumn(
                                    count: '${user.followersCount}',
                                    label: 'Followers',
                                    onTap: () => _navigateTo(
                                      context,
                                      AppRoutes.followers,
                                    ),
                                  ),
                                  _ProfileStatColumn(
                                    count: '${user.followingCount}',
                                    label: 'Following',
                                    onTap: () => _navigateTo(
                                      context,
                                      AppRoutes.following,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // 3. Display Name, Bio, City & Interests
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.screenPaddingH,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    user.displayName,
                                    style: TextStyle(
                                      fontSize: 15.5,
                                      fontWeight: FontWeight.w800,
                                      color: t.textPrimary,
                                      letterSpacing: -0.15,
                                    ),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                if (profileVisual.tagline.trim().isNotEmpty) ...[
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: t.surfaceTint,
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(
                                        color: t.borderSubtle,
                                        width: 0.85,
                                      ),
                                    ),
                                    child: Text(
                                      profileVisual.tagline,
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        color: t.primary,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            const SizedBox(height: 5),
                            Text(
                              bioText,
                              style: AppTypography.bodyRegular.copyWith(
                                color: t.textPrimary,
                                fontSize: 13.5,
                                height: 1.38,
                              ),
                            ),
                            if (locationVisibility != 'Hide Location') ...[
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Icon(
                                    Icons.location_on_outlined,
                                    size: 15,
                                    color: t.textMuted,
                                  ),
                                  const SizedBox(width: 4),
                                  Flexible(
                                    child: Text(
                                      cityText,
                                      style: AppTypography.subtitle.copyWith(
                                        fontSize: 12.5,
                                        color: t.textSecondary,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  InkWell(
                                    borderRadius: BorderRadius.circular(99),
                                    onTap: () => _showLocationVisibilityPicker(
                                      context,
                                      state,
                                    ),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 3,
                                      ),
                                      decoration: BoxDecoration(
                                        color: t.surfaceTint,
                                        borderRadius: BorderRadius.circular(99),
                                        border: Border.all(
                                          color: t.borderSubtle,
                                          width: 0.85,
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Icon(
                                            Icons.lock_outline_rounded,
                                            size: 11.5,
                                            color: t.primary,
                                          ),
                                          const SizedBox(width: 3),
                                          Text(
                                            locationVisibility,
                                            style: TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w700,
                                              color: t.primary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            const SizedBox(height: 10),
                            SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: Row(
                                children: [
                                  ...interestsList.map(
                                    (interest) => Padding(
                                      padding: const EdgeInsets.only(right: 6),
                                      child: SakhiChip(
                                        label: interest,
                                        onTap: () => Navigator.of(context).push(
                                          MaterialPageRoute<void>(
                                            builder: (_) => SearchResultsScreen(
                                              initialQuery: '#$interest',
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                  SakhiChip(
                                    label: '+ Add',
                                    isOutlinedAction: true,
                                    onTap: () => _navigateTo(
                                      context,
                                      AppRoutes.editProfile,
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            // 4. Full-Width Clean Instagram Action Buttons Row: Edit Profile & Share Profile
                            const SizedBox(height: 14),
                            Row(
                              children: [
                                Expanded(
                                  child: SizedBox(
                                    height: 38,
                                    child: FilledButton.tonal(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: isDark
                                            ? t.elevatedSurface
                                            : t.surfaceTint,
                                        foregroundColor: t.textPrimary,
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 12,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius:
                                              BorderRadius.circular(10),
                                          side: BorderSide(
                                            color: t.borderSubtle,
                                            width: 0.85,
                                          ),
                                        ),
                                      ),
                                      onPressed: () => _navigateTo(
                                        context,
                                        AppRoutes.editProfile,
                                      ),
                                      child: const Text(
                                        'Edit Profile',
                                        style: TextStyle(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: SizedBox(
                                    height: 38,
                                    child: FilledButton.tonal(
                                      style: FilledButton.styleFrom(
                                        backgroundColor: isDark
                                            ? t.elevatedSurface
                                            : t.surfaceTint,
                                        foregroundColor: t.textPrimary,
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 12,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius:
                                              BorderRadius.circular(10),
                                          side: BorderSide(
                                            color: t.borderSubtle,
                                            width: 0.85,
                                          ),
                                        ),
                                      ),
                                      onPressed: _shareProfile,
                                      child: const Text(
                                        'Share Profile',
                                        style: TextStyle(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      // 5. Instagram Tab Bar (Posts | Saved | Circles)
                      const SizedBox(height: 16),
                      Container(
                        decoration: BoxDecoration(
                          border: Border(
                            top: BorderSide(color: t.divider, width: 0.8),
                            bottom: BorderSide(color: t.divider, width: 0.8),
                          ),
                        ),
                        child: Row(
                          children: [
                            _ProfileTabButton(
                              icon: Icons.grid_on_rounded,
                              label: 'Posts',
                              isSelected: _selectedTabIndex == 0,
                              onTap: () => _selectProfileTab(0),
                            ),
                            _ProfileTabButton(
                              icon: Icons.bookmark_border_rounded,
                              label: 'Saved',
                              isSelected: _selectedTabIndex == 1,
                              onTap: () => _selectProfileTab(1),
                            ),
                            _ProfileTabButton(
                              icon: Icons.groups_outlined,
                              label: 'Circles',
                              isSelected: _selectedTabIndex == 2,
                              onTap: () => _selectProfileTab(2),
                            ),
                          ],
                        ),
                      ),
                      if (profileVisual.instagramScrollEnabled &&
                          (_selectedTabIndex == 0 || _selectedTabIndex == 1))
                        Padding(
                          padding: const EdgeInsets.fromLTRB(
                            AppSpacing.screenPaddingH,
                            8,
                            AppSpacing.screenPaddingH,
                            6,
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              SegmentedButton<bool>(
                                showSelectedIcon: false,
                                style: const ButtonStyle(
                                  visualDensity: VisualDensity.compact,
                                  padding: WidgetStatePropertyAll(
                                    EdgeInsets.symmetric(horizontal: 10),
                                  ),
                                ),
                                segments: const [
                                  ButtonSegment<bool>(
                                    value: false,
                                    icon: Icon(Icons.grid_view_rounded, size: 15),
                                    label: Text('Grid'),
                                  ),
                                  ButtonSegment<bool>(
                                    value: true,
                                    icon: Icon(
                                      Icons.view_agenda_outlined,
                                      size: 15,
                                    ),
                                    label: Text('Feed'),
                                  ),
                                ],
                                selected: <bool>{_showInstagramFeedList},
                                onSelectionChanged: (sel) => setState(
                                  () => _showInstagramFeedList = sel.first,
                                ),
                              ),
                            ],
                          ),
                        )
                      else
                        const SizedBox(height: 2),
                    ],
                  ),
                ),
                tabSliver,
                const SliverToBoxAdapter(child: SizedBox(height: 132)),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildTabContentSliver(
    BuildContext context,
    SakhiPrototypeState state, {
    required bool instagramScrollEnabled,
  }) {
    final t = context.sakhiTheme;
    if (_selectedTabIndex == 0) {
      final ownPosts = state.profilePosts
          .where(
            (post) =>
                post.id.isNotEmpty &&
                !post.id.startsWith('11111111-1111-4111-8111-') &&
                post.authorAccountId == state.currentUser.accountId &&
                (state.currentUser.username.isEmpty ||
                    post.authorUsername.isEmpty ||
                    post.authorUsername.replaceFirst('@', '').toLowerCase() ==
                        state.currentUser.username
                            .replaceFirst('@', '')
                            .toLowerCase() ||
                    post.isOwnPost == true),
          )
          .toList(growable: false);
      if (ownPosts.isEmpty) {
        return SliverPadding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.screenPaddingH,
            14,
            AppSpacing.screenPaddingH,
            0,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.grid_on_outlined,
              illustrationAsset: AppAssets.emptyPostsIllustration,
              title: 'No Posts Yet',
              message:
                  'Share your first photo, thought, or question with the RR community.',
              actionLabel: '+ Create First Post',
              onAction:
                  widget.onCreateTap ??
                  () => _navigateTo(context, AppRoutes.community),
            ),
          ),
        );
      }
      return _buildPostsSliver(
        context,
        state,
        ownPosts,
        isSavedGrid: false,
        instagramScrollEnabled: instagramScrollEnabled,
      );
    } else if (_selectedTabIndex == 1) {
      if (_loadingSavedPosts) {
        return const SliverToBoxAdapter(
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: SakhiQuoteLoader.inline(
              statusLabel: 'Loading your saved posts…',
            ),
          ),
        );
      }
      if (_savedPostsUnavailable) {
        return SliverPadding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.screenPaddingH,
            14,
            AppSpacing.screenPaddingH,
            0,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.cloud_off_outlined,
              title: 'Saved posts could not be loaded',
              message:
                  'RR could not retrieve your saved posts. They have not been cleared.',
              actionLabel: 'Retry',
              onAction: () => _loadSavedPosts(retryConnection: true),
            ),
          ),
        );
      }
      final saved = _savedPosts
          .where((post) => post.isSaved)
          .toList(growable: false);
      if (saved.isEmpty) {
        return SliverPadding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.screenPaddingH,
            14,
            AppSpacing.screenPaddingH,
            0,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.bookmark_border_rounded,
              illustrationAsset: AppAssets.emptySavedIllustration,
              title: 'No Saved Posts',
              message:
                  'Bookmark inspiring stories, safety guides, and wellness tips to revisit anytime.',
              actionLabel: 'Explore Community',
              onAction: widget.onNavigateTab != null
                  ? () => widget.onNavigateTab!(2)
                  : () => _navigateTo(context, AppRoutes.community),
            ),
          ),
        );
      }
      return _buildPostsSliver(
        context,
        state,
        saved,
        isSavedGrid: true,
        instagramScrollEnabled: instagramScrollEnabled,
      );
    } else {
      final joinedGroups = state.groups
          .where((g) => g.isJoined || state.isCircleJoined(g.name))
          .toList(growable: false);
      if (joinedGroups.isEmpty) {
        return SliverPadding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.screenPaddingH,
            14,
            AppSpacing.screenPaddingH,
            0,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.groups_outlined,
              illustrationAsset: AppAssets.emptyGroupsIllustration,
              title: 'Not in Any Circles Yet',
              message:
                  'Join circles that match your career, wellness, and local community interests.',
              actionLabel: 'Browse Circles',
              onAction: widget.onNavigateTab != null
                  ? () => widget.onNavigateTab!(1)
                  : () => _navigateTo(context, AppRoutes.explore),
            ),
          ),
        );
      }
      return SliverPadding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screenPaddingH,
          12,
          AppSpacing.screenPaddingH,
          0,
        ),
        sliver: SliverList.builder(
          itemCount: joinedGroups.length,
          itemBuilder: (context, idx) {
            final group = joinedGroups[idx];
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: SakhiCard(
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: t.surfaceTint,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Icon(Icons.groups_rounded, color: t.primary),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(group.name, style: AppTypography.cardTitle),
                          const SizedBox(height: 2),
                          Text(
                            '${group.membersCount} member(s) • ${group.description}',
                            style: AppTypography.subtitle,
                          ),
                        ],
                      ),
                    ),
                    SakhiJoinCircleButton(circleName: group.name),
                  ],
                ),
              ),
            );
          },
        ),
      );
    }
  }

  Widget _buildPostsSliver(
    BuildContext context,
    SakhiPrototypeState state,
    List<FeedPostModel> posts, {
    required bool isSavedGrid,
    required bool instagramScrollEnabled,
  }) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (instagramScrollEnabled && _showInstagramFeedList) {
      return SliverList.builder(
        itemCount: posts.length,
        itemBuilder: (context, index) {
          final post = posts[index];
          return FeedPostCard(
            key: ValueKey<String>('profile_ig_feed_${post.id}'),
            post: post,
            showVerifiedCheck: true,
            onLikeTap: () => state.togglePostLike(post),
            onSaveTap: () async {
              final ok = await state.togglePostSaved(post);
              if (mounted && isSavedGrid && !post.isSaved) {
                setState(() {
                  _savedPosts = _savedPosts
                      .where((p) => p.id != post.id)
                      .toList(growable: false);
                });
              }
              return ok;
            },
          );
        },
      );
    }

    // Authentic Instagram 3-column 1:1 square grid with crisp hairline dividers
    final width = MediaQuery.sizeOf(context).width;
    final columns = width >= 560 ? 4 : 3;
    return SliverGrid.builder(
      itemCount: posts.length,
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: columns,
        crossAxisSpacing: 1.5,
        mainAxisSpacing: 1.5,
        childAspectRatio: 1.0,
      ),
      itemBuilder: (context, index) {
        final post = posts[index];
        final source = post.imageAsset?.trim() ?? '';
        final isVideo = (post.mediaContentType ?? '').contains('video');
        Widget thumbnail;
        if (source.isEmpty) {
          thumbnail = Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: isDark
                    ? const [Color(0xFF281834), Color(0xFF1F1228)]
                    : const [Color(0xFFFDF2F7), Color(0xFFF3E6FA)],
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 6,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: isDark
                        ? t.surfaceTint
                        : Colors.white.withValues(alpha: 0.85),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    (post.categoryBadge ?? post.categorySlug).replaceAll(
                      '_',
                      ' ',
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 8.5,
                      fontWeight: FontWeight.w800,
                      color: t.primary,
                    ),
                  ),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Text(
                      post.content.trim().isNotEmpty
                          ? post.content.trim()
                          : 'Community Post',
                      maxLines: 4,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10.5,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                        color: t.textPrimary,
                      ),
                    ),
                  ),
                ),
                Row(
                  children: [
                    Icon(
                      Icons.favorite_rounded,
                      size: 11,
                      color: t.accentRose,
                    ),
                    const SizedBox(width: 3),
                    Text(
                      '${post.likesCount}',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        color: t.textSecondary,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Icon(
                      Icons.chat_bubble_outline_rounded,
                      size: 11,
                      color: t.primary,
                    ),
                    const SizedBox(width: 3),
                    Text(
                      '${post.comments.isNotEmpty ? post.comments.length : post.commentsCount}',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        color: t.textSecondary,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          );
        } else if (source.startsWith('http://') ||
            source.startsWith('https://') ||
            source.startsWith('/api/v1/')) {
          thumbnail = SakhiRemoteMediaImage(
            source: source,
            fit: BoxFit.cover,
          );
        } else {
          thumbnail = Image.asset(
            source,
            fit: BoxFit.cover,
            filterQuality: FilterQuality.high,
            errorBuilder: (_, _, _) => Container(
              color: t.surfaceTint,
              alignment: Alignment.center,
              child: Icon(Icons.broken_image_outlined, color: t.textMuted),
            ),
          );
        }
        return Semantics(
          button: true,
          label: 'Open post by ${post.authorName}',
          child: InkWell(
            onTap: () {
              if (instagramScrollEnabled) {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => SakhiInstagramPostFeedViewer(
                      title: isSavedGrid ? 'Saved Posts' : 'Posts',
                      posts: posts,
                      initialIndex: index,
                    ),
                  ),
                );
                return;
              }
              showDialog<void>(
                context: context,
                builder: (dialogContext) => Dialog(
                  backgroundColor: Colors.transparent,
                  insetPadding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 24,
                  ),
                  child: AnimatedBuilder(
                    animation: state,
                    builder: (context, _) => SingleChildScrollView(
                      padding: const EdgeInsets.all(4),
                      child: FeedPostCard(
                        post: post,
                        showVerifiedCheck: true,
                        onLikeTap: () => state.togglePostLike(post),
                        onSaveTap: () async {
                          final ok = await state.togglePostSaved(post);
                          if (mounted) {
                            setState(() {
                              if (!post.isSaved) {
                                _savedPosts = _savedPosts
                                    .where((p) => p.id != post.id)
                                    .toList(growable: false);
                              }
                            });
                          }
                          if (isSavedGrid &&
                              !post.isSaved &&
                              dialogContext.mounted) {
                            Navigator.of(dialogContext).pop();
                          }
                          return ok;
                        },
                      ),
                    ),
                  ),
                ),
              );
            },
            child: DecoratedBox(
              decoration: BoxDecoration(color: t.cardSurface),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  thumbnail,
                  if (isVideo)
                    Center(
                      child: Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.55),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.play_arrow_rounded,
                          color: Colors.white,
                          size: 20,
                        ),
                      ),
                    ),
                  if (source.isNotEmpty)
                    Positioned(
                      right: 6,
                      top: 6,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.48),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(4),
                          child: Icon(
                            isSavedGrid
                                ? Icons.bookmark_rounded
                                : Icons.collections_outlined,
                            color: Colors.white,
                            size: 12,
                          ),
                        ),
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

class _ProfileStatColumn extends StatelessWidget {
  final String count;
  final String label;
  final VoidCallback onTap;

  const _ProfileStatColumn({
    required this.count,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              count,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: t.textPrimary,
                height: 1.15,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w500,
                color: t.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileTabButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _ProfileTabButton({
    required this.icon,
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final color = isSelected ? t.textPrimary : t.textMuted;
    return Expanded(
      child: InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: isSelected ? t.textPrimary : Colors.transparent,
                width: 1.8,
              ),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 19, color: color),
              const SizedBox(width: 5),
              Text(
                label,
                style: AppTypography.bodyMedium.copyWith(
                  color: color,
                  fontSize: 13,
                  fontWeight: isSelected ? FontWeight.w800 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
