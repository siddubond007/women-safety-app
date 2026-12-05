import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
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
      iconPrimary: primaryColor,
      accentRose: accentRoseColor,
      background: backgroundColor,
      surface: surfaceColor,
      cardSurface: surfaceColor,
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

    final colorScheme = ColorScheme.fromSeed(
      seedColor: ext.primary,
      brightness: brightness,
      primary: ext.primary,
      onPrimary: isDark ? const Color(0xFF1A0920) : Colors.white,
      secondary: ext.accentRose,
      surface: ext.cardSurface,
      onSurface: ext.textPrimary,
      onSurfaceVariant: ext.textSecondary,
      outline: ext.borderSubtle,
      outlineVariant: ext.divider,
      error: ext.sosRed,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      fontFamily: AppTypography.uiSansFamily,
      fontFamilyFallback: AppTypography.uiSansFallbacks,
      scaffoldBackgroundColor: ext.background,
      canvasColor: ext.elevatedSurface,
      cardColor: ext.cardSurface,
      primaryColor: ext.primary,
      extensions: <ThemeExtension<dynamic>>[ext],
      colorScheme: colorScheme,
      iconTheme: IconThemeData(color: ext.iconPrimary),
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
        labelLarge: AppTypography.bodyMedium.copyWith(
          color: ext.textPrimary,
          fontWeight: FontWeight.w700,
        ),
        labelSmall: AppTypography.caption.copyWith(color: ext.textMuted),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: ext.background,
        foregroundColor: ext.textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        systemOverlayStyle: isDark
            ? SystemUiOverlayStyle.light
            : SystemUiOverlayStyle.dark,
        iconTheme: IconThemeData(color: ext.textPrimary),
        actionsIconTheme: IconThemeData(color: ext.iconPrimary),
        titleTextStyle: AppTypography.appBarTitle.copyWith(color: ext.textPrimary),
      ),
      cardTheme: CardThemeData(
        color: ext.cardSurface,
        elevation: 0,
        clipBehavior: Clip.antiAlias,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: ext.borderSubtle, width: 0.85),
        ),
      ),
      listTileTheme: ListTileThemeData(
        iconColor: ext.iconPrimary,
        textColor: ext.textPrimary,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: ext.elevatedSurface,
        selectedColor: ext.primary,
        disabledColor: ext.surfaceTint,
        side: BorderSide(color: ext.borderSubtle, width: 0.85),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
        ),
        labelStyle: AppTypography.chipLabel.copyWith(color: ext.textPrimary),
        secondaryLabelStyle: AppTypography.chipLabel.copyWith(
          color: isDark ? const Color(0xFF1A0920) : Colors.white,
        ),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: ext.primary,
        unselectedLabelColor: ext.textMuted,
        indicatorColor: ext.primary,
        dividerColor: ext.divider,
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: ext.elevatedSurface,
        surfaceTintColor: Colors.transparent,
        textStyle: AppTypography.bodyMedium.copyWith(color: ext.textPrimary),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: ext.borderSubtle, width: 0.85),
        ),
      ),
      dropdownMenuTheme: DropdownMenuThemeData(
        textStyle: AppTypography.bodyMedium.copyWith(color: ext.textPrimary),
        menuStyle: MenuStyle(
          backgroundColor: WidgetStatePropertyAll(ext.elevatedSurface),
          surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: BorderSide(color: ext.borderSubtle, width: 0.85),
            ),
          ),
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
          foregroundColor: ext.textPrimary,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          side: BorderSide(color: ext.borderSubtle, width: 1.0),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
          ),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: ext.elevatedSurface,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: AppTypography.sectionTitle.copyWith(color: ext.textPrimary),
        contentTextStyle: AppTypography.bodyRegular.copyWith(color: ext.textSecondary),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: BorderSide(color: ext.borderSubtle, width: 0.85),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: ext.elevatedSurface,
        modalBackgroundColor: ext.elevatedSurface,
        surfaceTintColor: Colors.transparent,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(AppSpacing.radiusXl),
          ),
          side: BorderSide(color: ext.borderSubtle, width: 0.85),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: isDark ? ext.elevatedSurface : AppColors.primaryPurple,
        contentTextStyle: AppTypography.bodyMedium.copyWith(
          color: isDark ? ext.textPrimary : Colors.white,
          fontSize: 13.5,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
          side: isDark
              ? BorderSide(color: ext.borderSubtle, width: 0.85)
              : BorderSide.none,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: isDark ? ext.surface : ext.cardSurface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        labelStyle: AppTypography.subtitle.copyWith(color: ext.textSecondary),
        hintStyle: AppTypography.subtitle.copyWith(color: ext.textMuted),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: ext.borderSubtle, width: 0.9),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: ext.borderSubtle, width: 0.9),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: ext.primary, width: 1.5),
        ),
      ),
      dividerTheme: DividerThemeData(
        color: ext.divider,
        thickness: 0.85,
        space: 1,
      ),
    );
  }
}
