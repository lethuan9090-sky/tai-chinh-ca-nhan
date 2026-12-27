# Hướng dẫn thiết lập cho Chủ App (làm 1 lần duy nhất)

Gói này chạy **độc lập 100%** trên **GitHub Pages + Supabase**, **không cần file Google Sheet `2026`**.
Mỗi người dùng có tài khoản riêng, dữ liệu khóa riêng bằng **Row Level Security (RLS)**, đổi được **4 giao diện** và đồng bộ tức thì giữa điện thoại ↔ máy tính.

---

## Bước 1: Tạo dự án Supabase (miễn phí)
1. Truy cập https://supabase.com → đăng nhập bằng GitHub hoặc email.
2. Bấm **New project**:
   - Đặt tên: `tai-chinh-2026`
   - Chọn Region gần Việt Nam: **Singapore (`ap-southeast-1`)**
   - Đặt mật khẩu database mạnh (lưu lại ở chỗ riêng).
3. Chờ khoảng 1–2 phút cho project khởi tạo xong.

## Bước 2: Tạo bảng & khóa bảo mật từng người dùng
1. Ở menu trái Supabase, chọn **SQL Editor** → bấm **New query**.
2. Mở file **`schema.sql`** trong gói này → copy toàn bộ nội dung dán vào → bấm **Run**.
3. Hiện chữ **Success** là xong (đã tạo sẵn bảng `user_profiles`, `transactions`, khóa RLS và bật Realtime).

## Bước 3: Điền 2 thông số kết nối vào `supabase-config.js`
1. Trong Supabase, vào **Settings → API**.
2. Copy **Project URL** và **`anon` `public` key** *(tuyệt đối KHÔNG dùng `service_role` key)*.
3. Mở file **`supabase-config.js`** và dán 2 giá trị đó vào:
   ```js
   window.SUPABASE_CONFIG = {
     SUPABASE_URL: "https://xxxxxx.supabase.co",
     SUPABASE_ANON_KEY: "eyJhbGciOi..."
   };
   ```

## Bước 4: Đưa Web App lên GitHub Pages (miễn phí)
1. Tạo 1 repository mới trên GitHub (ví dụ: `tai-chinh-ca-nhan`, để **Public** để dùng GitHub Pages miễn phí).
2. Upload các file sau lên thư mục gốc của repository:
   - `index.html`
   - `supabase-config.js`
   - `supabase-adapter.js`
   - `theme-switcher.js`
   - `manifest.json`
   - `sw.js`
   - `icon.svg`
   *(Không cần upload `schema.sql`, `gmail-to-supabase.gs` hay 2 file `.md` hướng dẫn).*
3. Vào **Settings → Pages**:
   - Source: **Deploy from a branch**
   - Branch: **`main`** / **`(root)`** → bấm **Save**.
4. Chờ 1 phút, bạn sẽ có link web duy nhất dạng:
   `https://ten-github-cua-ban.github.io/tai-chinh-ca-nhan/`

## Bước 5: Cấu hình đăng nhập (Authentication)
- **Dùng Email/Mật khẩu (chạy ngay lập tức):** Vào **Authentication → Providers → Email** — đã bật sẵn. *(Mẹo thử nhanh: có thể tạm tắt **Confirm email** nếu muốn người mới đăng ký xong vào app ngay không cần mở mail xác nhận).*
- **Bật thêm nút "Đăng nhập với Google" (tùy chọn):**
  1. Vào **Authentication → URL Configuration**, thêm link GitHub Pages của bạn vào **Site URL** và **Redirect URLs**.
  2. Vào Google Cloud Console tạo **OAuth Client ID (Web application)**, dán callback URL mà Supabase cung cấp.
  3. Dán Client ID & Client Secret vào **Supabase → Authentication → Providers → Google** → bật **Enable**.

## Bước 6 (Tùy chọn): Gắn tự quét Gmail ngân hàng cho riêng bạn
Nếu muốn giữ tính năng tự đọc email biến động số dư Gmail mà không cần file `2026`:
1. Mở https://script.google.com → **Dự án mới**.
2. Dán toàn bộ nội dung file **`gmail-to-supabase.gs`** → Lưu.
3. Vào **Cài đặt dự án (bánh răng) → Thuộc tính tập lệnh (Script Properties)**, thêm 5 dòng:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_EMAIL` (email đăng nhập app của bạn)
   - `SUPABASE_PASSWORD` (mật khẩu email đăng nhập app của bạn)
   - `BANK_EMAILS` (tối đa 3 email ngân hàng, cách nhau dấu phẩy)
4. Chạy **`quetGmailDayLenSupabase`** để cấp quyền Gmail, sau đó chạy **`setupTrigger15Phut`** 1 lần để tự quét ngầm mỗi 15 phút.

## Lưu ý bảo trì
- Gói Supabase miễn phí có thể tạm ngủ nếu **7 ngày liên tiếp không có ai mở app** (mở lại chờ vài giây là tự chạy).
- Khi muốn nâng cấp giao diện hay thêm tính năng sau này, bạn chỉ cần sửa file trên GitHub → **mọi người dùng tự động nhận bản mới** khi mở lại app.
