// ============================================================
// CẤU HÌNH SUPABASE CHO WEB APP ĐA NGƯỜI DÙNG
// Lấy 2 giá trị này trong: Supabase Dashboard -> Settings -> API
// Lưu ý: ANON KEY an toàn để công khai vì dữ liệu đã khóa bằng RLS
// TUYỆT ĐỐI KHÔNG dán "service_role" key vào file này!
// ============================================================
window.SUPABASE_CONFIG = {
  SUPABASE_URL: "https://ervqeejnzufxosvtecwe.supabase.co/rest/v1/",       // VD: https://abcdefgh.supabase.co
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVydnFlZWpuenVmeG9zdnRlY3dlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5Mzc3MTQsImV4cCI6MjExMzUxMzcxNH0.l048pnLmpAELIHwYwQiDy1eTY-5MmvFN58juxCyhHgg" // VD: eyJhbGciOiJIUzI1NiIs...
};
