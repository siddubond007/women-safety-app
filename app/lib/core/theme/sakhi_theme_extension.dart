import 'package:flutter/material.dart';

import 'app_colors.dart';

/// Semantic theme extension providing WCAG AA+ contrast surfaces, text, icons,
/// and smooth translucent borders across both Light and Dark modes.
@immutable
class SakhiThemeExtension extends ThemeExtension<SakhiThemeExtension> {
  final Color primary;
  final Color primaryDark;
  final Color primaryLight;
  final Color accentRose;
  final Color accentPink;
  final Color background;
  final Color surface;
  final Color cardSurface;
  final Color elevatedSurface;
  final Color surfaceTint;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color iconPrimary;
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
    required this.cardSurface,
    required this.elevatedSurface,
    required this.surfaceTint,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.iconPrimary,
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
    background: Color(0xFFFAF2F7),
    surface: Color(0xFFFFFFFF),
    cardSurface: Color(0xFFFFFFFF),
    elevatedSurface: Color(0xFFFDF7FB),
    surfaceTint: Color(0xFFF6EAF5),
    textPrimary: Color(0xFF240E2B),
    textSecondary: Color(0xFF563D5C),
    textMuted: Color(0xFF735E79),
    iconPrimary: Color(0xFF5D196A),
    borderSubtle: Color(0x0F000000), // Colors.black @ 0.06
    divider: Color(0x14240E2B),
    glassBorder: Color(0x0F000000), // Smooth 0.06 translucent border
    sosRed: AppColors.sosRed,
    sosRedSoft: AppColors.sosRedSoft,
    successGreen: AppColors.wellnessGreen,
    successGreenSoft: AppColors.verifiedGreenBg,
    warningAmber: Color(0xFF9A6918),
    warningAmberSoft: Color(0xFFFFF4DE),
    infoBlue: AppColors.infoBlue,
    infoBlueSoft: AppColors.pastelBlue,
    cardGradient: LinearGradient(
      begin: Alignment(-0.9, -1.0),
      end: Alignment(0.9, 1.0),
      colors: [
        Color(0xFFFFFFFF),
        Color(0xFFFEFAFD),
        Color(0xFFFCF5FA),
      ],
    ),
  );

  static const SakhiThemeExtension dark = SakhiThemeExtension(
    primary: Color(0xFFD9A3EC),
    primaryDark: Color(0xFFB976D1),
    primaryLight: Color(0xFFECCDF7),
    accentRose: Color(0xFFF27EA9),
    accentPink: Color(0xFFF471A4),
    background: Color(0xFF130B18),
    surface: Color(0xFF1D1224),
    cardSurface: Color(0xFF22162B),
    elevatedSurface: Color(0xFF2B1C36),
    surfaceTint: Color(0xFF31203D),
    textPrimary: Color(0xFFF9F2FC),
    textSecondary: Color(0xFFD8C8DF),
    textMuted: Color(0xFFAA96B3),
    iconPrimary: Color(0xFFE6BDF5),
    borderSubtle: Color(0x14FFFFFF), // Colors.white @ 0.08
    divider: Color(0x16FFFFFF),
    glassBorder: Color(0x14FFFFFF), // Smooth 0.08 translucent border
    sosRed: Color(0xFFFF6378),
    sosRedSoft: Color(0xFF3E1520),
    successGreen: Color(0xFF4CD69B),
    successGreenSoft: Color(0xFF133627),
    warningAmber: Color(0xFFF4BE55),
    warningAmberSoft: Color(0xFF392910),
    infoBlue: Color(0xFF70AEFF),
    infoBlueSoft: Color(0xFF152945),
    cardGradient: LinearGradient(
      begin: Alignment(-0.9, -1.0),
      end: Alignment(0.9, 1.0),
      colors: [
        Color(0xFF24172E),
        Color(0xFF201429),
        Color(0xFF1C1124),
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
    Color? cardSurface,
    Color? elevatedSurface,
    Color? surfaceTint,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    Color? iconPrimary,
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
      cardSurface: cardSurface ?? this.cardSurface,
      elevatedSurface: elevatedSurface ?? this.elevatedSurface,
      surfaceTint: surfaceTint ?? this.surfaceTint,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textMuted: textMuted ?? this.textMuted,
      iconPrimary: iconPrimary ?? this.iconPrimary,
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
      cardSurface: Color.lerp(cardSurface, other.cardSurface, t) ?? cardSurface,
      elevatedSurface:
          Color.lerp(elevatedSurface, other.elevatedSurface, t) ??
          elevatedSurface,
      surfaceTint: Color.lerp(surfaceTint, other.surfaceTint, t) ?? surfaceTint,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t) ?? textPrimary,
      textSecondary:
          Color.lerp(textSecondary, other.textSecondary, t) ?? textSecondary,
      textMuted: Color.lerp(textMuted, other.textMuted, t) ?? textMuted,
      iconPrimary: Color.lerp(iconPrimary, other.iconPrimary, t) ?? iconPrimary,
      borderSubtle:
          Color.lerp(borderSubtle, other.borderSubtle, t) ?? borderSubtle,
      divider: Color.lerp(divider, other.divider, t) ?? divider,
      glassBorder: Color.lerp(glassBorder, other.glassBorder, t) ?? glassBorder,
      sosRed: Color.lerp(sosRed, other.sosRed, t) ?? sosRed,
      sosRedSoft: Color.lerp(sosRedSoft, other.sosRedSoft, t) ?? sosRedSoft,
      successGreen:
          Color.lerp(successGreen, other.successGreen, t) ?? successGreen,
      successGreenSoft:
          Color.lerp(successGreenSoft, other.successGreenSoft, t) ??
          successGreenSoft,
      warningAmber:
          Color.lerp(warningAmber, other.warningAmber, t) ?? warningAmber,
      warningAmberSoft:
          Color.lerp(warningAmberSoft, other.warningAmberSoft, t) ??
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
