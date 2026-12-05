import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'core/branding/app_brand.dart';
import 'core/config/sakhi_policy_documents_service.dart';
import 'core/config/sakhi_visual_asset_cache.dart';
import 'core/config/sakhi_visual_config_service.dart';
import 'core/constants/mock_data.dart';
import 'core/navigation/app_navigation_shell.dart';
import 'core/navigation/app_routes.dart';
import 'core/preview/sakhi_web_preview_bridge.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/sakhi_design_system.dart';
import 'core/theme/sakhi_theme_controller.dart';
import 'core/theme/sakhi_theme_extension.dart';
import 'core/widgets/sakhi_quote_loader.dart';
import 'features/account_security/screens/account_security_screen.dart';
import 'features/auth/auth_service.dart';
import 'features/auth/auth_service_factory.dart';
import 'features/auth/sakhi_auth_status_screen.dart';
import 'features/auth/sakhi_login_screen.dart';
import 'features/auth/sakhi_registration_screen.dart';
import 'features/auth/widgets/auth_widgets.dart';
import 'features/business/screens/business_hub_screen.dart';
import 'features/community/screens/community_screen.dart';
import 'features/complaints/screens/complaint_submission_wizard_screen.dart';
import 'features/complaints/screens/complaint_tracking_screens.dart';
import 'features/complaints/screens/discreet_complaint_hub_screen.dart';
import 'features/explore/screens/explore_screen.dart';
import 'features/followers/screens/followers_following_screen.dart';
import 'features/notifications/screens/messages_and_notifications_inbox_screens.dart';
import 'features/notifications/screens/notification_preferences_screen.dart';
import 'features/onboarding/sakhi_onboarding_screen.dart';
import 'features/profile/screens/edit_profile_screen.dart';
import 'features/profile/screens/profile_screen.dart';
import 'features/safety/screens/safety_screen.dart';
import 'features/settings/screens/more_options_menu_screen.dart';
import 'features/settings/screens/privacy_settings_screen.dart';
import 'features/wellness/screens/menstrual_cycle_tracker_screen.dart';
import 'features/wellness/screens/wellness_screen.dart';

const Color sakhiPlum = SakhiColors.plum;
const Color sakhiPurple = SakhiColors.purple;
const Color sakhiMutedPlum = SakhiColors.mutedPlum;
const Color sakhiBlush = SakhiColors.blush;

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  PaintingBinding.instance.imageCache
    ..maximumSize = 240
    ..maximumSizeBytes = 140 * 1024 * 1024;
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
      systemNavigationBarColor: Colors.transparent,
      systemNavigationBarDividerColor: Colors.transparent,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
  );
  runApp(const SakhiApp());
}

/// Shared preview home screen widget preserved for existing widget tests.
class SakhiHomeScreen extends StatelessWidget {
  const SakhiHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('RR Home')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          ListTile(
            tileColor: t.cardSurface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: BorderSide(color: t.borderSubtle, width: 0.85),
            ),
            leading: Icon(
              Icons.shield_outlined,
              color: t.primary,
            ),
            title: const Text('Safety & support'),
            subtitle: const Text('SOS check-ins, helplines & trusted contacts'),
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => Scaffold(
                    appBar: AppBar(
                      title: const Text('Safety & support preview'),
                    ),
                    body: const Padding(
                      padding: EdgeInsets.all(20),
                      child: Text(
                        'Safety & support preview — connected to RR service and backend integration.',
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}

class SakhiApp extends StatefulWidget {
  const SakhiApp({super.key, this.authService});

  final AuthService? authService;

  @override
  State<SakhiApp> createState() => _SakhiAppState();
}

class _SakhiAppState extends State<SakhiApp> {
  late final AuthService _authService;
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();

  @override
  void initState() {
    super.initState();
    SakhiWebPreviewController.instance.initialize();
    _authService = SakhiWebPreviewController.instance.isPreviewMode
        ? const DemoAuthService()
        : (widget.authService ?? authServiceForCurrentBuild());
    if (!SakhiWebPreviewController.instance.isPreviewMode) {
      if (SakhiVisualConfigService.instance.isBackendEnabled) {
        unawaited(SakhiThemeController.instance.hydrate());
      }
      unawaited(SakhiVisualConfigService.instance.refresh());
      unawaited(SakhiPolicyDocumentsService.instance.refresh());
    }
  }

  @override
  Widget build(BuildContext context) {
    final mergedTheme = Listenable.merge([
      SakhiVisualConfigService.instance,
      SakhiThemeController.instance,
    ]);
    return ListenableBuilder(
      listenable: mergedTheme,
      builder: (context, _) {
        final runtimeVisual = SakhiVisualConfigService.instance.config;
        final resolvedMode = SakhiThemeController.instance.effectiveThemeMode(
          runtimeVisual.defaultThemeMode,
        );
        return MaterialApp(
          navigatorKey: _navigatorKey,
          title: runtimeVisual.appName,
          debugShowCheckedModeBanner: false,
          theme: AppTheme.lightThemeWith(
            primaryColor: runtimeVisual.primaryColor,
            accentRoseColor: runtimeVisual.accentRoseColor,
            backgroundColor: runtimeVisual.backgroundColor,
            surfaceColor: runtimeVisual.surfaceColor,
          ),
          darkTheme: AppTheme.darkThemeWith(
            accentRoseColor: runtimeVisual.accentRoseColor,
          ),
          themeMode: resolvedMode,
          builder: (context, child) {
            final mq = MediaQuery.of(context);
            return MediaQuery(
              data: mq.copyWith(
                textScaler: mq.textScaler.clamp(
                  minScaleFactor: 0.85,
                  maxScaleFactor: 1.2,
                ),
              ),
              child: child ?? const SizedBox.shrink(),
            );
          },
          routes: {
            '/home': (_) => SakhiProtectedHomeGate(authService: _authService),
            '/dashboard': (_) => const AppNavigationShell(
              key: ValueKey<String>('sakhi_dashboard_shell'),
            ),
            AppRoutes.explore: (_) => const Scaffold(body: ExploreScreen()),
            AppRoutes.community: (_) => const Scaffold(body: CommunityScreen()),
            AppRoutes.wellness: (_) =>
                const WellnessScreen(showBackButton: true),
            AppRoutes.safety: (_) => const SafetyScreen(showBackButton: true),
            AppRoutes.profile: (_) => const Scaffold(body: ProfileScreen()),
            AppRoutes.memberProfile: (_) =>
                const Scaffold(body: ProfileScreen()),
            AppRoutes.editProfile: (_) => const EditProfileScreen(),
            AppRoutes.privacySettings: (_) => const PrivacySettingsScreen(),
            AppRoutes.notificationPreferences: (_) =>
                const NotificationPreferencesScreen(),
            AppRoutes.notificationsInbox: (_) =>
                const SakhiNotificationsInboxScreen(),
            AppRoutes.messagesInbox: (_) => const SakhiMessagesInboxScreen(),
            AppRoutes.followers: (_) => const FollowersFollowingScreen(),
            AppRoutes.following: (_) =>
                const FollowersFollowingScreen(initialFollowing: true),
            AppRoutes.groups: (_) => const Scaffold(body: ExploreScreen()),
            AppRoutes.myGroups: (_) => const Scaffold(body: ExploreScreen()),
            AppRoutes.accountSecurity: (_) => const AccountSecurityScreen(),
            AppRoutes.moreOptions: (_) => const MoreOptionsMenuScreen(),
            AppRoutes.discreetComplaintHub: (_) =>
                const DiscreetComplaintHubScreen(),
            AppRoutes.complaintWizard: (_) =>
                const ComplaintSubmissionWizardScreen(),
            AppRoutes.complaintTracker: (_) =>
                const ComplaintTrackingLookupScreen(),
            AppRoutes.complaintTrackingLookup: (_) =>
                const ComplaintTrackingLookupScreen(),
            AppRoutes.quickExitJournal: (_) =>
                const QuickExitWellnessCamouflageScreen(),
            AppRoutes.businessHub: (_) =>
                const WomenBusinessHubScreen(showBackButton: true),
            AppRoutes.businessCreate: (_) =>
                const BusinessRegistrationWizardScreen(forceCreateNew: true),
            AppRoutes.businessEnquiries: (_) =>
                const BusinessEnquiryInboxScreen(),
            AppRoutes.menstrualCycleTracker: (_) =>
                const MenstrualCycleTrackerScreen(),
          },
          home: SakhiWebPreviewController.instance.isPreviewMode
              ? SakhiWebLivePreviewHost(authService: _authService)
              : SakhiStartupRouter(authService: _authService),
        );
      },
    );
  }
}

class SakhiStartupRouter extends StatefulWidget {
  const SakhiStartupRouter({super.key, required this.authService});

  final AuthService authService;

  @override
  State<SakhiStartupRouter> createState() => _SakhiStartupRouterState();
}

class _SakhiStartupRouterState extends State<SakhiStartupRouter> {
  late Future<AuthAccountState?> _restoreFuture;
  AuthAccountState? _resolvedState;
  bool _continueWithoutRestore = false;
  bool _assetsPreloadTriggered = false;

  @override
  void initState() {
    super.initState();
    if (SakhiPrototypeState.instance.isBackendSynced &&
        SakhiPrototypeState.instance.currentUser.accountId.trim().isNotEmpty) {
      _resolvedState = AuthAccountState.existingAccount;
    }
    _restoreFuture = _runBootSequence();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_assetsPreloadTriggered) {
      _assetsPreloadTriggered = true;
      // Precache bundled high-DPI RR logo & hero banners synchronously into raster cache
      unawaited(
        SakhiVisualAssetCacheService.instance.preloadCriticalAssets(
          context,
          remoteTimeout: SakhiVisualConfigService.instance.isBackendEnabled
              ? const Duration(milliseconds: 1400)
              : Duration.zero,
        ),
      );
    }
  }

  Future<AuthAccountState?> _runBootSequence() async {
    final sessionFuture = widget.authService.restoreSession();
    if (SakhiVisualConfigService.instance.isBackendEnabled) {
      // Refresh visual config & warm remote hero/logo assets while splash is visible
      await SakhiVisualConfigService.instance.refresh();
      if (mounted) {
        await SakhiVisualAssetCacheService.instance.preloadCriticalAssets(
          context,
        );
      }
    }
    final val = await sessionFuture;
    if (mounted) {
      setState(() => _resolvedState = val);
    }
    return val;
  }

  void _retryRestore() {
    setState(() {
      _continueWithoutRestore = false;
      _resolvedState = null;
      _restoreFuture = _runBootSequence();
    });
  }

  Widget _onboarding(BuildContext context) {
    return SakhiOnboardingScreen(
      onGetStarted: () {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute<void>(
            builder: (_) =>
                SakhiRegistrationScreen(authService: widget.authService),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    if (_continueWithoutRestore) return _onboarding(context);
    if (_resolvedState == AuthAccountState.existingAccount) {
      return const AppNavigationShell(
        key: ValueKey<String>('sakhi_root_shell'),
      );
    }

    return FutureBuilder<AuthAccountState?>(
      future: _restoreFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done &&
            _resolvedState == null) {
          return const Scaffold(
            body: SakhiQuoteLoader.fullScreen(
              statusLabel: 'Restoring your verified RR session...',
            ),
          );
        }

        if (snapshot.hasError && _resolvedState == null) {
          return Scaffold(
            body: SafeArea(
              child: Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(28),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 420),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          AppBrand.appName,
                          style: TextStyle(
                            color: t.primary,
                            fontSize: 30,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 18),
                        Text(
                          'Could not check your saved session',
                          textAlign: TextAlign.center,
                          style: SakhiTypography.onboardingTitle.copyWith(
                            color: t.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'RR could not confirm the local session. Retry the connection, or continue to the welcome screen without treating the saved session as signed in.',
                          textAlign: TextAlign.center,
                          style: SakhiTypography.body.copyWith(
                            color: t.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 22),
                        FilledButton(
                          key: const Key('auth-session-retry-button'),
                          onPressed: _retryRestore,
                          child: const Text('Retry session check'),
                        ),
                        TextButton(
                          key: const Key('auth-session-continue-button'),
                          onPressed: () =>
                              setState(() => _continueWithoutRestore = true),
                          child: const Text('Continue to welcome screen'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          );
        }

        final restoredState = _resolvedState ?? snapshot.data;
        if (restoredState == AuthAccountState.existingAccount) {
          return const AppNavigationShell(
            key: ValueKey<String>('sakhi_root_shell'),
          );
        }
        if (restoredState != null) {
          return SakhiAuthStatusScreen(
            authService: widget.authService,
            accountState: restoredState,
            isRestoredSession: true,
          );
        }

        return _onboarding(context);
      },
    );
  }
}

class SakhiProtectedHomeGate extends StatefulWidget {
  const SakhiProtectedHomeGate({super.key, required this.authService});

  final AuthService authService;

  @override
  State<SakhiProtectedHomeGate> createState() => _SakhiProtectedHomeGateState();
}

class _SakhiProtectedHomeGateState extends State<SakhiProtectedHomeGate> {
  late Future<AuthAccountState?> _state;
  AuthAccountState? _cachedState;

  @override
  void initState() {
    super.initState();
    if (SakhiPrototypeState.instance.isBackendSynced &&
        SakhiPrototypeState.instance.currentUser.accountId.trim().isNotEmpty) {
      _cachedState = AuthAccountState.existingAccount;
    }
    _state = widget.authService.restoreSession().then((val) {
      if (mounted) {
        setState(() => _cachedState = val);
      }
      return val;
    });
  }

  void _recheck() {
    setState(() {
      _cachedState = null;
      _state = widget.authService.restoreSession().then((val) {
        if (mounted) {
          setState(() => _cachedState = val);
        }
        return val;
      });
    });
  }

  Future<void> _returnToLogin() async {
    try {
      await widget.authService.logout();
    } catch (_) {}
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute<void>(
        builder: (_) => SakhiLoginScreen(authService: widget.authService),
      ),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    if (_cachedState == AuthAccountState.existingAccount) {
      return const AppNavigationShell(
        key: ValueKey<String>('sakhi_gate_shell'),
      );
    }
    return FutureBuilder<AuthAccountState?>(
      future: _state,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done &&
            _cachedState == null) {
          return const Scaffold(
            body: SakhiQuoteLoader.fullScreen(
              statusLabel: 'Verifying your RR community access...',
            ),
          );
        }
        final resolved = _cachedState ?? snapshot.data;
        if (resolved == AuthAccountState.existingAccount &&
            !snapshot.hasError) {
          return const AppNavigationShell(
            key: ValueKey<String>('sakhi_gate_shell'),
          );
        }
        return Scaffold(
          body: SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 440),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.lock_outline_rounded,
                        size: 44,
                        color: t.primary,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Home access is still locked',
                        textAlign: TextAlign.center,
                        style: SakhiTypography.onboardingTitle.copyWith(
                          color: t.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        snapshot.hasError
                            ? 'RR could not confirm the current account state with the backend.'
                            : 'The backend has not confirmed that this account is active and verified. Open the RR staging admin portal at https://sakhi-staging-admin.onrender.com/verifications, approve your number, then tap "Check account state again" below.',
                        textAlign: TextAlign.center,
                        style: SakhiTypography.body.copyWith(
                          color: t.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 20),
                      FilledButton.icon(
                        onPressed: _recheck,
                        icon: const Icon(Icons.refresh_rounded),
                        label: const Text('Check account state again'),
                      ),
                      TextButton(
                        onPressed: _returnToLogin,
                        child: const Text('Return to mobile login'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}


/// Live-mirrored Flutter Web host used inside the Super Admin Visual Studio
/// virtual device frame (`iframe`). Renders the exact production Flutter screens
/// and reacts immediately to `RR_VISUAL_PREVIEW_SYNC` postMessage updates.
class SakhiWebLivePreviewHost extends StatefulWidget {
  const SakhiWebLivePreviewHost({super.key, required this.authService});

  final AuthService authService;

  @override
  State<SakhiWebLivePreviewHost> createState() =>
      _SakhiWebLivePreviewHostState();
}

class _SakhiWebLivePreviewHostState extends State<SakhiWebLivePreviewHost> {
  bool _preloaded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_preloaded) {
      _preloaded = true;
      unawaited(
        SakhiVisualAssetCacheService.instance.preloadCriticalAssets(
          context,
          remoteTimeout: Duration.zero,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final preview = SakhiWebPreviewController.instance;
    return ListenableBuilder(
      listenable: preview,
      builder: (context, _) {
        switch (preview.activeScreen) {
          case 'onboarding':
            return SakhiOnboardingScreen(
              onGetStarted: () {},
            );
          case 'login':
            return SakhiLoginScreen(authService: widget.authService);
          case 'register':
            return SakhiRegistrationScreen(authService: widget.authService);
          case 'home':
            return const AppNavigationShell(initialTabIndex: 0);
          case 'explore':
            return const AppNavigationShell(initialTabIndex: 1);
          case 'community':
            return const AppNavigationShell(initialTabIndex: 2);
          case 'profile':
            return const AppNavigationShell(initialTabIndex: 3);
          case 'notifications':
            return const SakhiNotificationsInboxScreen();
          case 'safety':
            return const SafetyScreen(showBackButton: true);
          case 'settings':
            return const MoreOptionsMenuScreen();
          case 'terms':
            return const SakhiPolicyDocumentScreen(
              title: 'Terms and Conditions',
            );
          case 'privacy':
            return const SakhiPolicyDocumentScreen(title: 'Privacy Policy');
          default:
            return const AppNavigationShell(initialTabIndex: 0);
        }
      },
    );
  }
}
