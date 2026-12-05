import 'package:flutter/material.dart';

import '../../core/assets/app_assets.dart';
import '../../core/branding/app_brand.dart';
import '../../core/config/sakhi_visual_config_service.dart';
import '../../core/widgets/sakhi_visual_asset_image.dart';

class SakhiBrandLogo extends StatelessWidget {
  const SakhiBrandLogo({
    super.key,
    this.width = 148,
    this.height = 120,
  });

  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final localLogoAsset = isDark ? AppAssets.rrLogoDark : AppAssets.rrLogo;
    return ListenableBuilder(
      listenable: SakhiVisualConfigService.instance,
      builder: (context, _) {
        final visual = SakhiVisualConfigService.instance.config;
        return Semantics(
          image: true,
          label: visual.appName.isNotEmpty
              ? '${visual.appName} — ${visual.tagline}'
              : AppBrand.logoSemanticsLabel,
          child: SakhiVisualAssetImage(
            key: const Key('sakhi-logo-lockup'),
            remoteUrl: visual.logoUrl,
            fallbackAsset: localLogoAsset,
            width: width,
            height: height,
            fit: BoxFit.contain,
            fallbackBuilder: (_) => Image.asset(
              localLogoAsset,
              width: width,
              height: height,
              fit: BoxFit.contain,
              filterQuality: FilterQuality.high,
              gaplessPlayback: true,
            ),
          ),
        );
      },
    );
  }
}
