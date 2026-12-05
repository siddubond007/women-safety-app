import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_typography.dart';
import '../theme/sakhi_theme_extension.dart';

/// Floating Dock Navigation Bar with high-craft elevated center '+' focal action button.
class SakhiBottomNav extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTabSelected;
  final VoidCallback onCenterAddTap;

  const SakhiBottomNav({
    super.key,
    required this.currentIndex,
    required this.onTabSelected,
    required this.onCenterAddTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 0, 14, 10),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(30),
            boxShadow: isDark
                ? [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.42),
                      blurRadius: 24,
                      offset: const Offset(0, 10),
                    ),
                  ]
                : [
                    BoxShadow(
                      color: const Color(0xFF3E104D).withValues(alpha: 0.11),
                      blurRadius: 26,
                      offset: const Offset(0, 10),
                    ),
                  ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(30),
            clipBehavior: Clip.antiAlias,
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(30),
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: isDark
                        ? const [
                            Color(0xF021142A),
                            Color(0xEB281834),
                            Color(0xF01D1126),
                          ]
                        : [
                            Colors.white.withValues(alpha: 0.90),
                            const Color(0xFFFCF2FA).withValues(alpha: 0.86),
                            Colors.white.withValues(alpha: 0.92),
                          ],
                    stops: const [0.0, 0.5, 1.0],
                  ),
                  border: Border.all(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.09)
                        : Colors.black.withValues(alpha: 0.06),
                    width: 0.85,
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    Expanded(
                      child: _NavTabItem(
                        key: const Key('bottom-nav-home-tab'),
                        icon: Icons.home_outlined,
                        activeIcon: Icons.home_rounded,
                        label: 'Home',
                        isSelected: currentIndex == 0,
                        onTap: () => onTabSelected(0),
                      ),
                    ),
                    Expanded(
                      child: _NavTabItem(
                        key: const Key('bottom-nav-explore-tab'),
                        icon: Icons.search_rounded,
                        activeIcon: Icons.search_rounded,
                        useSearchBadge: true,
                        label: 'Explore',
                        isSelected: currentIndex == 1,
                        onTap: () => onTabSelected(1),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      child: _CenterFocalPlusButton(
                        key: const Key('bottom-nav-create-hub-button'),
                        onTap: onCenterAddTap,
                      ),
                    ),
                    Expanded(
                      child: _NavTabItem(
                        key: const Key('bottom-nav-community-tab'),
                        icon: Icons.groups_outlined,
                        activeIcon: Icons.groups_rounded,
                        label: 'Community',
                        isSelected: currentIndex == 2,
                        onTap: () => onTabSelected(2),
                      ),
                    ),
                    Expanded(
                      child: _NavTabItem(
                        key: const Key('bottom-nav-profile-tab'),
                        icon: Icons.person_outline_rounded,
                        activeIcon: Icons.person_rounded,
                        label: 'Profile',
                        isSelected: currentIndex == 3,
                        onTap: () => onTabSelected(3),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CenterFocalPlusButton extends StatefulWidget {
  final VoidCallback onTap;

  const _CenterFocalPlusButton({super.key, required this.onTap});

  @override
  State<_CenterFocalPlusButton> createState() => _CenterFocalPlusButtonState();
}

class _CenterFocalPlusButtonState extends State<_CenterFocalPlusButton> {
  bool _pressed = false;

  void _handleTapDown(TapDownDetails _) {
    if (!_pressed) setState(() => _pressed = true);
  }

  void _handleTapEnd() {
    if (_pressed) setState(() => _pressed = false);
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final squircle = ContinuousRectangleBorder(
      borderRadius: BorderRadius.circular(38),
      side: BorderSide(
        color: Colors.white.withValues(alpha: isDark ? 0.24 : 0.38),
        width: 0.9,
      ),
    );

    return Semantics(
      button: true,
      label: 'Create on RR',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: _handleTapDown,
        onTapCancel: _handleTapEnd,
        onTapUp: (_) => _handleTapEnd(),
        onTap: () {
          HapticFeedback.mediumImpact();
          widget.onTap();
        },
        child: AnimatedScale(
          scale: _pressed ? 0.91 : 1.0,
          duration: const Duration(milliseconds: 130),
          curve: Curves.easeOutCubic,
          child: Container(
            width: 52,
            height: 52,
            decoration: ShapeDecoration(
              shape: squircle,
              gradient: const LinearGradient(
                begin: Alignment(-0.85, -0.95),
                end: Alignment(0.85, 0.95),
                colors: [
                  Color(0xFFE85BA0),
                  Color(0xFFA82C96),
                  Color(0xFF631A76),
                ],
                stops: [0.0, 0.52, 1.0],
              ),
              shadows: [
                BoxShadow(
                  color: const Color(0xFFD63E85).withValues(
                    alpha: isDark ? 0.42 : 0.32,
                  ),
                  blurRadius: 18,
                  spreadRadius: 0.5,
                  offset: const Offset(0, 6),
                ),
                BoxShadow(
                  color: const Color(0xFF5D196A).withValues(alpha: 0.25),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                // Subtle top frosted glass sheen inside the squircle
                Positioned(
                  top: 3,
                  left: 8,
                  right: 8,
                  height: 16,
                  child: IgnorePointer(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(99),
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [
                            Colors.white.withValues(alpha: 0.30),
                            Colors.white.withValues(alpha: 0.0),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                const Icon(
                  Icons.add_rounded,
                  color: Colors.white,
                  size: 28,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _NavTabItem extends StatelessWidget {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool isSelected;
  final bool useSearchBadge;
  final VoidCallback onTap;

  const _NavTabItem({
    super.key,
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.isSelected,
    this.useSearchBadge = false,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final t = context.sakhiTheme;
    final color = isSelected ? t.primary : t.textMuted;
    return InkWell(
      onTap: () {
        HapticFeedback.selectionClick();
        onTap();
      },
      borderRadius: BorderRadius.circular(22),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOutCubic,
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          gradient: isSelected
              ? LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: isDark
                      ? [
                          t.primary.withValues(alpha: 0.18),
                          t.accentRose.withValues(alpha: 0.12),
                        ]
                      : [
                          Colors.white,
                          const Color(0xFFF5E3FA),
                        ],
                )
              : null,
          border: isSelected
              ? Border.all(
                  color: isDark
                      ? t.primary.withValues(alpha: 0.28)
                      : Colors.black.withValues(alpha: 0.05),
                  width: 0.85,
                )
              : null,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              isSelected
                  ? (useSearchBadge ? Icons.search_rounded : activeIcon)
                  : icon,
              color: color,
              size: 22,
            ),
            const SizedBox(height: 2),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppTypography.navLabel.copyWith(
                fontSize: 10.5,
                color: color,
                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
