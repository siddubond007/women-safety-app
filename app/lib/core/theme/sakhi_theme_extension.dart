import 'package:flutter/material.dart';

import 'app_colors.dart';

/// Semantic theme extension aligned with `docs/design-system/sakhi_design_tokens.json`
/// so Sakhi widgets adapt cleanly between light and dark mode.
@immutable
class SakhiThemeExtension extends ThemeExtension<SakhiThemeExtension> {
  final Color primary;
  final Color primaryDark;
  final Color primaryLight;
  final Color accentRose;
  final Color accentPink;
  final Color background;
  final Color surface;
  final Color surfaceTint;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color borderSubtle;
  final Color divider;
  final Color glassBorder;
  final Color sosRed;
  final Color sosRedSoft;
  final Color successGreen;
  final Color successGreenSoft;
  final Color warningAmber;
  final Color warningAmberSoft;
  final Color infoBlue;
  final Color infoBlueSoft;
  final LinearGradient cardGradient;

  const SakhiThemeExtension({
    required this.primary,
    required this.primaryDark,
    required this.primaryLight,
    required this.accentRose,
    required this.accentPink,
    required this.background,
    required this.surface,
    required this.surfaceTint,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.borderSubtle,
    required this.divider,
    required this.glassBorder,
    required this.sosRed,
    required this.sosRedSoft,
    required this.successGreen,
    required this.successGreenSoft,
    required this.warningAmber,
    required this.warningAmberSoft,
    required this.infoBlue,
    required this.infoBlueSoft,
    required this.cardGradient,
  });

  static const SakhiThemeExtension light = SakhiThemeExtension(
    primary: AppColors.primaryPurple,
    primaryDark: AppColors.primaryPurpleDark,
    primaryLight: AppColors.primaryPurpleLight,
    accentRose: Color(0xFFB94776),
    accentPink: Color(0xFFC02668),
    background: AppColors.scaffoldBackground,
    surface: Color(0xFFFFFFFF),
    surfaceTint: AppColors.cardTintPink,
    textPrimary: AppColors.textPrimary,
    textSecondary: AppColors.textSecondary,
    textMuted: AppColors.textMuted,
    borderSubtle: AppColors.borderSubtle,
    divider: AppColors.dividerColor,
    glassBorder: AppColors.glassSpecularBorder,
    sosRed: AppColors.sosRed,
    sosRedSoft: AppColors.sosRedSoft,
    successGreen: AppColors.wellnessGreen,
    successGreenSoft: AppColors.verifiedGreenBg,
    warningAmber: Color(0xFF9A6918),
    warningAmberSoft: Color(0xFFFFF4DE),
    infoBlue: AppColors.infoBlue,
    infoBlueSoft: AppColors.pastelBlue,
    cardGradient: AppColors.liquidGlassCardGradient,
  );

  static const SakhiThemeExtension dark = SakhiThemeExtension(
    primary: Color(0xFFD49BE6),
    primaryDark: Color(0xFFB470CC),
    primaryLight: Color(0xFFE6C2F2),
    accentRose: Color(0xFFF07AA7),
    accentPink: Color(0xFFF26CA0),
    background: Color(0xFF160D1A),
    surface: Color(0xFF221528),
    surfaceTint: Color(0xFF2C1B33),
    textPrimary: Color(0xFFF7EFFA),
    textSecondary: Color(0xFFD6C5DC),
    textMuted: Color(0xFFA591AD),
    borderSubtle: Color(0xFF3D2746),
    divider: Color(0xFF34203C),
    glassBorder: Color(0x40E6C2F2),
    sosRed: Color(0xFFFF5C73),
    sosRedSoft: Color(0xFF3E141D),
    successGreen: Color(0xFF4AD196),
    successGreenSoft: Color(0xFF133627),
    warningAmber: Color(0xFFF2B84B),
    warningAmberSoft: Color(0xFF382910),
    infoBlue: Color(0xFF6AA8FF),
    infoBlueSoft: Color(0xFF142742),
    cardGradient: LinearGradient(
      begin: Alignment(-0.9, -1.0),
      end: Alignment(0.9, 1.0),
      colors: [
        Color(0xEE26182D),
        Color(0xE02D1B36),
        Color(0xE624152B),
      ],
    ),
  );

  @override
  SakhiThemeExtension copyWith({
    Color? primary,
    Color? primaryDark,
    Color? primaryLight,
    Color? accentRose,
    Color? accentPink,
    Color? background,
    Color? surface,
    Color? surfaceTint,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    Color? borderSubtle,
    Color? divider,
    Color? glassBorder,
    Color? sosRed,
    Color? sosRedSoft,
    Color? successGreen,
    Color? successGreenSoft,
    Color? warningAmber,
    Color? warningAmberSoft,
    Color? infoBlue,
    Color? infoBlueSoft,
    LinearGradient? cardGradient,
  }) {
    return SakhiThemeExtension(
      primary: primary ?? this.primary,
      primaryDark: primaryDark ?? this.primaryDark,
      primaryLight: primaryLight ?? this.primaryLight,
      accentRose: accentRose ?? this.accentRose,
      accentPink: accentPink ?? this.accentPink,
      background: background ?? this.background,
      surface: surface ?? this.surface,
      surfaceTint: surfaceTint ?? this.surfaceTint,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textMuted: textMuted ?? this.textMuted,
      borderSubtle: borderSubtle ?? this.borderSubtle,
      divider: divider ?? this.divider,
      glassBorder: glassBorder ?? this.glassBorder,
      sosRed: sosRed ?? this.sosRed,
      sosRedSoft: sosRedSoft ?? this.sosRedSoft,
      successGreen: successGreen ?? this.successGreen,
      successGreenSoft: successGreenSoft ?? this.successGreenSoft,
      warningAmber: warningAmber ?? this.warningAmber,
      warningAmberSoft: warningAmberSoft ?? this.warningAmberSoft,
      infoBlue: infoBlue ?? this.infoBlue,
      infoBlueSoft: infoBlueSoft ?? this.infoBlueSoft,
      cardGradient: cardGradient ?? this.cardGradient,
    );
  }

  @override
  SakhiThemeExtension lerp(
    covariant ThemeExtension<SakhiThemeExtension>? other,
    double t,
  ) {
    if (other is! SakhiThemeExtension) return this;
    return SakhiThemeExtension(
      primary: Color.lerp(primary, other.primary, t) ?? primary,
      primaryDark: Color.lerp(primaryDark, other.primaryDark, t) ?? primaryDark,
      primaryLight:
          Color.lerp(primaryLight, other.primaryLight, t) ?? primaryLight,
      accentRose: Color.lerp(accentRose, other.accentRose, t) ?? accentRose,
      accentPink: Color.lerp(accentPink, other.accentPink, t) ?? accentPink,
      background: Color.lerp(background, other.background, t) ?? background,
      surface: Color.lerp(surface, other.surface, t) ?? surface,
      surfaceTint: Color.lerp(surfaceTint, other.surfaceTint, t) ?? surfaceTint,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t) ?? textPrimary,
      textSecondary:
          Color.lerp(textSecondary, other.textSecondary, t) ?? textSecondary,
      textMuted: Color.lerp(textMuted, other.textMuted, t) ?? textMuted,
      borderSubtle:
          Color.lerp(borderSubtle, other.borderSubtle, t) ?? borderSubtle,
      divider: Color.lerp(divider, other.divider, t) ?? divider,
      glassBorder: Color.lerp(glassBorder, other.glassBorder, t) ?? glassBorder,
      sosRed: Color.lerp(sosRed, other.sosRed, t) ?? sosRed,
      sosRedSoft: Color.lerp(sosRedSoft, other.sosRedSoft, t) ?? sosRedSoft,
      successGreen:
          Color.lerp(successGreen, other.successGreen, t) ?? successGreen,
      successGreenSoft: Color.lerp(
            successGreenSoft,
            other.successGreenSoft,
            t,
          ) ??
          successGreenSoft,
      warningAmber:
          Color.lerp(warningAmber, other.warningAmber, t) ?? warningAmber,
      warningAmberSoft: Color.lerp(
            warningAmberSoft,
            other.warningAmberSoft,
            t,
          ) ??
          warningAmberSoft,
      infoBlue: Color.lerp(infoBlue, other.infoBlue, t) ?? infoBlue,
      infoBlueSoft:
          Color.lerp(infoBlueSoft, other.infoBlueSoft, t) ?? infoBlueSoft,
      cardGradient:
          LinearGradient.lerp(cardGradient, other.cardGradient, t) ??
          cardGradient,
    );
  }
}

extension SakhiThemeContextX on BuildContext {
  SakhiThemeExtension get sakhiTheme =>
      Theme.of(this).extension<SakhiThemeExtension>() ??
      SakhiThemeExtension.light;
}
