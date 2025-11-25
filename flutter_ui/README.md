# TaskMaster Flutter App

Ứng dụng Flutter cho TaskMaster với authentication và role-based navigation.

## Cấu trúc

```
lib/
├── main.dart                 # Entry point với routing logic
├── models/
│   └── user_model.dart      # User model
├── services/
│   ├── api_service.dart     # API calls
│   └── storage_service.dart # Local storage
├── providers/
│   └── auth_provider.dart   # Authentication state management
├── screens/
│   ├── auth/
│   │   └── login_screen.dart
│   ├── client/
│   │   └── client_home_screen.dart
│   └── worker/
│       └── worker_home_screen.dart
└── utils/
    └── app_config.dart      # API configuration
```

## Setup

### 1. Cài đặt dependencies

```bash
flutter pub get
```

### 2. Cấu hình API URL

Mở `lib/utils/app_config.dart` và thay đổi `baseUrl`:

```dart
// Android Emulator
static const String baseUrl = 'http://10.0.2.2:3000/api';

// Thiết bị thật (thay YOUR_IP bằng IP máy chủ)
static const String baseUrl = 'http://YOUR_IP:3000/api';

// Production
static const String baseUrl = 'https://your-domain.com/api';
```

### 3. Chạy ứng dụng

```bash
flutter run
```

## Tính năng hiện tại

✅ **Login Screen**
- Form đăng nhập với email/password
- Validation
- Remember me option
- Loading state
- Error handling

✅ **Role-based Navigation**
- Tự động điều hướng sau khi login thành công
- Client → ClientHomeScreen
- Worker → WorkerHomeScreen

✅ **Authentication**
- JWT token storage
- User data persistence
- Auto-login khi app khởi động lại
- Logout functionality

## API Endpoints sử dụng

- `POST /api/auth/login` - Đăng nhập
- `GET /api/auth/profile` - Lấy thông tin user (chưa dùng)

## Lưu ý

- Đảm bảo server đang chạy trước khi test app
- Với Android Emulator, dùng `10.0.2.2` thay vì `localhost`
- Token được lưu trong SharedPreferences
- User data được lưu dưới dạng JSON

## Bước tiếp theo

- [ ] Thêm màn hình đăng ký
- [ ] Thêm refresh token logic
- [ ] Thêm error handling tốt hơn
- [ ] Thêm loading indicators
- [ ] Thêm validation mạnh hơn
