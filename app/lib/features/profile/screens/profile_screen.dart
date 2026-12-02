import 'dart:typed_data';
import '../../../core/widgets/sakhi_quote_loader.dart';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/config/sakhi_visual_config_service.dart';
import '../../../core/constants/app_assets.dart';
import '../../../core/constants/mock_data.dart';
import '../../../core/navigation/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/theme/sakhi_theme_extension.dart';
import '../../../core/widgets/sakhi_avatar.dart';
import '../../../core/widgets/sakhi_brand_header.dart';
import '../../../core/widgets/sakhi_buttons.dart';
import '../../../core/widgets/sakhi_card.dart';
import '../../../core/widgets/sakhi_chip.dart';
import '../../../core/widgets/sakhi_empty_state.dart';
import '../../../core/widgets/sakhi_instagram_post_feed_viewer.dart';
import '../../../core/widgets/sakhi_remote_media_image.dart';
import '../../../core/widgets/sakhi_visual_asset_image.dart';
import '../../business/screens/business_hub_screen.dart';
import '../../community/widgets/feed_post_card.dart';
import '../../explore/screens/explore_discovery_screens.dart';

/// Screens 05 & 06 — Populated User Profile & Profile Tabs Empty States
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
  int _selectedTabIndex = 0; // 0: Posts, 1: Saved, 2: Groups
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
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.cardSurface,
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
                    color: AppColors.borderSubtle,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'Update Profile Photo',
                style: AppTypography.sectionTitle,
              ),
              const SizedBox(height: 8),
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined),
                title: const Text('Take a Photo'),
                onTap: () {
                  Navigator.pop(sheetContext);
                  _pickAndUploadProfilePhoto(ImageSource.camera);
                },
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('Choose from Gallery'),
                onTap: () {
                  Navigator.pop(sheetContext);
                  _pickAndUploadProfilePhoto(ImageSource.gallery);
                },
              ),
              ListTile(
                leading: const Icon(Icons.face_retouching_natural_outlined),
                title: const Text('Use an Illustrated Sakhi Avatar'),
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
              const SizedBox(height: 4),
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
        maxWidth: 1600,
        maxHeight: 1600,
        imageQuality: 86,
      );
      if (file == null || !mounted) return;

      final extension = file.name.toLowerCase().split('.').last;
      final contentType = switch (extension) {
        'jpg' || 'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'webp' => 'image/webp',
        _ => null,
      };
      if (contentType == null) {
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

      final confirmedCrop = await _showSquareCropAndExifPreviewDialog(
        rawBytes,
        file.name,
      );
      if (confirmedCrop != true || !mounted) return;
      final bytes = _stripJpegExifSegments(rawBytes);

      setState(() => _profilePhotoUploading = true);
      final result = await SakhiPrototypeState.instance.uploadMediaFile(
        purpose: 'avatar',
        fileName: file.name,
        fileBytes: bytes,
        contentType: contentType,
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
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Profile photo updated.')));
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


  /// Strips JPEG APP1 (EXIF/GPS) segments client-side before upload (Section 8.1)
  Uint8List _stripJpegExifSegments(Uint8List input) {
    if (input.length < 4 || input[0] != 0xFF || input[1] != 0xD8) {
      return input;
    }
    final out = BytesBuilder(copy: false);
    out.add(<int>[0xFF, 0xD8]);
    var i = 2;
    while (i + 3 < input.length) {
      if (input[i] != 0xFF) {
        out.add(Uint8List.sublistView(input, i));
        break;
      }
      final marker = input[i + 1];
      if (marker == 0xDA || marker == 0xD9) {
        out.add(Uint8List.sublistView(input, i));
        break;
      }
      final segLen = (input[i + 2] << 8) | input[i + 3];
      if (segLen < 2 || i + 2 + segLen > input.length) {
        out.add(Uint8List.sublistView(input, i));
        break;
      }
      // Skip APP1 (0xE1 = EXIF/XMP) and APP13 (0xED = IPTC)
      if (marker != 0xE1 && marker != 0xED) {
        out.add(Uint8List.sublistView(input, i, i + 2 + segLen));
      }
      i += 2 + segLen;
    }
    return out.takeBytes();
  }

  Future<bool?> _showSquareCropAndExifPreviewDialog(
    Uint8List imageBytes,
    String fileName,
  ) {
    var quarterTurns = 0;
    return showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (dCtx, setDialogState) => Dialog(
          backgroundColor: AppColors.cardSurface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
          ),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text(
                  'Crop & Adjust Profile Photo (1:1)',
                  style: AppTypography.sectionTitle,
                ),
                const SizedBox(height: 4),
                const Text(
                  'Pinch to zoom and pan inside the circular frame. Camera & GPS EXIF metadata are automatically scrubbed.',
                  textAlign: TextAlign.center,
                  style: AppTypography.caption,
                ),
                const SizedBox(height: 14),
                ClipOval(
                  child: Container(
                    width: 220,
                    height: 220,
                    color: Colors.black12,
                    child: InteractiveViewer(
                      minScale: 1.0,
                      maxScale: 3.5,
                      child: RotatedBox(
                        quarterTurns: quarterTurns,
                        child: Image.memory(
                          imageBytes,
                          fit: BoxFit.cover,
                          width: 220,
                          height: 220,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    TextButton.icon(
                      onPressed: () => setDialogState(
                        () => quarterTurns = (quarterTurns + 3) % 4,
                      ),
                      icon: const Icon(Icons.rotate_left_rounded, size: 18),
                      label: const Text('Rotate Left'),
                    ),
                    TextButton.icon(
                      onPressed: () => setDialogState(
                        () => quarterTurns = (quarterTurns + 1) % 4,
                      ),
                      icon: const Icon(Icons.rotate_right_rounded, size: 18),
                      label: const Text('Rotate Right'),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => Navigator.pop(ctx, false),
                        child: const Text('Cancel'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FilledButton.icon(
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.primaryPurple,
                        ),
                        onPressed: () => Navigator.pop(ctx, true),
                        icon: const Icon(Icons.cloud_upload_rounded, size: 17),
                        label: const Text('Save Photo'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _showAvatarLightbox() {
    final source = SakhiPrototypeState.instance.currentUser.avatarAsset.trim();
    if (source.isEmpty) return;
    final isRemote =
        source.startsWith('http://') ||
        source.startsWith('https://') ||
        source.startsWith('/api/v1/');
    showDialog<void>(
      context: context,
      builder: (dialogContext) => Dialog(
        backgroundColor: AppColors.cardSurface,
        insetPadding: const EdgeInsets.all(18),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: InteractiveViewer(
            minScale: 1,
            maxScale: 3,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: isRemote
                  ? SakhiRemoteMediaImage(
                      source: source,
                      fit: BoxFit.contain,
                      width: MediaQuery.sizeOf(dialogContext).width - 56,
                      height: MediaQuery.sizeOf(dialogContext).height * 0.66,
                      errorBuilder: (_, _, _) => const SizedBox(
                        height: 240,
                        child: Center(
                          child: Text('Profile photo is unavailable.'),
                        ),
                      ),
                    )
                  : Image.asset(
                      AppAssets.forKey(source),
                      fit: BoxFit.contain,
                      width: MediaQuery.sizeOf(dialogContext).width - 56,
                      height: MediaQuery.sizeOf(dialogContext).height * 0.66,
                      errorBuilder: (_, _, _) => const SizedBox(
                        height: 240,
                        child: Center(
                          child: Text('Profile photo is unavailable.'),
                        ),
                      ),
                    ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _showLocationVisibilityPicker(
    BuildContext context,
    SakhiPrototypeState state,
  ) async {
    final current = state.privacySettings.firstWhere(
      (setting) => setting.id == 'show_location',
    );
    final selected = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: AppColors.cardSurface,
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
                    color: const Color(0xFFD3BFE0),
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Location Visibility',
                style: AppTypography.sectionTitle,
              ),
              const SizedBox(height: 5),
              const Text(
                'Sakhi only shares a general city label, never your live GPS location.',
                textAlign: TextAlign.center,
                style: AppTypography.subtitle,
              ),
              const SizedBox(height: 12),
              ...current.options.map((option) {
                final isSelected = current.selectedValue == option;
                return ListTile(
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  tileColor: isSelected
                      ? AppColors.pastelLavender
                      : Colors.transparent,
                  leading: Icon(
                    option == 'Hide Location'
                        ? Icons.location_off_outlined
                        : option == 'Followers Only'
                        ? Icons.people_alt_outlined
                        : Icons.verified_user_outlined,
                    color: AppColors.primaryPurple,
                  ),
                  title: Text(option, style: AppTypography.bodyMedium),
                  trailing: isSelected
                      ? const Icon(
                          Icons.check_circle_rounded,
                          color: AppColors.primaryPurple,
                        )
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
    if (selected == null || !mounted) return;
    if (selected == current.selectedValue) return;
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
    final handle = user.username.isEmpty ? '@sakhi_member' : user.username;
    try {
      await SharePlus.instance.share(
        ShareParams(
          text:
              'Connect with me on Sakhi, a community for women. My handle is $handle.',
          subject: 'My Sakhi profile',
        ),
      );
    } catch (_) {
      if (!mounted) return;
      await Clipboard.setData(
        ClipboardData(text: 'Connect with me on Sakhi. My handle is $handle.'),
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
        final profileVisual = visualService.config.profilePage;
        final user = state.currentUser;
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
                      SakhiBrandHeader(
                        title: 'Profile',
                        useShieldEmblem: true,
                        actions: [
                          IconButton(
                            tooltip: 'Women-Owned Business Pages',
                            icon: Icon(
                              Icons.storefront_outlined,
                              color: t.primary,
                              size: 24,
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
                            tooltip: 'Privacy & Account Settings',
                            icon: Icon(
                              Icons.settings_outlined,
                              color: t.primary,
                              size: 24,
                            ),
                            onPressed: () =>
                                _navigateTo(context, AppRoutes.privacySettings),
                          ),
                        ],
                      ),

                      if (_profilePhotoUploading)
                        Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppSpacing.screenPaddingH,
                          ),
                          child: LinearProgressIndicator(
                            color: t.primary,
                            minHeight: 3,
                          ),
                        ),

                      // Compact Floral / Admin Banner + Overlapping Avatar + Right Share Icon Button
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.screenPaddingH,
                        ),
                        child: SizedBox(
                          height: 152,
                          child: Stack(
                            alignment: Alignment.topCenter,
                            clipBehavior: Clip.none,
                            children: [
                              ClipRRect(
                                borderRadius: BorderRadius.circular(22),
                                child: SizedBox(
                                  height: 104,
                                  width: double.infinity,
                                  child: SakhiVisualAssetImage(
                                    key: const Key('profile-dynamic-banner'),
                                    remoteUrl: profileVisual.bannerImageUrl,
                                    fallbackAsset:
                                        AppAssets.profileHeaderBanner,
                                    height: 104,
                                    fit: BoxFit.cover,
                                    fallbackBuilder: (_) =>
                                        Container(color: AppColors.pastelPink),
                                  ),
                                ),
                              ),
                              Positioned(
                                top: 42,
                                child: SakhiAvatar(
                                  imageAsset: user.avatarAsset,
                                  fallbackLabel: user.displayName,
                                  size: 104,
                                  borderWidth: 3.5,
                                  showEditCameraBadge: true,
                                  onAvatarTap: _showAvatarLightbox,
                                  onCameraTap: _showProfilePhotoOptions,
                                ),
                              ),
                              Positioned(
                                right: 6,
                                bottom: 6,
                                child: Material(
                                  color: t.surfaceTint,
                                  shape: CircleBorder(
                                    side: BorderSide(color: t.borderSubtle),
                                  ),
                                  child: IconButton(
                                    tooltip: 'Share Profile',
                                    constraints: const BoxConstraints.tightFor(
                                      width: 38,
                                      height: 38,
                                    ),
                                    padding: EdgeInsets.zero,
                                    icon: Icon(
                                      Icons.share_outlined,
                                      size: 18,
                                      color: t.primary,
                                    ),
                                    onPressed: _shareProfile,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),

                      const SizedBox(height: 6),
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.screenPaddingH,
                        ),
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Flexible(
                                  child: Text(
                                    user.displayName,
                                    textAlign: TextAlign.center,
                                    style: AppTypography.appBarTitle.copyWith(
                                      fontSize: 21,
                                      color: t.textPrimary,
                                    ),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                const SizedBox(width: 5),
                                Icon(
                                  Icons.verified_rounded,
                                  color: t.primary,
                                  size: 20,
                                ),
                              ],
                            ),
                            const SizedBox(height: 2),
                            Text(
                              user.username.isEmpty ? '@member' : user.username,
                              style: AppTypography.subtitle.copyWith(
                                color: t.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                SakhiPillButton(
                                  label: 'Edit Profile',
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 24,
                                    vertical: 9,
                                  ),
                                  onPressed: () => _navigateTo(
                                    context,
                                    AppRoutes.editProfile,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                OutlinedButton.icon(
                                  onPressed: () => Navigator.of(context).push(
                                    MaterialPageRoute<void>(
                                      builder: (_) =>
                                          const WomenBusinessHubScreen(
                                            showBackButton: true,
                                          ),
                                    ),
                                  ),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: const Color(0xFFB45309),
                                    side: const BorderSide(
                                      color: Color(0xFFE6C88A),
                                    ),
                                    backgroundColor: const Color(0xFFFFF8EE),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                      vertical: 8,
                                    ),
                                  ),
                                  icon: const Icon(
                                    Icons.storefront_rounded,
                                    size: 16,
                                  ),
                                  label: Text(
                                    state.myBusinessPage != null
                                        ? 'My Business'
                                        : 'Business Hub',
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 14),
                      // Posts | Followers | Following Card
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.screenPaddingH,
                        ),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          decoration: BoxDecoration(
                            color: t.surface,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: t.borderSubtle),
                            boxShadow: [
                              BoxShadow(
                                color: t.primary.withValues(alpha: 0.04),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                            children: [
                              _ProfileStatColumn(
                                count: '${user.postsCount}',
                                label: 'Posts',
                                onTap: () => _selectProfileTab(0),
                              ),
                              Container(
                                height: 28,
                                width: 1,
                                color: t.divider,
                              ),
                              _ProfileStatColumn(
                                count: '${user.followersCount}',
                                label: 'Followers',
                                onTap: () =>
                                    _navigateTo(context, AppRoutes.followers),
                              ),
                              Container(
                                height: 28,
                                width: 1,
                                color: t.divider,
                              ),
                              _ProfileStatColumn(
                                count: '${user.followingCount}',
                                label: 'Following',
                                onTap: () =>
                                    _navigateTo(context, AppRoutes.following),
                              ),
                            ],
                          ),
                        ),
                      ),

                      const SizedBox(height: 14),
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppSpacing.screenPaddingH,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              bioText,
                              style: AppTypography.bodyRegular.copyWith(
                                color: t.textPrimary,
                              ),
                            ),
                            if (locationVisibility != 'Hide Location') ...[
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Icon(
                                    Icons.location_on_outlined,
                                    size: 17,
                                    color: t.primary,
                                  ),
                                  const SizedBox(width: 4),
                                  Expanded(
                                    child: Text(
                                      cityText,
                                      style: AppTypography.bodyMedium.copyWith(
                                        fontSize: 13,
                                        color: t.textPrimary,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  InkWell(
                                    borderRadius: BorderRadius.circular(99),
                                    onTap: () => _showLocationVisibilityPicker(
                                      context,
                                      state,
                                    ),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: t.surfaceTint,
                                        borderRadius: BorderRadius.circular(99),
                                        border: Border.all(
                                          color: t.borderSubtle,
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Icon(
                                            Icons.lock_outline_rounded,
                                            size: 13,
                                            color: t.primary,
                                          ),
                                          const SizedBox(width: 4),
                                          Text(
                                            locationVisibility,
                                            style: TextStyle(
                                              fontSize: 11,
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
                            const SizedBox(height: 12),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                ...interestsList.map(
                                  (interest) => SakhiChip(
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
                          ],
                        ),
                      ),

                      const SizedBox(height: 16),
                      Container(
                        decoration: BoxDecoration(
                          border: Border(bottom: BorderSide(color: t.divider)),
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
                              label: 'Groups',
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
                            10,
                            AppSpacing.screenPaddingH,
                            2,
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              SegmentedButton<bool>(
                                showSelectedIcon: false,
                                style: ButtonStyle(
                                  visualDensity: VisualDensity.compact,
                                  padding: const WidgetStatePropertyAll(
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
                                    icon: Icon(Icons.view_agenda_outlined, size: 15),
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
                        ),
                      const SizedBox(height: 10),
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
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.screenPaddingH,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.grid_on_outlined,
              illustrationAsset: AppAssets.emptyPostsIllustration,
              title: 'No Posts Yet',
              message:
                  'Share your first photo, thought, or question with the Sakhi community.',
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
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.screenPaddingH,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.cloud_off_outlined,
              title: 'Saved posts could not be loaded',
              message:
                  'Sakhi could not retrieve your saved posts. They have not been cleared.',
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
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.screenPaddingH,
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
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.screenPaddingH,
          ),
          sliver: SliverToBoxAdapter(
            child: SakhiEmptyState(
              icon: Icons.groups_outlined,
              illustrationAsset: AppAssets.emptyGroupsIllustration,
              title: 'Not in Any Groups Yet',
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
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.screenPaddingH,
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
                        color: AppColors.pastelLavender,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(
                        Icons.groups_rounded,
                        color: AppColors.primaryPurple,
                      ),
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

    final width = MediaQuery.sizeOf(context).width;
    final columns = width >= 560 ? 4 : 3;
    return SliverPadding(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.screenPaddingH,
      ),
      sliver: SliverGrid.builder(
        itemCount: posts.length,
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: columns,
          crossAxisSpacing: 6,
          mainAxisSpacing: 6,
          childAspectRatio: 1,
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
                gradient: const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xFFFDF2F7), Color(0xFFF3E6FA)],
                ),
                border: Border.all(color: AppColors.borderSubtle),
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
                      color: Colors.white.withValues(alpha: 0.85),
                      borderRadius: BorderRadius.circular(99),
                    ),
                    child: Text(
                      (post.categoryBadge ?? post.categorySlug).replaceAll(
                        '_',
                        ' ',
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 8.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primaryPurple,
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
                        style: const TextStyle(
                          fontSize: 10.5,
                          height: 1.25,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      const Icon(
                        Icons.favorite_rounded,
                        size: 11,
                        color: AppColors.heartPink,
                      ),
                      const SizedBox(width: 3),
                      Text(
                        '${post.likesCount}',
                        style: const TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textSecondary,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Icon(
                        Icons.chat_bubble_outline_rounded,
                        size: 11,
                        color: AppColors.primaryPurple,
                      ),
                      const SizedBox(width: 3),
                      Text(
                        '${post.comments.isNotEmpty ? post.comments.length : post.commentsCount}',
                        style: const TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textSecondary,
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
            thumbnail = SakhiRemoteMediaImage(source: source);
          } else {
            thumbnail = Image.asset(
              source,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Container(
                color: AppColors.pastelPink,
                alignment: Alignment.center,
                child: const Icon(Icons.broken_image_outlined),
              ),
            );
          }
          return Semantics(
            button: true,
            label: 'Open post by ${post.authorName}',
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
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
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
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
                            color: Colors.black.withValues(alpha: 0.45),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(4),
                            child: Icon(
                              isSavedGrid
                                  ? Icons.bookmark_rounded
                                  : Icons.collections_outlined,
                              color: Colors.white,
                              size: 13,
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
      ),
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
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        child: Column(
          children: [
            Text(
              count,
              style: AppTypography.sectionTitle.copyWith(fontSize: 18),
            ),
            const SizedBox(height: 2),
            Text(label, style: AppTypography.subtitle),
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
    final color = isSelected ? AppColors.primaryPurple : AppColors.textMuted;
    return Expanded(
      child: InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: isSelected
                    ? AppColors.primaryPurple
                    : Colors.transparent,
                width: 2.5,
              ),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 17, color: color),
              const SizedBox(width: 5),
              Text(
                label,
                style: AppTypography.bodyMedium.copyWith(
                  color: color,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
