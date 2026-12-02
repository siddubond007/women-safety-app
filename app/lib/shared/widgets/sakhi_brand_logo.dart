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
            fallbackAsset: AppAssets.rrLogo,
            width: width,
            height: height,
            fit: BoxFit.contain,
            fallbackBuilder: (_) => Image.asset(
              AppBrand.logoAsset,
              width: width,
              height: height,
              fit: BoxFit.contain,
            ),
          ),
        );
      },
    );
  }
}
