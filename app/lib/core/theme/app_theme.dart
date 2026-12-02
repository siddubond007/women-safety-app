import 'package:flutter/material.dart';
import 'app_colors.dart';
import 'app_spacing.dart';
import 'app_typography.dart';
import 'sakhi_theme_extension.dart';

class AppTheme {
  AppTheme._();

  static ThemeData get lightTheme => _buildTheme(
        brightness: Brightness.light,
        ext: SakhiThemeExtension.light,
      );

  static ThemeData get darkTheme => _buildTheme(
        brightness: Brightness.dark,
        ext: SakhiThemeExtension.dark,
      );

  /// Builds a dynamic light theme honoring Super Admin primary/accent tokens
  /// while preserving WCAG text contrast and light surfaces.
  static ThemeData lightThemeWith({
    Color? primaryColor,
    Color? accentRoseColor,
    Color? backgroundColor,
    Color? surfaceColor,
  }) {
    final ext = SakhiThemeExtension.light.copyWith(
      primary: primaryColor,
      accentRose: accentRoseColor,
      background: backgroundColor,
      surface: surfaceColor,
    );
    return _buildTheme(brightness: Brightness.light, ext: ext);
  }

  /// Builds a dynamic dark theme that keeps high-contrast dark surfaces intact
  /// while reflecting optional Admin accent tokens cleanly.
  static ThemeData darkThemeWith({Color? accentRoseColor}) {
    final ext = SakhiThemeExtension.dark.copyWith(
      accentRose: accentRoseColor,
    );
    return _buildTheme(brightness: Brightness.dark, ext: ext);
  }

  static ThemeData _buildTheme({
    required Brightness brightness,
    required SakhiThemeExtension ext,
  }) {
    final isDark = brightness == Brightness.dark;
    final base = isDark ? ThemeData.dark() : ThemeData.light();
    final baseTextTheme = base.textTheme.apply(
      fontFamily: AppTypography.uiSansFamily,
      fontFamilyFallback: AppTypography.uiSansFallbacks,
      bodyColor: ext.textPrimary,
      displayColor: ext.textPrimary,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      fontFamily: AppTypography.uiSansFamily,
      fontFamilyFallback: AppTypography.uiSansFallbacks,
      scaffoldBackgroundColor: ext.background,
      primaryColor: ext.primary,
      extensions: <ThemeExtension<dynamic>>[ext],
      colorScheme: ColorScheme.fromSeed(
        seedColor: ext.primary,
        brightness: brightness,
        primary: ext.primary,
        secondary: ext.primaryLight,
        surface: ext.surface,
        error: ext.sosRed,
      ),
      textTheme: baseTextTheme.copyWith(
        headlineLarge: AppTypography.heroTitle.copyWith(
          fontSize: 26,
          color: ext.textPrimary,
        ),
        headlineMedium: AppTypography.heroTitle.copyWith(color: ext.textPrimary),
        titleLarge: AppTypography.appBarTitle.copyWith(color: ext.textPrimary),
        titleMedium: AppTypography.sectionTitle.copyWith(color: ext.textPrimary),
        titleSmall: AppTypography.cardTitle.copyWith(color: ext.textPrimary),
        bodyLarge: AppTypography.bodyMedium.copyWith(color: ext.textPrimary),
        bodyMedium: AppTypography.bodyRegular.copyWith(color: ext.textSecondary),
        bodySmall: AppTypography.subtitle.copyWith(color: ext.textMuted),
        labelSmall: AppTypography.caption.copyWith(color: ext.textMuted),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: ext.background,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        iconTheme: IconThemeData(color: ext.textPrimary),
        titleTextStyle: AppTypography.appBarTitle.copyWith(color: ext.textPrimary),
      ),
      cardTheme: CardThemeData(
        color: ext.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
          side: BorderSide(color: ext.borderSubtle, width: 1),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: ext.primary,
          foregroundColor: isDark ? const Color(0xFF1A0920) : Colors.white,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
          ),
          textStyle: AppTypography.bodyMedium.copyWith(fontWeight: FontWeight.w700),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: ext.primary,
          foregroundColor: isDark ? const Color(0xFF1A0920) : Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: ext.primary,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          side: BorderSide(color: ext.borderSubtle, width: 1.2),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
          ),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: ext.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusXl),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: ext.surface,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(AppSpacing.radiusXl),
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: isDark ? ext.surfaceTint : AppColors.primaryPurple,
        contentTextStyle: AppTypography.bodyMedium.copyWith(
          color: Colors.white,
          fontSize: 13.5,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: ext.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        hintStyle: AppTypography.subtitle.copyWith(color: ext.textMuted),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
          borderSide: BorderSide(color: ext.borderSubtle),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
          borderSide: BorderSide(color: ext.borderSubtle),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
          borderSide: BorderSide(color: ext.primary, width: 1.5),
        ),
      ),
      dividerTheme: DividerThemeData(
        color: ext.divider,
        thickness: 1,
        space: 1,
      ),
    );
  }
}
