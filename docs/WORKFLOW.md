# 1.Backend Infrastructure:

server.js - Main application entry point
Database connection với SQLite
Constants & configuration
Swagger documentation setup


# 2.Authentication System:

Register: Đăng ký cho Client và Worker
Login: Xác thực với JWT
Logout: Client-side token removal
Profile Management: Xem và cập nhật profile
Change Password: Đổi mật khẩu với validation


# 3.Security Features:
Password hashing với bcrypt (10 salt rounds)
JWT token authentication (expires 24h)
Input validation với express-validator
Role-based access control middleware
SQL injection prevention

# 4.API Documentation:
Swagger UI tại /api/api-docs
JSDoc comments cho tất cả endpoints
Interactive API testing

# 5.UI Pages:
Login page với responsive design
Register page với user type selection
Modern gradient design

# Client
- Task CRUD (Create, Read, Update, Delete)
- Task filtering & search
- Task status management
- Task assignment workflow
- File attachment handling

# Worker 
- Browse available tasks
- Task filtering by skills/category/budget
- Apply to tasks
- Track application status
- My tasks dashboard