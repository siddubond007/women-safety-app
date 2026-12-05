import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/config/sakhi_visual_config_service.dart';
import '../../core/theme/sakhi_design_system.dart';
import '../../core/theme/sakhi_theme_extension.dart';
import 'auth_service.dart';
import 'sakhi_otp_screen.dart';
import 'widgets/auth_widgets.dart';

class SakhiMobileEntryForm extends StatefulWidget {
  const SakhiMobileEntryForm({
    super.key,
    required this.authService,
    required this.purpose,
    required this.onSwitchMethod,
  });

  final AuthService authService;
  final AuthPurpose purpose;
  final VoidCallback onSwitchMethod;

  @override
  State<SakhiMobileEntryForm> createState() => _SakhiMobileEntryFormState();
}

class _SakhiMobileEntryFormState extends State<SakhiMobileEntryForm> {
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  final _phoneFocusNode = FocusNode();
  String _countryCode = '+91';
  bool _isSubmitting = false;
  bool _isPhoneFocused = false;
  String? _statusMessage;

  static const _countryCodes = <String, String>{
    '+91': '🇮🇳 +91',
    '+1': '🇺🇸 +1',
    '+44': '🇬🇧 +44',
    '+61': '🇦🇺 +61',
  };

  @override
  void initState() {
    super.initState();
    _phoneFocusNode.addListener(_onFocusChange);
    _phoneController.addListener(_onPhoneChanged);
  }

  void _onFocusChange() {
    if (mounted && _isPhoneFocused != _phoneFocusNode.hasFocus) {
      setState(() => _isPhoneFocused = _phoneFocusNode.hasFocus);
    }
  }

  void _onPhoneChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _phoneFocusNode.removeListener(_onFocusChange);
    _phoneController.removeListener(_onPhoneChanged);
    _phoneFocusNode.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  void _showGoogleSignInNotice() {
    setState(
      () => _statusMessage =
          'Google sign-in is not configured for this RR staging build. No Google authentication was attempted; use Send OTP to continue.',
    );
  }

  Future<void> _continue() async {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false) || _isSubmitting) {
      return;
    }

    setState(() {
      _isSubmitting = true;
      _statusMessage = null;
    });

    try {
      final session = await widget.authService.requestOtp(
        countryCode: _countryCode,
        phoneNumber: _phoneController.text.replaceAll(RegExp(r'\D'), ''),
        purpose: widget.purpose,
      );
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) =>
              SakhiOtpScreen(authService: widget.authService, session: session),
        ),
      );
    } on AuthServiceException catch (error) {
      if (!mounted) return;
      setState(() => _statusMessage = error.message);
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _statusMessage =
            'We could not continue. Please check your connection and try again.',
      );
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final registering = widget.purpose == AuthPurpose.registration;
    final t = context.sakhiTheme;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final authVisual = SakhiVisualConfigService.instance.config.authPage;
        return AutofillGroup(
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  registering
                      ? authVisual.createAccountHeading
                      : authVisual.signInHeading,
                  key: const Key('auth-mobile-heading'),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: 'Georgia',
                    color: t.textPrimary,
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.25,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  registering
                      ? 'Verify your mobile number with a one-time passcode'
                      : 'Enter your registered mobile number to receive an OTP',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: t.textMuted,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 14),
                AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  curve: Curves.easeOutCubic,
                  decoration: BoxDecoration(
                    color: isDark ? t.surface : Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: _isPhoneFocused ? t.primary : t.borderSubtle,
                      width: _isPhoneFocused ? 1.5 : 0.9,
                    ),
                    boxShadow: _isPhoneFocused
                        ? [
                            BoxShadow(
                              color: t.primary.withValues(
                                alpha: isDark ? 0.22 : 0.12,
                              ),
                              blurRadius: 12,
                              offset: const Offset(0, 3),
                            ),
                          ]
                        : null,
                  ),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 3,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          key: const Key('auth-country-code-dropdown'),
                          value: _countryCode,
                          isDense: true,
                          dropdownColor: t.elevatedSurface,
                          borderRadius: BorderRadius.circular(14),
                          icon: Icon(
                            Icons.keyboard_arrow_down_rounded,
                            size: 16,
                            color: t.textSecondary,
                          ),
                          style: TextStyle(
                            color: t.textPrimary,
                            fontSize: 14.5,
                            fontWeight: FontWeight.w700,
                          ),
                          items: _countryCodes.entries
                              .map(
                                (entry) => DropdownMenuItem<String>(
                                  value: entry.key,
                                  child: Text(entry.value),
                                ),
                              )
                              .toList(),
                          onChanged: _isSubmitting
                              ? null
                              : (value) {
                                  if (value != null) {
                                    setState(() {
                                      _countryCode = value;
                                      _statusMessage = null;
                                    });
                                  }
                                },
                        ),
                      ),
                      Container(
                        height: 24,
                        width: 1,
                        margin: const EdgeInsets.symmetric(horizontal: 10),
                        color: t.divider,
                      ),
                      Expanded(
                        child: TextFormField(
                          key: const Key('auth-mobile-number-field'),
                          controller: _phoneController,
                          focusNode: _phoneFocusNode,
                          keyboardType: TextInputType.phone,
                          textInputAction: TextInputAction.done,
                          autofillHints: const [AutofillHints.telephoneNumber],
                          maxLength: 15,
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                          ],
                          validator: (value) =>
                              validatePhoneNumber(value, _countryCode),
                          onFieldSubmitted: (_) => _continue(),
                          style: TextStyle(
                            color: t.textPrimary,
                            fontSize: 15.5,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.35,
                          ),
                          decoration: InputDecoration(
                            hintText: 'Enter mobile number',
                            hintStyle: TextStyle(
                              color: t.textMuted,
                              fontSize: 14.5,
                              fontWeight: FontWeight.w400,
                              letterSpacing: 0,
                            ),
                            filled: false,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            errorBorder: InputBorder.none,
                            focusedErrorBorder: InputBorder.none,
                            counterText: '',
                            isDense: true,
                            contentPadding: const EdgeInsets.symmetric(
                              vertical: 14,
                            ),
                          ),
                        ),
                      ),
                      if (_phoneController.text.isNotEmpty)
                        GestureDetector(
                          onTap: () {
                            _phoneController.clear();
                            setState(() => _statusMessage = null);
                          },
                          child: Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: Icon(
                              Icons.cancel_rounded,
                              color: t.textMuted,
                              size: 18,
                            ),
                          ),
                        )
                      else
                        Icon(
                          Icons.phone_iphone_rounded,
                          color: _isPhoneFocused ? t.primary : t.textMuted,
                          size: 19,
                        ),
                    ],
                  ),
                ),
                if (_statusMessage != null) ...[
                  const SizedBox(height: 12),
                  SakhiAuthStatusMessage(message: _statusMessage!),
                ],
                const SizedBox(height: 15),
                SakhiAuthSubmitButton(
                  key: const Key('auth-send-otp-button'),
                  label: authVisual.primaryCtaLabel,
                  icon: Icons.arrow_forward_rounded,
                  isLoading: _isSubmitting,
                  onPressed: _isSubmitting ? null : _continue,
                ),
                if (authVisual.showGoogleSignIn) ...[
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(child: Divider(color: t.divider, height: 1)),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        child: Text(
                          'or',
                          style: SakhiTypography.body.copyWith(
                            color: t.textMuted,
                            fontSize: 12.5,
                          ),
                        ),
                      ),
                      Expanded(child: Divider(color: t.divider, height: 1)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    height: 48,
                    child: OutlinedButton.icon(
                      key: const Key('auth-google-sign-in-button'),
                      onPressed: _isSubmitting ? null : _showGoogleSignInNotice,
                      icon: Container(
                        width: 22,
                        height: 22,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: isDark ? t.elevatedSurface : Colors.white,
                          border: Border.all(color: t.borderSubtle, width: 0.8),
                        ),
                        child: const Text(
                          'G',
                          style: TextStyle(
                            color: Color(0xFF4285F4),
                            fontWeight: FontWeight.w900,
                            fontSize: 14.5,
                          ),
                        ),
                      ),
                      label: const Text('Continue with Google'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: t.textPrimary,
                        backgroundColor: isDark
                            ? t.elevatedSurface
                            : Colors.white,
                        side: BorderSide(color: t.borderSubtle, width: 0.9),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(26),
                        ),
                        textStyle: const TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                Center(
                  child: TextButton(
                    key: const Key('auth-switch-method-button'),
                    onPressed: _isSubmitting ? null : widget.onSwitchMethod,
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 5,
                      ),
                      minimumSize: const Size(0, 32),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: Text(
                      registering
                          ? 'Already have an account? Sign in'
                          : 'New here? Create an Account',
                      style: TextStyle(
                        color: t.primary,
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                const SakhiPolicyLinks(compact: true),
              ],
            ),
          ),
        );
      },
    );
  }
}
