import 'dart:convert';
import 'package:http/http.dart' as http;
import '../utils/app_config.dart';
import '../models/user_model.dart';
import 'storage_service.dart';

class ApiService {
  final StorageService storageService;
  final String baseUrl;

  ApiService({
    required this.storageService,
    String? baseUrl,
  }) : baseUrl = baseUrl ?? AppConfig.baseUrl;

  Future<Map<String, String>> _getHeaders({bool includeAuth = true}) async {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (includeAuth) {
      final token = await storageService.getToken();
      if (token != null) {
        headers['Authorization'] = 'Bearer $token';
      }
    }

    return headers;
  }

  Future<Map<String, dynamic>> login(String email, String password, {bool? rememberMe}) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl${AppConfig.loginEndpoint}'),
        headers: await _getHeaders(includeAuth: false),
        body: jsonEncode({
          'email': email,
          'password': password,
          if (rememberMe != null) 'rememberMe': rememberMe,
        }),
      ).timeout(AppConfig.connectTimeout);

      final responseData = jsonDecode(response.body) as Map<String, dynamic>;

      if (response.statusCode == 200 && responseData['success'] == true) {
        // Lưu token và user
        final data = responseData['data'] as Map<String, dynamic>;
        final token = data['token'] as String;
        final userJson = data['user'] as Map<String, dynamic>;
        
        await storageService.saveToken(token);
        await storageService.saveUser(UserModel.fromJson(userJson));
        
        return {
          'success': true,
          'user': userJson,
          'token': token,
        };
      } else {
        throw Exception(responseData['message'] ?? 'Login failed');
      }
    } catch (e) {
      if (e is Exception) {
        rethrow;
      }
      throw Exception('Network error: ${e.toString()}');
    }
  }

  Future<UserModel> getProfile() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl${AppConfig.profileEndpoint}'),
        headers: await _getHeaders(),
      ).timeout(AppConfig.connectTimeout);

      final responseData = jsonDecode(response.body) as Map<String, dynamic>;

      if (response.statusCode == 200 && responseData['success'] == true) {
        final userJson = responseData['data'] as Map<String, dynamic>;
        return UserModel.fromJson(userJson);
      } else {
        throw Exception(responseData['message'] ?? 'Failed to get profile');
      }
    } catch (e) {
      if (e is Exception) {
        rethrow;
      }
      throw Exception('Network error: ${e.toString()}');
    }
  }
}

