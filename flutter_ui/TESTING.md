# Hướng dẫn Test

## Bước 1: Đảm bảo server đang chạy

```bash
# Từ thư mục root của project
npm start
# hoặc
npm run dev
```

Server sẽ chạy tại `http://localhost:3000`

## Bước 2: Cấu hình API URL trong Flutter

Mở `lib/utils/app_config.dart`:

- **Android Emulator**: `http://10.0.2.2:3000/api`
- **Thiết bị thật**: `http://IP_MÁY_CHỦ:3000/api` (ví dụ: `http://192.168.1.100:3000/api`)
- **iOS Simulator**: `http://localhost:3000/api`

## Bước 3: Tạo tài khoản test (nếu chưa có)

Có thể tạo tài khoản qua:
- Web interface: `http://localhost:3000/auth/register.html`
- Hoặc API: `POST http://localhost:3000/api/auth/register`

Ví dụ với curl:
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "client@test.com",
    "password": "123456",
    "type": "client",
    "full_name": "Test Client"
  }'

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "worker@test.com",
    "password": "123456",
    "type": "worker",
    "full_name": "Test Worker"
  }'
```

## Bước 4: Chạy Flutter app

```bash
cd flutter_ui
flutter run
```

## Bước 5: Test login

1. Nhập email và password
2. Click "Đăng nhập"
3. Nếu thành công:
   - Client sẽ thấy màn hình "Client Dashboard"
   - Worker sẽ thấy màn hình "Worker Dashboard"
4. Nếu thất bại, kiểm tra:
   - Server có đang chạy không?
   - API URL có đúng không?
   - Email/password có đúng không?

## Troubleshooting

### Lỗi "Connection refused"
- Kiểm tra server có đang chạy không
- Kiểm tra API URL trong `app_config.dart`
- Với emulator, đảm bảo dùng `10.0.2.2` thay vì `localhost`

### Lỗi "401 Unauthorized"
- Kiểm tra email/password
- Kiểm tra user có tồn tại trong database không

### Lỗi "Network error"
- Kiểm tra kết nối mạng
- Kiểm tra firewall
- Kiểm tra CORS trên server (đã được enable sẵn)

## Test với Postman/curl

Test API login trực tiếp:

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "client@test.com",
    "password": "123456"
  }'
```

Response mong đợi:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": 1,
      "email": "client@test.com",
      "type": "client",
      "full_name": "Test Client",
      ...
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

