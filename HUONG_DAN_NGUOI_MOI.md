# Hướng dẫn sử dụng App Quản Lý Tài Chính (Dành cho người mới)

Bạn **không cần copy file Google Sheet** hay cài đặt kỹ thuật phức tạp. Dữ liệu tài chính của bạn được **khóa riêng theo tài khoản cá nhân** — không ai khác (kể cả người gửi link) xem được tiền của bạn.

---

## 1. Mở app & tạo tài khoản riêng (30 giây)
1. Bấm mở link Web App được chia sẻ (khuyên mở bằng **Chrome** trên điện thoại hoặc máy tính).
2. Bấm **Đăng nhập với Google** *(hoặc nhập Email + Mật khẩu → bấm **Đăng ký mới**)*.
3. Đăng nhập xong là bạn có ngay sổ tài chính riêng, đồng bộ tự động giữa **điện thoại ↔ máy tính**.

## 2. Đổi giao diện theo sở thích
- Bấm nút **🎨 Giao diện** ở góc dưới màn hình để chọn 1 trong 4 kiểu:
  - **Cyber-Teal**: Nền tối xanh ngọc chuyên nghiệp.
  - **Sáng tối giản**: Nền trắng sạch, dễ nhìn ban ngày.
  - **Midnight OLED**: Đen tuyền tiết kiệm pin.
  - **Emerald Wealth**: Xanh lá tài chính cổ điển.
- Giao diện bạn chọn sẽ **tự lưu theo tài khoản** và đồng bộ trên mọi thiết bị.

## 3. Cài ra màn hình chính điện thoại (dùng như app thật)
- **Android (Chrome):** Bấm dấu **⋮** (góc trên phải) → chọn **Thêm vào màn hình chính / Cài đặt ứng dụng**.
- **iPhone (Safari / Chrome):** Bấm nút **Chia sẻ (↑)** → chọn **Thêm vào MH chính**.

## 4. Bắt đầu ghi thu chi nhanh
- Bấm nút **`+`** ở giữa thanh dưới cùng để nhập thu/chi (hoặc bấm **🎙️ Nói** để nhập bằng giọng nói).
- Vào **Cài đặt** để thêm tên ví/tài sản ban đầu, đặt mục tiêu năm và ngân sách từng hạng mục.
- Nếu muốn xem thử cách app hoạt động, có thể bấm nạp **dữ liệu mẫu** rồi xóa khi dùng thật.

## 5. (Tùy chọn) Bật tự động quét email biến động số dư Gmail
Tính năng này hoàn toàn **tự chọn** — bạn chỉ cần làm nếu muốn app tự lấy giao dịch từ email ngân hàng:
- Xin file **`gmail-to-supabase.gs`** từ người chia sẻ app.
- Mở https://script.google.com → **Dự án mới** → dán file → Lưu.
- Vào **Cài đặt dự án → Thuộc tính tập lệnh (Script Properties)** và điền **email + mật khẩu tài khoản app của chính bạn**, cùng tối đa 3 email ngân hàng (cách nhau dấu phẩy).
- Chạy `quetGmailDayLenSupabase` (cấp quyền Gmail của riêng bạn) rồi chạy `setupTrigger15Phut` để tự quét mỗi 15 phút.
- *(Bạn hoàn toàn yên tâm vì script chạy bên trong chính Gmail của bạn, không chia sẻ quyền đọc email cho bất kỳ ai).*
