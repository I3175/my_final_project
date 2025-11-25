import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform, kIsWeb;

class AppConfig {
  static const String _defaultBaseUrl = 'http://localhost:3000/api/app';

  /// Dynamic base URL that maps the correct localhost alias depending on platform.
  /// Helps Android emulator reach the dev API instead of pointing to its own loopback.
  static final String baseUrl = _resolveBaseUrl();

  // API endpoints
  static const String loginEndpoint = '/auth/login';
  static const String registerEndpoint = '/auth/register';
  static const String profileEndpoint = '/auth/profile';

  // Timeouts
  static const Duration connectTimeout = Duration(seconds: 30);
  static const Duration receiveTimeout = Duration(seconds: 30);

  static String _resolveBaseUrl() {
    if (kIsWeb) {
      return _defaultBaseUrl;
    }

    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return 'http://10.0.2.2:3000/api/app';
      case TargetPlatform.iOS:
        return 'http://127.0.0.1:3000/api/app';
      default:
        return _defaultBaseUrl;
    }
  }
}

