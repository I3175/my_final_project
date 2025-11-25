# 1.Bảng users

Mục đích: Lưu thông tin tất cả người dùng trong hệ thống: khách hàng (client), người nhận task (worker), và quản trị viên (admin).

Trường chính:

id: Khóa chính.

email, password: Thông tin đăng nhập.

type: Phân loại người dùng (client, worker, admin).

full_name, phone, avatar, bio, address: Thông tin cá nhân.

rating, total_reviews: Điểm đánh giá và số lượt review cho worker.

balance: Số dư tài khoản.

is_verified, is_active: Trạng thái xác minh và kích hoạt.

created_at, updated_at: Thời gian tạo và cập nhật. 

Nghiệp vụ liên quan:

Xác thực đăng nhập.

Phân quyền theo type.

Quản lý thông tin cá nhân.

Hiển thị rating và reviews cho worker.

Quản lý số dư và giao dịch tài chính.

# 2.Bảng categories

Mục đích: Lưu các loại công việc hoặc lĩnh vực (ví dụ: IT, thiết kế, dọn dẹp).

Trường chính:

id, name, description, icon.

is_active: Trạng thái hoạt động.

created_at.

Nghiệp vụ:

Hiển thị danh mục khi client tạo task.

Nhóm skills và tasks theo category.

# 3.Bảng skills

Mục đích: Lưu các kỹ năng cụ thể, liên kết với categories.

Trường chính:

id, category_id (FK), name, created_at.

Nghiệp vụ:

Liệt kê kỹ năng khi worker đăng ký.

Cho phép client chọn kỹ năng yêu cầu khi tạo task.

# 4.Bảng worker_skills

Mục đích: Liên kết nhiều-một giữa worker và kỹ năng họ sở hữu.

Trường chính:

worker_id (FK), skill_id (FK), experience_years.

UNIQUE(worker_id, skill_id) để tránh trùng kỹ năng cho cùng worker.

Nghiệp vụ:

Quản lý kỹ năng của worker.

Dùng để lọc worker phù hợp với task.

# 5.Bảng tasks 

Mục đích: Lưu thông tin công việc được client tạo.

Trường chính:

client_id (FK), category_id (FK), title, description, budget, location, deadline.

status: Trạng thái công việc (open, assigned, in_progress, completed, cancelled, disputed).

start_images, completion_images: Chuỗi JSON lưu bằng chứng bắt đầu/kết thúc do worker tải lên (giúp đối chiếu thời gian thực hiện).

required_skills, attached_files.

Nghiệp vụ:

Quản lý lifecycle của task.

Liên kết với worker qua task_applications và task_assignments.

Thông báo đến worker khi có task phù hợp.

# 6.Bảng task_applications 

Mục đích: Lưu hồ sơ ứng tuyển của worker cho một task.

Trường chính:

task_id (FK), worker_id (FK), proposed_price, cover_letter, estimated_days.

status: (pending, accepted, rejected, withdrawn).

Nghiệp vụ:

Quản lý đề xuất của worker.

Lọc và chấp nhận ứng viên phù hợp.

# 7.Bảng task_assignments 

Mục đích: Lưu thông tin công việc đã được giao cho worker.

Trường chính:

task_id (FK), worker_id (FK), application_id (FK nếu có).

agreed_price, started_at, completed_at, client_confirmed, worker_confirmed.

Nghiệp vụ:

Theo dõi tiến độ task.

Xác nhận hoàn thành và tạo điều kiện thanh toán.

# 8.Bảng payments (thanh toán)

Mục đích: Quản lý giao dịch giữa client và worker.

Trường chính:

task_id, client_id, worker_id, amount, platform_fee, payment_method, status, transaction_id, paid_at.

Nghiệp vụ:

Thanh toán task.

Tính phí nền tảng.

Quản lý trạng thái (pending, completed, refunded, failed).

# 9.Bảng reviews (đánh giá)

Mục đích: Lưu đánh giá giữa người dùng với nhau.

Trường chính:

task_id, reviewer_id, reviewee_id, rating, comment, tags, is_public.

Nghiệp vụ:

Tạo rating cho worker.

Hiển thị feedback công khai hoặc riêng tư.

# 10.Bảng messages (tin nhắn)

Mục đích: Lưu tin nhắn giữa client và worker.

Trường chính:

task_id, sender_id, receiver_id, content, attachment, is_read.

Nghiệp vụ:

Chat trực tiếp trong task.

Theo dõi trạng thái đã đọc.

# 11.Bảng notifications (thông báo)

Mục đích: Lưu thông báo hệ thống cho người dùng.

Trường chính:

user_id, type, title, content, link, is_read.

Nghiệp vụ:

Thông báo task mới, ứng tuyển, thanh toán, review, v.v.

# 12.Bảng transactions (các giao dịch)

Mục đích: Quản lý lịch sử tài chính của người dùng.

Trường chính:

user_id, type (deposit, withdrawal, payment, refund, fee), amount, balance_after, reference_id, description.

Nghiệp vụ:

Theo dõi số dư người dùng.
