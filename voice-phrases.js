/**
 * BỘ 100 MẪU CÂU NÓI TIẾNG VIỆT THÔNG MINH CHO THU & CHI
 * Giúp nhận diện đúng loại (income / expense) và hạng mục ngay khi nói tự nhiên
 */
(function () {
  const RULES = [
    // === 1. ĂN UỐNG (18 mẫu) ===
    { type: 'expense', cat: 'Ăn uống', kw: ['ăn sáng', 'ăn trưa', 'ăn tối', 'ăn vặt', 'uống cà phê', 'cà phê', 'cafe', 'trà sữa', 'ăn phở', 'ăn bún', 'ăn cơm', 'đặt đồ ăn', 'grabfood', 'shopeefood', 'đi nhậu', 'uống bia', 'đi ăn nhà hàng', 'mua nước uống'] },

    // === 2. DI CHUYỂN (12 mẫu) ===
    { type: 'expense', cat: 'Di chuyển', kw: ['đổ xăng', 'thay nhớt', 'rửa xe', 'sửa xe', 'gửi xe', 'bắt grab', 'gọi be', 'đi taxi', 'mua vé xe', 'vé tàu', 'vé máy bay', 'phí cầu đường'] },

    // === 3. NHÀ Ở & HÓA ĐƠN (12 mẫu) ===
    { type: 'expense', cat: 'Nhà ở', kw: ['tiền nhà', 'thuê nhà', 'tiền trọ', 'đóng tiền điện', 'tiền điện', 'tiền nước', 'đóng tiền mạng', 'tiền wifi', 'phí chung cư', 'tiền rác', 'mua bình ga', 'sửa nhà'] },

    // === 4. MUA SẮM (10 mẫu) ===
    { type: 'expense', cat: 'Mua sắm', kw: ['mua quần áo', 'mua giày', 'mua túi xách', 'mua mỹ phẩm', 'đặt shopee', 'mua lazada', 'mua tiktok', 'mua đồ dùng', 'đi siêu thị', 'mua điện thoại'] },

    // === 5. SỨC KHỎE (8 mẫu) ===
    { type: 'expense', cat: 'Sức khỏe', kw: ['mua thuốc', 'đi khám bệnh', 'khám bác sĩ', 'nha khoa', 'tiền bảo hiểm y tế', 'tập gym', 'mua thực phẩm chức năng', 'xét nghiệm'] },

    // === 6. GIA ĐÌNH & BIẾU BỐ MẸ (8 mẫu) ===
    { type: 'expense', cat: 'Biếu bố mẹ', kw: ['biếu bố mẹ', 'gửi tiền về quê', 'cho bố mẹ', 'mua quà cho mẹ', 'mua quà cho bố', 'mừng tuổi bố mẹ', 'đóng học cho con', 'mua sữa cho con'] },

    // === 7. GIẢI TRÍ & XÃ GIAO (8 mẫu) ===
    { type: 'expense', cat: 'Giải trí', kw: ['xem phim', 'đi chơi', 'du lịch', 'mừng cưới', 'mừng sinh nhật', 'đám giỗ', 'mua netflix', 'nạp game'] },

    // === 8. GIÁO DỤC / HỌC TẬP (4 mẫu) ===
    { type: 'expense', cat: 'Học tập', kw: ['mua sách', 'đóng học phí', 'khóa học online', 'học tiếng anh'] },

    // === 9. TIẾT KIỆM & ĐẦU TƯ (6 mẫu) ===
    { type: 'expense', cat: 'Tiết kiệm', kw: ['gửi tiết kiệm', 'bỏ heo đất', 'bỏ hũ 365'] },
    { type: 'expense', cat: 'Đầu tư', kw: ['mua vàng', 'mua cổ phiếu', 'mua chứng chỉ quỹ'] },

    // === 10. THU NHẬP - LƯƠNG & THƯỞNG (6 mẫu) ===
    { type: 'income', cat: 'Lương', kw: ['nhận lương', 'tiền lương', 'lương tháng', 'tạm ứng lương'] },
    { type: 'income', cat: 'Thưởng', kw: ['nhận thưởng', 'tiền thưởng'] },

    // === 11. THU NHẬP PHỤ & KHÁC (8 mẫu) ===
    { type: 'income', cat: 'Thu nhập phụ', kw: ['thu nhập tay trái', 'bán hàng online', 'làm thêm', 'chạy freelancer', 'nhận tiền hoa hồng', 'nhận cổ tức', 'tiền lãi tiết kiệm', 'được hoàn tiền'] }
  ];

  // Phẳng hóa thành danh sách 100 mẫu câu để tra cứu nhanh & hiển thị gợi ý
  const VOICE_100 = [];
  RULES.forEach((r) => {
    r.kw.forEach((phrase) => {
      VOICE_100.push({ phrase, type: r.type, category: r.cat });
    });
  });

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  }

  function matchVoiceSmart(text, fallbackType) {
    const low = norm(text);
    let best = null;
    for (let i = 0; i < VOICE_100.length; i++) {
      const item = VOICE_100[i];
      const kw = norm(item.phrase);
      if (low.includes(kw)) {
        // Ưu tiên cụm từ dài hơn (khớp chính xác hơn)
        if (!best || kw.length > norm(best.phrase).length) {
          best = item;
        }
      }
    }
    if (best) return { type: best.type, category: best.category, matchedPhrase: best.phrase };
    return { type: fallbackType || 'expense', category: '', matchedPhrase: '' };
  }

  window.QLTC_VOICE_100 = VOICE_100;
  window.matchVoiceSmart100 = matchVoiceSmart;
})();
