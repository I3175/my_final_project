# 🔐 HƯỚNG DẪN CẤU HÌNH VÀ SỬ DỤNG GOOGLE OAUTH

## 📋 TỔNG QUAN

Hệ thống đã được tích hợp Google OAuth 2.0 để cho phép người dùng đăng nhập bằng tài khoản Google của họ.

---

## ⚙️ CẤU HÌNH

### 1. Tạo Google OAuth Credentials

1. Truy cập [Google Cloud Console](https://console.cloud.google.com/)
2. Tạo project mới hoặc chọn project hiện có
3. Vào **APIs & Services** > **Credentials**
4. Click **Create Credentials** > **OAuth client ID**
5. Chọn **Web application**
6. Cấu hình:
   - **Name**: TaskMaster (hoặc tên bạn muốn)
   - **Authorized JavaScript origins**: 
     - `http://localhost:3000` (development)
     - `https://yourdomain.com` (production)
   - **Authorized redirect URIs**:
     - `http://localhost:3000/api/auth/google/callback` (development)
     - `https://yourdomain.com/api/auth/google/callback` (production)
7. Lưu **Client ID** và **Client Secret**

### 2. Cấu Hình Environment Variables

Thêm các biến môi trường sau vào file `.env`:

```env
# Google OAuth Configuration
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Backend URL (for redirect URI)
BACKEND_URL=http://localhost:3000

# Frontend URL (for redirect after login)
FRONTEND_URL=http://localhost:3000
```

**Lưu ý:**
- `GOOGLE_CLIENT_ID`: Lấy từ Google Cloud Console
- `GOOGLE_CLIENT_SECRET`: Lấy từ Google Cloud Console
- `BACKEND_URL`: URL của backend server
- `FRONTEND_URL`: URL của frontend (để redirect sau khi login)

---

## 🚀 CÁCH SỬ DỤNG

### Endpoint 1: Khởi Tạo Google OAuth

**GET** `/api/auth/google`

**Mô tả:** Redirect người dùng đến Google OAuth consent screen

**Request:**
```http
GET /api/auth/google
```

**Response:**
- **302 Redirect** đến Google OAuth consent screen

**Ví dụ:**
```javascript
// Trong frontend
window.location.href = 'http://localhost:3000/api/auth/google';
```

**Flow:**
1. User click "Continue with Google"
2. Frontend redirect đến `/api/auth/google`
3. Server redirect đến Google OAuth consent screen
4. User chọn tài khoản Google và cấp quyền
5. Google redirect về `/api/auth/google/callback?code=...`

---

### Endpoint 2: Xử Lý Google OAuth Callback

**GET** `/api/auth/google/callback`

**Mô tả:** Xử lý callback từ Google, tạo/login user, và redirect về frontend với token

**Request:**
```http
GET /api/auth/google/callback?code=AUTHORIZATION_CODE
```

**Query Parameters:**
- `code` (required): Authorization code từ Google
- `error` (optional): Error message nếu có lỗi

**Response:**
- **302 Redirect** đến frontend với token:
  - Success: `/auth/login?token=JWT_TOKEN&userType=client|worker|admin`
  - Error: `/auth/login?error=ERROR_MESSAGE`

**Flow:**
1. Google redirect về `/api/auth/google/callback?code=...`
2. Server exchange code lấy access token
3. Server lấy user info từ Google
4. Server tạo user mới (nếu chưa có) hoặc login user hiện có
5. Server generate JWT token
6. Server redirect về frontend với token
7. Frontend lưu token và redirect đến trang phù hợp

---

## 📝 CHI TIẾT IMPLEMENTATION

### 1. Routes

```javascript
// src/routes/auth.routes.js
router.get('/google', authController.googleAuth);
router.get('/google/callback', authController.googleCallback);
```

### 2. Controller

```javascript
// src/controllers/authController.js
const googleAuth = async (req, res) => {
  // Redirect đến Google OAuth
};

const googleCallback = async (req, res) => {
  // Xử lý callback và redirect về frontend
};
```

### 3. Service

```javascript
// src/services/authService.js
getGoogleAuthUrl() {
  // Tạo Google OAuth URL
}

exchangeCodeForToken(code) {
  // Exchange code lấy access token
}

getGoogleUserInfo(accessToken) {
  // Lấy user info từ Google
}

handleGoogleCallback(code) {
  // Xử lý toàn bộ flow
}
```

---

## 🔄 FLOW DIAGRAM

```
┌─────────┐
│  User   │
└────┬────┘
     │ 1. Click "Continue with Google"
     ▼
┌─────────────────┐
│  Frontend       │
│  login.html     │
└────┬────────────┘
     │ 2. Redirect to /api/auth/google
     ▼
┌─────────────────┐
│  Backend        │
│  /api/auth/google│
└────┬────────────┘
     │ 3. Redirect to Google OAuth
     ▼
┌─────────────────┐
│  Google OAuth   │
│  Consent Screen │
└────┬────────────┘
     │ 4. User grants permission
     │ 5. Redirect to /api/auth/google/callback?code=...
     ▼
┌──────────────────────────┐
│  Backend                 │
│  /api/auth/google/callback│
│  - Exchange code         │
│  - Get user info         │
│  - Create/login user     │
│  - Generate JWT token    │
└────┬─────────────────────┘
     │ 6. Redirect to /auth/login?token=...&userType=...
     ▼
┌─────────────────┐
│  Frontend       │
│  login.html     │
│  - Save token   │
│  - Redirect     │
└────┬────────────┘
     │ 7. Redirect to dashboard
     ▼
┌─────────────────┐
│  Dashboard      │
│  (client/worker)│
└─────────────────┘
```

---

## 🎯 TÍNH NĂNG

### ✅ Đã Implement

1. **Google OAuth 2.0 Flow**
   - Authorization code flow
   - Token exchange
   - User info retrieval

2. **User Management**
   - Tự động tạo user mới nếu chưa có
   - Login user hiện có nếu đã có
   - Update user info từ Google (avatar, name)

3. **Security**
   - CSRF protection với state parameter
   - JWT token generation
   - Secure token storage

4. **Error Handling**
   - Xử lý lỗi từ Google
   - Error messages rõ ràng
   - Redirect về frontend với error

### 📌 Lưu Ý

1. **User Type Selection**
   - Hiện tại, user mới từ Google OAuth sẽ mặc định là `client`
   - Có thể cải thiện bằng cách:
     - Thêm bước chọn user type sau khi OAuth
     - Hoặc lưu preference trong session

2. **Password**
   - User đăng ký qua Google OAuth không có password
   - Nếu muốn set password sau, cần thêm flow "Set Password"

3. **Email Verification**
   - User từ Google OAuth được tự động verify (`is_verified = 1`)
   - Vì Google đã verify email

---

## 🧪 TESTING

### Test Local

1. **Cấu hình Google OAuth:**
   ```env
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   BACKEND_URL=http://localhost:3000
   FRONTEND_URL=http://localhost:3000
   ```

2. **Start server:**
   ```bash
   npm run dev
   ```

3. **Test flow:**
   - Mở `http://localhost:3000/auth/login.html`
   - Click "Continue with Google"
   - Chọn tài khoản Google
   - Kiểm tra redirect và login

### Test Production

1. Cập nhật redirect URIs trong Google Cloud Console
2. Cập nhật environment variables
3. Test lại flow

---

## 🐛 TROUBLESHOOTING

### Lỗi 404

**Nguyên nhân:** Endpoint chưa được implement (đã fix)

**Giải pháp:** Đảm bảo đã có routes và controllers

### Lỗi "Google OAuth not configured"

**Nguyên nhân:** Thiếu environment variables

**Giải pháp:** Thêm `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` vào `.env`

### Lỗi "redirect_uri_mismatch"

**Nguyên nhân:** Redirect URI không khớp với cấu hình trong Google Cloud Console

**Giải pháp:** 
- Kiểm tra redirect URI trong Google Cloud Console
- Đảm bảo `GOOGLE_REDIRECT_URI` hoặc `BACKEND_URL` đúng

### Lỗi "invalid_grant"

**Nguyên nhân:** Authorization code đã được sử dụng hoặc hết hạn

**Giải pháp:** Thử lại flow từ đầu

---

## 📚 TÀI LIỆU THAM KHẢO

- [Google OAuth 2.0 Documentation](https://developers.google.com/identity/protocols/oauth2)
- [Google OAuth 2.0 for Web Server Applications](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google User Info API](https://developers.google.com/identity/protocols/oauth2/openid-connect#obtainuserinfo)

---

## ✅ CHECKLIST

- [x] Implement Google OAuth routes
- [x] Implement Google OAuth controller
- [x] Implement Google OAuth service
- [x] Update frontend để xử lý callback
- [x] Error handling
- [x] Documentation

---

*Cập nhật: $(date)*
*Phiên bản: 1.0*

