import 'package:flutter/foundation.dart';

class SakhiWebPreviewController extends ChangeNotifier {
  SakhiWebPreviewController._();

  static final SakhiWebPreviewController instance =
      SakhiWebPreviewController._();

  bool get isPreviewMode => false;
  String get activeScreen => 'login';

  void initialize() {}
}
