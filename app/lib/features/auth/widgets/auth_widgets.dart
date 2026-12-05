import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/assets/app_assets.dart';
import '../../../core/config/sakhi_policy_documents_service.dart';
import '../../../core/config/sakhi_visual_config_service.dart';
import '../../../core/theme/sakhi_design_system.dart';
import '../../../core/theme/sakhi_theme_extension.dart';
import '../../../core/widgets/sakhi_ad_space_carousel.dart';
import '../../../core/widgets/sakhi_visual_asset_image.dart';
import '../../../shared/widgets/sakhi_brand_logo.dart';
import '../../../shared/widgets/sakhi_crisp_art.dart';

class SakhiAuthScaffold extends StatelessWidget {
  const SakhiAuthScaffold({
    super.key,
    required this.child,
    required this.botanicalAsset,
    required this.authIsDemo,
    this.authIsDevelopmentBackend = false,
    this.botanicalHeight = 186,
    this.showHeroPortrait = false,
    this.showBrandLogo = true,
    this.showModeBanners = true,
    this.showFooter = false,
    this.wrapChildInCard = true,
    this.bottomAccessory,
  });

  final Widget child;
  final String botanicalAsset;
  final bool authIsDemo;
  final bool authIsDevelopmentBackend;
  final double botanicalHeight;
  final bool showHeroPortrait;
  final bool showBrandLogo;
  final bool showModeBanners;
  final bool showFooter;
  final bool wrapChildInCard;
  final Widget? bottomAccessory;

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final visual = SakhiVisualConfigService.instance.config;
        final authVisual = visual.authPage;
        return Scaffold(
          backgroundColor: t.background,
          resizeToAvoidBottomInset: true,
          body: Stack(
            fit: StackFit.expand,
            children: [
              // Subtle ambient top glow for a high-class onboarding canvas
              IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      center: const Alignment(0, -0.82),
                      radius: 1.05,
                      colors: isDark
                          ? [
                              const Color(0xFF341845).withValues(alpha: 0.65),
                              t.background,
                            ]
                          : [
                              const Color(0xFFF3DEF8).withValues(alpha: 0.72),
                              t.background,
                            ],
                    ),
                  ),
                ),
              ),
              SafeArea(
                child: Column(
                  children: [
                    Expanded(
                      child: LayoutBuilder(
                        builder: (context, constraints) {
                          final compact = constraints.maxHeight < 680;
                          return SingleChildScrollView(
                            keyboardDismissBehavior:
                                ScrollViewKeyboardDismissBehavior.onDrag,
                            padding: EdgeInsets.fromLTRB(
                              18,
                              compact ? 8 : 12,
                              18,
                              compact ? 14 : 24,
                            ),
                            child: Center(
                              child: ConstrainedBox(
                                constraints: const BoxConstraints(
                                  maxWidth: 440,
                                ),
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    if (showBrandLogo) ...[
                                      Center(
                                        child: SakhiBrandLogo(
                                          width: compact ? 84 : 98,
                                          height: compact ? 66 : 78,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        authVisual.createAccountSubtitle,
                                        textAlign: TextAlign.center,
                                        style: TextStyle(
                                          color: t.textSecondary,
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.1,
                                        ),
                                      ),
                                    ],
                                    if (!compact) ...[
                                      const SizedBox(height: 12),
                                      if (showHeroPortrait)
                                        Container(
                                          key: const Key(
                                            'auth-dynamic-hero-banner',
                                          ),
                                          height: botanicalHeight,
                                          decoration: BoxDecoration(
                                            borderRadius:
                                                BorderRadius.circular(22),
                                            boxShadow: [
                                              BoxShadow(
                                                color: isDark
                                                    ? Colors.black.withValues(
                                                        alpha: 0.32,
                                                      )
                                                    : const Color(0xFF420E4E)
                                                          .withValues(
                                                            alpha: 0.10,
                                                          ),
                                                blurRadius: 22,
                                                offset: const Offset(0, 8),
                                              ),
                                            ],
                                          ),
                                          child: ClipRRect(
                                            borderRadius:
                                                BorderRadius.circular(22),
                                            clipBehavior: Clip.antiAlias,
                                            child: Stack(
                                              fit: StackFit.expand,
                                              children: [
                                                SakhiVisualAssetImage(
                                                  remoteUrl:
                                                      authVisual.heroBannerUrl,
                                                  fallbackAsset:
                                                      AppAssets.authHeroBanner,
                                                  fit: BoxFit.cover,
                                                  alignment:
                                                      Alignment.topCenter,
                                                  fallbackBuilder: (_) =>
                                                      Image.asset(
                                                        AppAssets
                                                            .loginHeroWomanFloral,
                                                        fit: BoxFit.cover,
                                                        alignment: Alignment
                                                            .topCenter,
                                                        filterQuality:
                                                            FilterQuality.high,
                                                        errorBuilder:
                                                            (_, _, _) =>
                                                                const Center(
                                                                  child: SakhiCrispHeroArt(
                                                                    variant:
                                                                        'greeting',
                                                                    width: 194,
                                                                    height: 164,
                                                                  ),
                                                                ),
                                                      ),
                                                ),
                                                // Subtle bottom gradient vignette & crisp hairline rim
                                                IgnorePointer(
                                                  child: DecoratedBox(
                                                    decoration: BoxDecoration(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            22,
                                                          ),
                                                      border: Border.all(
                                                        color: isDark
                                                            ? Colors.white
                                                                  .withValues(
                                                                    alpha: 0.10,
                                                                  )
                                                            : Colors.black
                                                                  .withValues(
                                                                    alpha: 0.06,
                                                                  ),
                                                        width: 0.85,
                                                      ),
                                                      gradient: LinearGradient(
                                                        begin:
                                                            Alignment.topCenter,
                                                        end: Alignment
                                                            .bottomCenter,
                                                        colors: [
                                                          Colors.transparent,
                                                          Colors.black
                                                              .withValues(
                                                                alpha: isDark
                                                                    ? 0.18
                                                                    : 0.04,
                                                              ),
                                                        ],
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        )
                                      else
                                        SakhiBotanicalAccent(
                                          asset: botanicalAsset,
                                          height: botanicalHeight,
                                          alignment: Alignment.centerRight,
                                        ),
                                    ] else
                                      const SizedBox(height: 8),
                                    if (showModeBanners &&
                                        authIsDemo &&
                                        !authIsDevelopmentBackend) ...[
                                      const SizedBox(height: 8),
                                      const SakhiDemoBanner(),
                                    ],
                                    if (wrapChildInCard) ...[
                                      const SizedBox(height: 14),
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(22),
                                        clipBehavior: Clip.antiAlias,
                                        child: Container(
                                          padding: EdgeInsets.fromLTRB(
                                            20,
                                            compact ? 16 : 20,
                                            20,
                                            compact ? 16 : 20,
                                          ),
                                          decoration: BoxDecoration(
                                            gradient: t.cardGradient,
                                            borderRadius:
                                                BorderRadius.circular(22),
                                            border: Border.all(
                                              color: isDark
                                                  ? Colors.white.withValues(
                                                      alpha: 0.08,
                                                    )
                                                  : Colors.black.withValues(
                                                      alpha: 0.06,
                                                    ),
                                              width: 0.85,
                                            ),
                                            boxShadow: [
                                              BoxShadow(
                                                color: isDark
                                                    ? Colors.black.withValues(
                                                        alpha: 0.28,
                                                      )
                                                    : const Color(0xFF3E104D)
                                                          .withValues(
                                                            alpha: 0.07,
                                                          ),
                                                blurRadius: 24,
                                                offset: const Offset(0, 10),
                                              ),
                                            ],
                                          ),
                                          child: child,
                                        ),
                                      ),
                                    ] else
                                      child,
                                    if (showHeroPortrait)
                                      const SakhiAdSpaceCarousel(
                                        placement: 'login_bottom',
                                        padding: EdgeInsets.only(top: 14),
                                      ),
                                    if (showFooter) ...[
                                      const SizedBox(height: 12),
                                      Text(
                                        'Your safety, wellbeing and community matter.',
                                        textAlign: TextAlign.center,
                                        style: TextStyle(
                                          color: t.textMuted,
                                          fontSize: 12,
                                          height: 1.4,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                    ?bottomAccessory,
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class SakhiBotanicalAccent extends StatelessWidget {
  const SakhiBotanicalAccent({
    super.key,
    required this.asset,
    this.height = 82,
    this.alignment = Alignment.centerRight,
  });

  final String asset;
  final double height;
  final Alignment alignment;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: alignment,
      child: IgnorePointer(
        child: ExcludeSemantics(
          child: Opacity(
            opacity: 0.62,
            child: Image.asset(
              asset,
              height: height,
              fit: BoxFit.contain,
              filterQuality: FilterQuality.high,
            ),
          ),
        ),
      ),
    );
  }
}

class SakhiDemoBanner extends StatelessWidget {
  const SakhiDemoBanner({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    return Semantics(
      liveRegion: true,
      child: Container(
        key: const Key('auth-demo-banner'),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: t.surfaceTint,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: t.borderSubtle, width: 0.85),
        ),
        child: Row(
          children: [
            Icon(Icons.science_outlined, color: t.primary, size: 15),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                'TEST / DEMO MODE — no SMS or phone/eligibility verification.',
                style: TextStyle(
                  color: t.textPrimary,
                  fontSize: 11,
                  height: 1.25,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class SakhiDevelopmentBackendBanner extends StatelessWidget {
  const SakhiDevelopmentBackendBanner({super.key});

  @override
  Widget build(BuildContext context) {
    return const SizedBox.shrink(key: Key('auth-development-backend-banner'));
  }
}

class SakhiAuthTextField extends StatelessWidget {
  const SakhiAuthTextField({
    super.key,
    required this.fieldKey,
    required this.controller,
    required this.label,
    required this.validator,
    this.hint,
    this.keyboardType,
    this.textCapitalization = TextCapitalization.none,
    this.textInputAction,
    this.autofillHints,
    this.maxLength,
    this.inputFormatters,
    this.onFieldSubmitted,
    this.suffixIcon,
  });

  final Key fieldKey;
  final TextEditingController controller;
  final String label;
  final String? hint;
  final String? Function(String?) validator;
  final TextInputType? keyboardType;
  final TextCapitalization textCapitalization;
  final TextInputAction? textInputAction;
  final Iterable<String>? autofillHints;
  final int? maxLength;
  final List<TextInputFormatter>? inputFormatters;
  final ValueChanged<String>? onFieldSubmitted;
  final Widget? suffixIcon;

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final outline = OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: BorderSide(color: t.borderSubtle),
    );

    return TextFormField(
      key: fieldKey,
      controller: controller,
      validator: validator,
      keyboardType: keyboardType,
      textCapitalization: textCapitalization,
      textInputAction: textInputAction,
      autofillHints: autofillHints,
      maxLength: maxLength,
      inputFormatters: inputFormatters,
      onFieldSubmitted: onFieldSubmitted,
      style: TextStyle(
        color: t.textPrimary,
        fontSize: 14.5,
        fontWeight: FontWeight.w500,
      ),
      decoration: InputDecoration(
        labelText: label.isEmpty ? null : label,
        hintText: hint,
        hintStyle: TextStyle(
          color: t.textMuted,
          fontSize: 14,
          fontWeight: FontWeight.w400,
        ),
        suffixIcon: suffixIcon,
        counterText: '',
        filled: true,
        fillColor: t.surfaceTint,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 15,
        ),
        border: outline,
        enabledBorder: outline,
        focusedBorder: outline.copyWith(
          borderSide: BorderSide(color: t.primary, width: 1.6),
        ),
        errorBorder: outline.copyWith(
          borderSide: BorderSide(color: Theme.of(context).colorScheme.error),
        ),
        focusedErrorBorder: outline.copyWith(
          borderSide: BorderSide(
            color: Theme.of(context).colorScheme.error,
            width: 1.6,
          ),
        ),
      ),
    );
  }
}

class SakhiAuthSubmitButton extends StatelessWidget {
  const SakhiAuthSubmitButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.isLoading = false,
    this.icon,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return SizedBox(
      width: double.infinity,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(28),
          gradient: onPressed == null || isLoading
              ? null
              : const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Color(0xFFA82C96),
                    Color(0xFF7B1F8A),
                    Color(0xFF5D196A),
                  ],
                ),
          boxShadow: onPressed == null || isLoading
              ? null
              : [
                  BoxShadow(
                    color: const Color(0xFF8B2388).withValues(
                      alpha: isDark ? 0.36 : 0.24,
                    ),
                    blurRadius: 16,
                    offset: const Offset(0, 6),
                  ),
                ],
        ),
        child: FilledButton(
          onPressed: isLoading ? null : onPressed,
          style: FilledButton.styleFrom(
            backgroundColor: onPressed == null || isLoading
                ? const Color(0xFF5D196A).withValues(alpha: 0.46)
                : Colors.transparent,
            shadowColor: Colors.transparent,
            foregroundColor: Colors.white,
            disabledBackgroundColor: const Color(0xFF5D196A)
                .withValues(alpha: 0.46),
            disabledForegroundColor: Colors.white.withValues(alpha: 0.9),
            minimumSize: const Size.fromHeight(52),
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(28),
            ),
            textStyle: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.2,
            ),
          ),
          child: isLoading
              ? const SizedBox(
                  width: 21,
                  height: 21,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.2,
                    color: Colors.white,
                  ),
                )
              : Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Flexible(
                      child: Text(
                        label,
                        textAlign: TextAlign.center,
                        softWrap: true,
                        maxLines: 2,
                      ),
                    ),
                    if (icon != null) ...[
                      const SizedBox(width: 8),
                      Icon(icon, size: 18),
                    ],
                  ],
                ),
        ),
      ),
    );
  }
}

class SakhiAuthStatusMessage extends StatelessWidget {
  const SakhiAuthStatusMessage({
    super.key,
    required this.message,
    this.isSuccess = false,
  });

  final String message;
  final bool isSuccess;

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final foreground = isSuccess
        ? (isDark ? const Color(0xFF6FE3B2) : const Color(0xFF286749))
        : (isDark ? const Color(0xFFFF8DA6) : const Color(0xFF9B2948));
    final background = isSuccess
        ? (isDark ? const Color(0xFF133326) : const Color(0xFFEAF6EE))
        : (isDark ? const Color(0xFF361522) : const Color(0xFFFFEDF1));
    return Semantics(
      liveRegion: true,
      child: Container(
        key: const Key('auth-status-message'),
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: foreground.withValues(alpha: isDark ? 0.30 : 0.18),
            width: 0.9,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 1),
              child: Icon(
                isSuccess
                    ? Icons.check_circle_outline_rounded
                    : Icons.error_outline_rounded,
                size: 17,
                color: foreground,
              ),
            ),
            const SizedBox(width: 9),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                  color: isDark ? t.textPrimary : foreground,
                  fontSize: 12.5,
                  height: 1.4,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class SakhiPolicyLinks extends StatelessWidget {
  const SakhiPolicyLinks({super.key, this.compact = false});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final t = context.sakhiTheme;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          "By continuing, you agree to RR's Terms & Privacy Policy",
          textAlign: TextAlign.center,
          style: TextStyle(
            color: t.textMuted,
            fontSize: 11.5,
            height: 1.35,
          ),
        ),
        Wrap(
          alignment: WrapAlignment.center,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 4,
          children: [
            TextButton(
              key: const Key('auth-terms-link'),
              style: TextButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                minimumSize: const Size(0, 26),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const SakhiPolicyDocumentScreen(
                    title: 'Terms and Conditions',
                  ),
                ),
              ),
              child: Text(
                'Terms and Conditions',
                style: TextStyle(
                  fontSize: 11.5,
                  decoration: TextDecoration.underline,
                  color: t.primary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            Text(
              '&',
              style: TextStyle(color: t.textMuted, fontSize: 11.5),
            ),
            TextButton(
              key: const Key('auth-privacy-link'),
              style: TextButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                minimumSize: const Size(0, 26),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) =>
                      const SakhiPolicyDocumentScreen(title: 'Privacy Policy'),
                ),
              ),
              child: Text(
                'Privacy Policy',
                style: TextStyle(
                  fontSize: 11.5,
                  decoration: TextDecoration.underline,
                  color: t.primary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class SakhiPolicyDocumentScreen extends StatefulWidget {
  const SakhiPolicyDocumentScreen({super.key, required this.title});

  final String title;

  @override
  State<SakhiPolicyDocumentScreen> createState() =>
      _SakhiPolicyDocumentScreenState();
}

class _SakhiPolicyDocumentScreenState extends State<SakhiPolicyDocumentScreen> {
  @override
  void initState() {
    super.initState();
    unawaited(SakhiPolicyDocumentsService.instance.refresh());
  }

  List<Widget> _buildMarkdownBlocks(
    BuildContext context,
    String markdown, {
    required String docTitle,
  }) {
    final t = context.sakhiTheme;
    final bodyStyle = SakhiTypography.body.copyWith(color: t.textPrimary);
    final widgets = <Widget>[];
    var skippedDuplicateH1 = false;
    for (final rawLine in markdown.split(RegExp(r'\r?\n'))) {
      final line = rawLine.trim();
      if (line.isEmpty) continue;
      if (line.startsWith('### ')) {
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(top: 10, bottom: 4),
            child: Text(
              line.substring(4),
              style: TextStyle(
                color: t.textPrimary,
                fontSize: 14,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        );
      } else if (line.startsWith('## ')) {
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(top: 14, bottom: 6),
            child: Text(
              line.substring(3),
              style: TextStyle(
                color: t.textPrimary,
                fontSize: 15.5,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        );
      } else if (line.startsWith('# ')) {
        final headingText = line.substring(2).trim();
        if (!skippedDuplicateH1 &&
            widgets.isEmpty &&
            headingText.toLowerCase() == docTitle.trim().toLowerCase()) {
          skippedDuplicateH1 = true;
          continue;
        }
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text(
              headingText,
              style: TextStyle(
                color: t.textPrimary,
                fontSize: 18,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        );
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        final cleaned = line
            .substring(2)
            .replaceAll(RegExp(r'\*\*(.*?)\*\*'), r'$1');
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(left: 10, bottom: 6),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '• ',
                  style: TextStyle(
                    color: t.primary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Expanded(child: Text(cleaned, style: bodyStyle)),
              ],
            ),
          ),
        );
      } else {
        final cleaned = line.replaceAll(RegExp(r'\*\*(.*?)\*\*'), r'$1');
        widgets.add(
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Text(cleaned, style: bodyStyle),
          ),
        );
      }
    }
    return widgets;
  }

  @override
  Widget build(BuildContext context) {
    final isTerms = widget.title.toLowerCase().contains('terms');
    final t = context.sakhiTheme;
    return ListenableBuilder(
      listenable: SakhiPolicyDocumentsService.instance,
      builder: (context, _) {
        final doc = isTerms
            ? SakhiPolicyDocumentsService.instance.terms
            : SakhiPolicyDocumentsService.instance.privacy;
        final effectiveTitle = doc.title.isNotEmpty ? doc.title : widget.title;

        return Scaffold(
          backgroundColor: t.background,
          appBar: AppBar(
            title: Text(effectiveTitle),
            actions: [
              IconButton(
                tooltip: 'Refresh policy document',
                icon: const Icon(Icons.refresh_rounded),
                onPressed: () => unawaited(
                  SakhiPolicyDocumentsService.instance.refresh(force: true),
                ),
              ),
            ],
          ),
          body: SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(SakhiSpacing.lg),
              child: Container(
                padding: const EdgeInsets.all(SakhiSpacing.lg),
                decoration: BoxDecoration(
                  color: t.surface,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: t.borderSubtle),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      key: const Key('policy-version-metadata-banner'),
                      padding: const EdgeInsets.all(SakhiSpacing.md),
                      decoration: BoxDecoration(
                        color: t.surfaceTint,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: t.borderSubtle),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            doc.isFromServer
                                ? 'PUBLISHED LEGAL DOCUMENT · ${doc.version}'
                                : 'BASELINE LEGAL DOCUMENT · ${doc.version}',
                            style: TextStyle(
                              color: t.textPrimary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          if (doc.summary.isNotEmpty) ...[
                            const SizedBox(height: SakhiSpacing.xxs),
                            Text(
                              doc.summary,
                              style: SakhiTypography.body.copyWith(
                                color: t.textSecondary,
                              ),
                            ),
                          ],
                          const SizedBox(height: 4),
                          Text(
                            'Updated by ${doc.publishedBy} · Digest: ${doc.contentHash.length > 12 ? doc.contentHash.substring(0, 12) : doc.contentHash}',
                            style: TextStyle(
                              color: t.textMuted,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: SakhiSpacing.md),
                    ..._buildMarkdownBlocks(
                      context,
                      doc.bodyMarkdown,
                      docTitle: effectiveTitle,
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

String? validateAuthEmail(String? value) {
  final email = value?.trim() ?? '';
  if (email.isEmpty) return null;
  final emailPattern = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');
  if (!emailPattern.hasMatch(email)) return 'Enter a valid email address.';
  return null;
}

String? validateRequiredName(String? value) {
  if (value == null || value.trim().isEmpty) return 'Enter your name.';
  if (RegExp(r'\d').hasMatch(value)) {
    return 'Full name cannot contain numbers.';
  }
  if (value.trim().length < 2) return 'Enter at least 2 characters.';
  return null;
}

String? validatePhoneNumber(String? value, String countryCode) {
  final digits = (value ?? '').replaceAll(RegExp(r'\D'), '');
  if (digits.isEmpty) return 'Enter your mobile number.';
  if (countryCode == '+91' && digits.length != 10) {
    return 'Enter a 10-digit mobile number.';
  }
  if (digits.length < 7 || digits.length > 15) {
    return 'Enter a valid mobile number.';
  }
  return null;
}

String maskPhone(String countryCode, String phoneNumber) {
  final digits = phoneNumber.replaceAll(RegExp(r'\D'), '');
  final visible = digits.length > 4
      ? digits.substring(digits.length - 4)
      : digits;
  final hiddenLength = (digits.length - visible.length).clamp(0, 12);
  final concealed = List<String>.filled(hiddenLength, '•').join();
  return '$countryCode $concealed$visible';
}
