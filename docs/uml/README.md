# HƯỚNG DẪN SỬ DỤNG BIỂU ĐỒ UML

Thư mục này chứa các file biểu đồ UML cho hệ thống TaskMaster, bao gồm:
- **Use Case Diagram**: Mô tả các actor và use case
- **Sequence Diagram**: Mô tả luồng tương tác giữa các thành phần
- **Activity Diagram**: Mô tả quy trình hoạt động của hệ thống

## 📁 CẤU TRÚC FILE

```
docs/
├── UML_DIAGRAMS.md          # Mô tả chi tiết các biểu đồ (cho Word)
├── uml/
│   ├── README.md            # File này
│   ├── use_case_diagram.puml           # Use Case Diagram (PlantUML)
│   ├── sequence_task_workflow.puml     # Sequence: Task Workflow
│   ├── sequence_chat.puml              # Sequence: Chat System
│   ├── activity_task_lifecycle.puml    # Activity: Task Lifecycle
│   ├── activity_payment_flow.puml      # Activity: Payment Flow
│   └── mermaid_diagrams.md             # Tất cả biểu đồ dạng Mermaid
```

## 🎨 CÁCH SỬ DỤNG

### 1. File PlantUML (.puml)

**Cài đặt:**
- **VS Code**: Cài extension "PlantUML"
- **Online**: http://www.plantuml.com/plantuml/
- **CLI**: `npm install -g node-plantuml`

**Sử dụng:**
1. Mở file `.puml` trong VS Code
2. Nhấn `Alt+D` để preview (với extension PlantUML)
3. Hoặc copy code vào http://www.plantuml.com/plantuml/ để render online
4. Export sang PNG/SVG: `puml generate -o output.png input.puml`

### 2. File Mermaid (.md)

**Cài đặt:**
- **VS Code**: Extension "Markdown Preview Mermaid Support"
- **Online**: https://mermaid.live/
- **CLI**: `npm install -g @mermaid-js/mermaid-cli`

**Sử dụng:**
1. Mở file `mermaid_diagrams.md` trong VS Code
2. Preview Markdown (Ctrl+Shift+V)
3. Hoặc copy code vào https://mermaid.live/
4. Export: `mmdc -i input.mmd -o output.png`

### 3. File Word (UML_DIAGRAMS.md)

File này chứa mô tả chi tiết để bạn vẽ thủ công trong Word:

1. Mở file `UML_DIAGRAMS.md`
2. Đọc mô tả chi tiết
3. Mở Microsoft Word
4. Sử dụng Shapes để vẽ:
   - **Use Case**: Hình oval
   - **Actor**: Hình người
   - **Activity**: Hình chữ nhật bo góc
   - **Decision**: Hình thoi
   - **Start/End**: Hình tròn

## 📊 CÁC BIỂU ĐỒ CÓ SẴN

### Use Case Diagram
- **File**: `use_case_diagram.puml` hoặc `mermaid_diagrams.md` (phần 1)
- **Mô tả**: Tất cả các actor (Client, Worker, Admin) và use case của họ

### Sequence Diagrams
1. **Task Workflow** (`sequence_task_workflow.puml`)
   - Client tạo Task
   - Worker ứng tuyển
   - Client chấp nhận
   - Worker bắt đầu Task

2. **Chat System** (`sequence_chat.puml`)
   - Tạo conversation
   - Gửi/nhận tin nhắn
   - Đánh dấu đã đọc

### Activity Diagrams
1. **Task Lifecycle** (`activity_task_lifecycle.puml`)
   - Từ tạo task đến hoàn thành
   - Bao gồm payment flow

2. **Payment Flow** (`activity_payment_flow.puml`)
   - Quy trình thanh toán chi tiết
   - App payment vs Offline payment

3. **Worker Deposit** (trong `mermaid_diagrams.md`)
   - Quy trình nạp tiền vào ví

## 🔧 CÔNG CỤ HỖ TRỢ

### Online Tools (Miễn phí)
- **PlantUML Online**: http://www.plantuml.com/plantuml/
- **Mermaid Live**: https://mermaid.live/
- **Draw.io**: https://app.diagrams.net/ (hỗ trợ import PlantUML)

### Desktop Tools
- **VS Code** + Extensions (khuyến nghị)
- **IntelliJ IDEA** (hỗ trợ PlantUML)
- **Microsoft Visio** (có phí, chuyên nghiệp)

### CLI Tools
```bash
# PlantUML
npm install -g node-plantuml
puml generate -o output.png input.puml

# Mermaid
npm install -g @mermaid-js/mermaid-cli
mmdc -i input.mmd -o output.png
```

## 📝 GHI CHÚ

1. **PlantUML** phù hợp cho:
   - Sequence diagrams
   - Use case diagrams
   - Activity diagrams
   - Class diagrams

2. **Mermaid** phù hợp cho:
   - Quick prototyping
   - Documentation trong Markdown
   - GitHub/GitLab rendering

3. **Word** phù hợp cho:
   - Báo cáo chính thức
   - Tùy chỉnh cao
   - Export PDF

## 🚀 QUICK START

### Render PlantUML online:
1. Mở http://www.plantuml.com/plantuml/
2. Copy nội dung file `.puml`
3. Paste vào editor
4. Download PNG/SVG

### Render Mermaid online:
1. Mở https://mermaid.live/
2. Copy code từ `mermaid_diagrams.md`
3. Paste vào editor
4. Download PNG/SVG

### Vẽ trong Word:
1. Đọc `UML_DIAGRAMS.md`
2. Mở Word → Insert → Shapes
3. Vẽ theo mô tả
4. Sử dụng SmartArt cho flowcharts

## 📞 HỖ TRỢ

Nếu gặp vấn đề:
1. Kiểm tra syntax của PlantUML/Mermaid
2. Sử dụng online editor để debug
3. Tham khảo documentation:
   - PlantUML: https://plantuml.com/
   - Mermaid: https://mermaid.js.org/

