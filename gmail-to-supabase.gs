/**
 * ============================================================
 * MINI SCRIPT CẦU NỐI: TỰ QUÉT GMAIL NGÂN HÀNG -> SUPABASE (V3)
 * - Đủ bộ quy tắc nhận diện THU / CHI chuẩn của 10 ngân hàng VN
 * - Ưu tiên kiểm tra DẤU TRỪ (-) & TỪ KHÓA GHI NỢ trước để KHÔNG BAO GIỜ
 *   nhận nhầm giao dịch trừ tiền/chuyển khoản đi thành cộng tiền!
 * - Hỗ trợ nút "Quét Gmail ngay" (khóa bằng TRIGGER_TOKEN)
 * - Có hàm tự đánh thức Supabase mỗi ngày (chống ngủ 7 ngày)
 * ============================================================
 */

var MAX_BANK_EMAILS = 12;
var DONE_LABEL = "TaiChinh_DaQuet";
var SCANNED_PROP_KEY = "QLTC_SCANNED_MSG_IDS_V1";

var BANK_RULES_VN = [
  {
    id: "timo",
    shortName: "Timo",
    senders: ["support@timo.vn", "care@timo.vn", "no-reply@timo.vn"],
    incomeKeywords: ["vừa tăng", "vua tang", "nhận tiền", "cộng tiền", "ghi có", "credit", "tiền vào", "được cộng"],
    expenseKeywords: ["vừa giảm", "vua giam", "giảm", "giam", "thanh toán", "ghi nợ", "debit", "tiền ra", "rút tiền", "bị trừ", "chuyển đi"],
    remarkRegex: /(?:Mô tả|Nội dung|Remark)\s*[:\-]\s*([^\r\n.]+)/i
  },
  {
    id: "vcb",
    shortName: "Vietcombank",
    senders: ["vcbdigibank@info.vietcombank.com.vn", "info@vietcombank.com.vn", "digibank@info.vietcombank.com.vn"],
    incomeKeywords: ["ghi có", "ghi co", "tiền vào", "nhận được", "cộng tiền"],
    expenseKeywords: [
      "biên lai chuyển tiền", "bien lai chuyen tien", "chuyển tiền qua tài khoản",
      "payment receipt", "tài khoản nguồn", "debit account", "remitter",
      "ghi nợ", "ghi no", "tiền ra", "debit", "thanh toán", "trừ tiền", "chuyển khoản đi", "rút tiền"
    ],
    remarkRegex: /(?:Nội dung chuyển tiền|Details of Payment|Nội dung|ND|Ref|Remark|Chi tiết GD)\s*[:\-]?\s*([^\r\n]+)/i
  },
  {
    id: "tcb",
    shortName: "Techcombank",
    senders: ["no-reply@techcombank.com.vn", "hotrodoanhnghiep@techcombank.com.vn"],
    incomeKeywords: ["tiền vào", "ghi có", "cộng tiền", "nhận tiền", "credit"],
    expenseKeywords: ["tiền ra", "ghi nợ", "trừ tiền", "bị trừ", "debit", "thanh toán", "rút tiền"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Description)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "bidv",
    shortName: "BIDV",
    senders: ["bidvsmartbanking@bidv.com.vn", "info@bidv.com.vn"],
    incomeKeywords: ["ghi có", "tăng", "nhận tiền", "credit", "cộng tiền"],
    expenseKeywords: ["ghi nợ", "giảm", "debit", "thanh toán", "chuyển khoản", "rút tiền", "trừ tiền"],
    remarkRegex: /(?:Nội dung|NDGD|Diễn giải|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "mbbank",
    shortName: "MB Bank",
    senders: ["mbebanking@mbbank.com.vn", "no-reply@mbbank.com.vn"],
    incomeKeywords: ["ghi có", "biến động: +", "nhận tiền", "credit", "cộng tiền"],
    expenseKeywords: ["ghi nợ", "biến động: -", "debit", "thanh toán", "trừ tiền", "rút tiền"],
    remarkRegex: /(?:Nội dung|ND|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "vietinbank",
    shortName: "VietinBank",
    senders: ["ebanking@vietinbank.vn", "no-reply@vietinbank.vn"],
    incomeKeywords: ["ghi có", "tăng", "nhận tiền", "credit", "cộng tiền"],
    expenseKeywords: ["ghi nợ", "giảm", "debit", "thanh toán", "trừ tiền", "rút tiền"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "acb",
    shortName: "ACB",
    senders: ["mailalert@acb.com.vn"],
    incomeKeywords: ["ghi có", "ghi co", "nhận tiền", "credit", "cộng tiền"],
    expenseKeywords: ["ghi nợ", "ghi no", "rút tiền", "thanh toán", "debit", "trừ tiền"],
    remarkRegex: /(?:Nội dung giao dịch|Nội dung|Remark|Mô tả)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "vpbank",
    shortName: "VPBank",
    senders: ["no-reply@vpbank.com.vn", "vpbankonline@vpbank.com.vn", "customercare@vpbank.com.vn", "customercare@care.vpb.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "nhận tiền", "credit"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "thanh toán", "debit", "rút tiền"],
    remarkRegex: /(?:Nội dung|ND|Mô tả|Description)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "tpbank",
    shortName: "TPBank",
    senders: ["noreply@tpb.com.vn", "dichvu_khachhang@tpb.com.vn"],
    incomeKeywords: ["ghi có", "tăng", "nhận tiền", "credit", "cộng tiền"],
    expenseKeywords: ["ghi nợ", "giảm", "thanh toán", "debit", "trừ tiền", "rút tiền"],
    remarkRegex: /(?:Nội dung|ND|Mô tả|Description)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "sacombank",
    shortName: "Sacombank",
    senders: ["no-reply@sacombank.com", "ask@sacombank.com"],
    incomeKeywords: ["ghi có", "cộng tiền", "tăng", "credit", "nhận tiền"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "giảm", "thanh toán", "debit", "rút tiền"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "cake",
    shortName: "Cake",
    senders: ["no-reply@cake.vn", "noreply@cake.vn", "chat@cake.vn"],
    incomeKeywords: ["nhận tiền", "cộng tiền", "tiền vào", "ghi có", "credit"],
    expenseKeywords: ["chuyển tiền", "thanh toán", "trừ tiền", "rút tiền", "ghi nợ", "debit"],
    remarkRegex: /(?:Nội dung|Lời nhắn|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "agribank",
    shortName: "Agribank",
    senders: ["no-reply@agribank.com.vn", "agribankemobilebanking@agribank.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "tăng", "nhận tiền", "credit"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "giảm", "chuyển khoản", "thanh toán", "rút tiền", "debit"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|ND)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "shb",
    shortName: "SHB",
    senders: ["no-reply@shb.com.vn", "cskh@shb.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "nhận tiền", "credit", "tiền vào"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "thanh toán", "chuyển tiền", "rút tiền", "debit"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "msb",
    shortName: "MSB",
    senders: ["no-reply@msb.com.vn", "noreply@msb.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "nhận tiền", "credit", "tiền vào"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "thanh toán", "chuyển khoản", "rút tiền", "debit"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "hdbank",
    shortName: "HDBank",
    senders: ["no-reply@hdbank.com.vn", "info@hdbank.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "nhận tiền", "credit", "tiền vào"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "thanh toán", "chuyển tiền", "rút tiền", "debit"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "ocb",
    shortName: "OCB",
    senders: ["no-reply@ocb.com.vn", "noreply@ocb.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "nhận tiền", "credit", "tiền vào"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "thanh toán", "chuyển tiền", "rút tiền", "debit"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  },
  {
    id: "vib",
    shortName: "VIB",
    senders: ["no-reply@vib.com.vn", "dvkh247@vib.com.vn"],
    incomeKeywords: ["ghi có", "cộng tiền", "nhận tiền", "credit", "tiền vào"],
    expenseKeywords: ["ghi nợ", "trừ tiền", "thanh toán", "chuyển tiền", "rút tiền", "debit"],
    remarkRegex: /(?:Nội dung|Diễn giải|Mô tả|Remark)\s*[:\-]\s*([^\r\n]+)/i
  }
];

function findBankRule_(fromAddr, subjectAndBody) {
  var lowFrom = String(fromAddr || "").toLowerCase();
  var lowText = String(subjectAndBody || "").toLowerCase();
  for (var i = 0; i < BANK_RULES_VN.length; i++) {
    var r = BANK_RULES_VN[i];
    for (var s = 0; s < r.senders.length; s++) {
      if (lowFrom.indexOf(r.senders[s]) > -1) return r;
    }
  }
  for (var j = 0; j < BANK_RULES_VN.length; j++) {
    if (lowText.indexOf(BANK_RULES_VN[j].shortName.toLowerCase()) > -1) return BANK_RULES_VN[j];
  }
  return BANK_RULES_VN[0];
}

/**
 * Xác định chính xác THU (income) hay CHI (expense)
 * Thứ tự ưu tiên: Dấu trực tiếp trên số tiền -> Từ khóa CHI (ngân hàng + chung) -> Từ khóa THU
 */
function detectTxType_(signedAmountStr, fullContent, rule) {
  var amt = String(signedAmountStr || "").trim();
  // 1. Dấu trực tiếp ngay trước số tiền (đáng tin nhất)
  if (amt.indexOf("-") === 0 || amt.indexOf("−") === 0) return "expense";
  if (amt.indexOf("+") === 0) return "income";

  var low = String(fullContent || "").toLowerCase();

  // 2. Từ khóa CHI (ưu tiên trước để không bao giờ nhận nhầm chuyển khoản đi thành Thu!)
  var universalExpense = [
    "vừa giảm", "vua giam", "trừ tiền", "tru tien", "bị trừ", "bi tru",
    "ghi nợ", "ghi no", "tiền ra", "tien ra", "thanh toán", "thanh toan",
    "rút tiền", "rut tien", "quẹt thẻ", "quet the", "chuyển đi", "chuyen di",
    "biên lai chuyển tiền", "bien lai chuyen tien", "payment receipt", "tài khoản nguồn", "debit account",
    "chuyển tiền qua tài khoản", "chuyển tiền đến", "chuyen tien den", "biến động: -", "debit", "debited",
    "giảm ", "giam ", "số tiền rút", "phí dịch vụ", "mua hàng"
  ];
  var ruleExp = (rule && rule.expenseKeywords) || [];
  var allExp = ruleExp.concat(universalExpense);
  for (var e = 0; e < allExp.length; e++) {
    var kwE = String(allExp[e] || "").toLowerCase();
    if (kwE && low.indexOf(kwE) > -1) return "expense";
  }

  // 3. Từ khóa THU (chỉ xét khi KHÔNG có bất kỳ dấu hiệu trừ tiền nào)
  var universalIncome = [
    "vừa tăng", "vua tang", "cộng tiền", "cong tien", "được cộng", "duoc cong",
    "ghi có", "ghi co", "tiền vào", "tien vao", "nhận tiền", "nhan tien",
    "nhận được", "nhan duoc", "biến động: +", "credit", "credited", "hoàn tiền"
  ];
  var ruleInc = (rule && rule.incomeKeywords) || [];
  var allInc = ruleInc.concat(universalIncome);
  for (var i = 0; i < allInc.length; i++) {
    var kwI = String(allInc[i] || "").toLowerCase();
    if (kwI && kwI !== "+" && low.indexOf(kwI) > -1) return "income";
  }

  // Mặc định an toàn: xem là Chi tiêu nếu mơ hồ
  return "expense";
}

function getConfig_() {
  var props = PropertiesService.getScriptProperties();
  var url = String(props.getProperty("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  var anonKey = String(props.getProperty("SUPABASE_ANON_KEY") || "").trim();
  var email = String(props.getProperty("SUPABASE_EMAIL") || "").trim();
  var password = String(props.getProperty("SUPABASE_PASSWORD") || "");
  var ingestToken = String(props.getProperty("INGEST_TOKEN") || props.getProperty("NOTIFY_TOKEN") || "").trim();
  var rawBanks = String(props.getProperty("BANK_EMAILS") || "").trim();
  var triggerToken = String(props.getProperty("TRIGGER_TOKEN") || "").trim();
  var ownerLabel = String(props.getProperty("OWNER_LABEL") || "").trim();
  var householdId = String(props.getProperty("HOUSEHOLD_ID") || "").trim().toLowerCase();

  if (!url || !anonKey) {
    throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_ANON_KEY trong Script Properties.");
  }
  if (!ingestToken && (!email || !password)) {
    throw new Error("Thiếu xác thực: điền INGEST_TOKEN (khuyên dùng cho tài khoản đăng nhập Google) HOẶC cặp SUPABASE_EMAIL + SUPABASE_PASSWORD.");
  }

  // Luôn tự gộp sẵn toàn bộ địa chỉ email của 17 ngân hàng VN + các email tùy chỉnh (nếu có) trong BANK_EMAILS
  var bankSet = {};
  var bankEmails = [];
  for (var bi = 0; bi < BANK_RULES_VN.length; bi++) {
    var bSenders = BANK_RULES_VN[bi].senders || [];
    for (var si = 0; si < bSenders.length; si++) {
      var addr = String(bSenders[si] || "").trim().toLowerCase();
      if (addr && !bankSet[addr]) { bankSet[addr] = true; bankEmails.push(addr); }
    }
  }
  if (rawBanks && rawBanks.toUpperCase() !== "ALL") {
    rawBanks.split(/[,;\n]+/).forEach(function (e) {
      var addr = String(e || "").trim().toLowerCase();
      if (addr.indexOf("@") > -1 && !bankSet[addr]) { bankSet[addr] = true; bankEmails.push(addr); }
    });
  }
  return { url: url, anonKey: anonKey, email: email, password: password, ingestToken: ingestToken, bankEmails: bankEmails, triggerToken: triggerToken, ownerLabel: ownerLabel, householdId: householdId };
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function signInSupabase_(cfg) {
  var res = UrlFetchApp.fetch(cfg.url + "/auth/v1/token?grant_type=password", {
    method: "post",
    contentType: "application/json",
    headers: { apikey: cfg.anonKey },
    payload: JSON.stringify({ email: cfg.email, password: cfg.password }),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var data = JSON.parse(res.getContentText() || "{}");
  if (code < 200 || code >= 300 || !data.access_token || !data.user || !data.user.id) {
    throw new Error("Đăng nhập Supabase thất bại (" + code + "): " + (data.error_description || data.msg || res.getContentText()));
  }
  return { accessToken: data.access_token, userId: data.user.id };
}

function getOrCreateLabel_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

function normViGas_(s) {
  return (" " + String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim() + " ");
}

function hasAnyPhraseGas_(padded, phrases) {
  for (var i = 0; i < phrases.length; i++) {
    if (padded.indexOf(" " + phrases[i] + " ") !== -1) return true;
  }
  return false;
}

function inferCategory_(type, noteLower) {
  var p = normViGas_(noteLower);
  var trimmed = p.trim();
  // Chuyển khoản trống / mặc định -> KHÔNG đoán bừa
  if (!trimmed || trimmed === "chuyen khoan ngan hang" || trimmed === "chuyen tien") {
    return type === "income" ? "cpl" : "❓ Chưa phân loại (cpl)";
  }

  // ===== THU NHẬP (ký hiệu viết tắt + từ khóa thông minh) =====
  if (type === "income") {
    if (hasAnyPhraseGas_(p, ["l", "luong", "salary", "payroll", "tra luong", "tam ung luong", "tam ung", "thanh toan luong", "ung luong", "luong thang", "luong cung", "thu nhap chinh"])) return "Lương (l)";
    if (hasAnyPhraseGas_(p, ["th", "thuong", "bonus", "thuong tet", "hoa hong", "commission", "kpi", "thuong doanh so", "thuong du an", "thuong le"])) return "Thưởng (th)";
    if (hasAnyPhraseGas_(p, ["bh", "ban hang", "don hang", "chot don", "thanh toan don", "khach chuyen", "khach ck", "khach tra", "thu tien hang", "tien hang", "shopee seller", "cod", "tiktok shop", "ban do", "tra tien hang", "coc don", "dat coc"])) return "Bán hàng (bh)";
    if (hasAnyPhraseGas_(p, ["k", "khac", "hoan tien", "refund", "cashback", "co tuc", "lai tiet kiem", "lai ngan hang", "tra lai", "cho thue", "ban cu", "thanh ly", "li xi", "mung tuoi", "duoc cho", "duoc tang", "nhan tien"])) return "Khác (k)";
    return "cpl";
  }

  // ===== CHI TIÊU (ưu tiên ký hiệu viết tắt & cụm từ đặc thù trước) =====
  // 1. Xăng xe công việc (xxcv) — đặt trước xx để tránh nhầm
  if (hasAnyPhraseGas_(p, ["xxcv", "xang xe cong viec", "xang cong viec", "di giao hang", "ship hang", "di ship", "grab cong viec", "xang di lam", "di gap khach", "di thi truong", "cuoc giao hang", "phu cap xang"])) return "Xăng xe công việc (xxcv)";

  // 2. Công tác phí (ctp)
  if (hasAnyPhraseGas_(p, ["ctp", "cong tac phi", "cong tac", "tiep khach", "khach san cong tac", "ve may bay cong tac", "nha nghi cong tac", "di tinh", "chi phi du an", "tam ung cong tac"])) return "Công tác phí (ctp)";

  // 3. Đầu tư (dtu) — đặt trước dt để tránh nhầm
  if (hasAnyPhraseGas_(p, ["dtu", "dau tu", "chung khoan", "co phieu", "etf", "chung chi quy", "quy mo", "trai phieu", "mua vang", "vang sjc", "vang nhan", "vang 9999", "pnj", "doji", "bao tin minh chau", "ssi", "vndirect", "tcbs", "vps", "mirae", "dnse", "crypto", "usdt", "btc", "bitcoin", "eth", "binance", "okx", "nap tai khoan ck", "gop von", "mua dat"])) return "Đầu tư (dtu)";

  // 4. Biếu bố mẹ (bm)
  if (hasAnyPhraseGas_(p, ["bm", "bieu bo me", "gui bo me", "gui me", "gui bo", "bieu me", "bieu bo", "bieu ba", "bieu ong", "bao hieu", "cho me", "cho bo", "phu cap bo me", "tien nha bo me", "mua thuoc cho bo", "mua thuoc cho me", "bieu ngoai", "bieu noi", "gui ve que"])) return "Biếu bố mẹ (bm)";

  // 5. Trà đá & nước vặt (td)
  if (hasAnyPhraseGas_(p, ["td", "tra da", "tra chanh", "tra tac", "nuoc mia", "nuoc ngot", "coca", "pepsi", "sting", "nuoc suoi", "aquafina", "lavie", "nuoc loc", "nuoc giai khat"])) return "Trà đá (td)";

  // 6. Thuê nhà, điện nước, internet, phí sinh hoạt (tn)
  if (hasAnyPhraseGas_(p, ["tn", "thue nha", "tien nha", "tien phong", "phong tro", "nha tro", "dat coc phong", "coc nha", "tien dien", "evn", "dien luc", "hoa don dien", "tien nuoc", "cap nuoc", "sawaco", "hawaco", "hoa don nuoc", "internet", "wifi", "mang fpt", "fpt telecom", "vnpt", "viettel home", "cap quang", "chung cu", "phi quan ly", "phi dich vu", "phi gui xe thang", "tien rac", "ve sinh", "binh gas", "doi gas", "ga nau"])) return "Thuê nhà (tn)";

  // 7. Điện thoại, cước 4G/5G (dt)
  if (hasAnyPhraseGas_(p, ["dt", "dien thoai", "nap the", "nap tien dt", "nap dt", "the cao", "4g", "5g", "data", "goi cuoc", "cuoc di dong", "cuoc dt", "viettel", "vinaphone", "mobifone", "vietnamobile", "wintel", "mua sim", "gia han sim", "tra sau"])) return "Điện thoại (dt)";

  // 8. Khám bệnh, thuốc, sức khỏe (kb)
  if (hasAnyPhraseGas_(p, ["kb", "kham benh", "kham", "benh vien", "phong kham", "bac si", "nha khoa", "lay cao rang", "nho rang", "tram rang", "nieng rang", "nha thuoc", "long chau", "pharmacity", "an khang", "mua thuoc", "thuoc", "khang sinh", "paracetamol", "xet nghiem", "sieu am", "chup xquang", "tiem phong", "vacxin", "vaccine", "bhyt", "bao hiem y te", "vitamin", "thuc pham chuc nang", "kham mat", "cat kinh", "kinh can"])) return "Khám bệnh, thuốc (kb)";

  // 9. Xăng xe cá nhân, đi lại (xx)
  if (hasAnyPhraseGas_(p, ["xx", "do xang", "xang", "dau diezen", "petrolimex", "pvoil", "comeco", "gui xe", "ve xe", "tien gui xe", "grab", "grabbike", "grabcar", "xanh sm", "be bike", "be car", "taxi", "mai linh", "vinasun", "vetc", "epass", "cau duong", "tram thu phi", "xe buyt", "bus", "metro", "ve tau", "tau hoa", "xe khach", "futabus", "phuong trang", "ve may bay", "vietjet", "vietnam airlines", "bamboo", "di chuyen"])) return "Xăng xe cá nhân (xx)";

  // 10. Quà tặng, hiếu hỉ, dịp lễ (qt)
  if (hasAnyPhraseGas_(p, ["qt", "qua tang", "tang qua", "sinh nhat", "qua sinh nhat", "dam cuoi", "tien mung", "mung cuoi", "di dam", "dam ma", "phung dieu", "dam gio", "li xi", "mung tuoi", "hoa tuoi", "dat hoa", "bo hoa", "thoi noi", "day thang", "tan gia", "gio qua", "qua tet", "qua trung thu", "8 3", "20 10", "20 11", "ngay 8 3", "ngay 20 10", "ngay 20 11", "valentine", "noel"])) return "Quà tặng (qt)";

  // 11. Sửa chữa, bảo dưỡng (sc)
  if (hasAnyPhraseGas_(p, ["sc", "sua chua", "sua xe", "thay dau", "thay nhot", "bao duong", "va xe", "bom xe", "rua xe", "thay lop", "thay binh", "thay ac quy", "thay nhong xich", "sua dien thoai", "ep kinh", "thay pin", "sua laptop", "sua may tinh", "sua dieu hoa", "ve sinh dieu hoa", "bom ga dieu hoa", "sua may giat", "sua tu lanh", "sua ong nuoc", "sua dien", "tho sua"])) return "Sửa chữa (sc)";

  // 12. Giải trí, thể thao, đăng ký dịch vụ (gt)
  if (hasAnyPhraseGas_(p, ["gt", "giai tri", "xem phim", "ve phim", "cgv", "lotte cinema", "galaxy cinema", "beta cinema", "bhd", "netflix", "spotify", "youtube premium", "apple music", "icloud", "google one", "chatgpt", "canva", "capcut", "karaoke", "bida", "bi a", "bowling", "game", "nap game", "steam", "ps5", "du lich", "resort", "homestay", "khach san", "airbnb", "booking", "agoda", "traveloka", "ve vui choi", "cong vien", "gym", "pt gym", "yoga", "pilates", "boi loi", "cau long", "thue san", "bong da", "pickleball", "chay bo", "massage", "spa", "cat toc", "goi dau duong sinh", "lam nail", "barbershop"])) return "Giải trí (gt)";

  // 13. Tiết kiệm, tích lũy (tk)
  if (hasAnyPhraseGas_(p, ["tk", "tiet kiem", "gui tiet kiem", "hu 365", "tich luy", "heo dat", "so tiet kiem", "quy du phong", "gui gop", "chuyen sang tiet kiem", "nap tiet kiem", "tich gop"])) return "Tiết kiệm (tk)";

  // 14. Mua sắm, thời trang, gia dụng, mỹ phẩm (ms)
  if (hasAnyPhraseGas_(p, ["ms", "shopee", "lazada", "tiki", "tiktok shop", "sendo", "mua sam", "shopping", "quan ao", "ao thun", "ao so mi", "ao khoac", "quan jean", "quan au", "quan dui", "vay", "dam", "do ngu", "do lot", "tat", "vo", "giay", "dep", "sandal", "sneaker", "tui xach", "vi da", "balo", "that lung", "mu", "non", "dong ho", "my pham", "son", "kem chong nang", "sua rua mat", "toner", "serum", "tay trang", "dau goi", "dau xa", "sua tam", "kem danh rang", "ban chai", "nuoc giat", "nuoc xa", "nuoc rua chen", "giay ve sinh", "khan giay", "gia dung", "do gia dung", "noi com", "chao", "bat dia", "vat dung", "chan ga goi", "nem", "den ngu", "dien may", "dien may xanh", "the gioi di dong", "cellphones", "fpt shop", "phong vu", "gearvn", "uniqlo", "zara", "h m", "hm", "canifa", "yody", "routine", "hasaki", "guardian", "watsons", "sach", "nha sach", "fahasa", "van phong pham"])) return "Mua sắm (ms)";

  // 15. Ăn uống (au) — đầy đủ món ăn, đồ uống, siêu thị, app giao đồ ăn
  if (hasAnyPhraseGas_(p, ["au", "an uong", "an sang", "an trua", "an toi", "an vat", "an dem", "an xe", "bun", "bun bo", "bun cha", "bun rieu", "bun dau", "pho", "com", "com tam", "com binh dan", "com van phong", "com rang", "com ga", "com suon", "banh mi", "banh bao", "banh cuon", "banh xeo", "banh canh", "banh gio", "banh duc", "banh trang", "mi tom", "mi goi", "mi cay", "mi quang", "mi xao", "mi van than", "xoi", "xoi xeo", "xoi ga", "xoi man", "chao", "chao long", "chao ga", "hu tieu", "mien", "mien ga", "nem", "nem nuong", "goi cuon", "lau", "nuong", "bbq", "buffet", "nhau", "quan an", "nha hang", "hai san", "oc", "kfc", "lotteria", "jollibee", "mcdonalds", "pizza", "burger", "sushi", "tokbokki", "ga ran", "ga nuong", "vit quay", "heo quay", "che", "kem", "sua chua", "sinh to", "nuoc ep", "matcha", "ca phe", "cafe", "coffee", "bac xiu", "espresso", "highlands", "phuc long", "starbucks", "katinat", "the coffee house", "trung nguyen", "cong ca phe", "phe la", "tra sua", "ding tea", "gong cha", "tocotoco", "koi the", "mixue", "grabfood", "shopeefood", "befood", "baemin", "winmart", "bhx", "bach hoa xanh", "coopmart", "big c", "tops market", "lotte mart", "aeon", "circle k", "gs25", "familymart", "7 eleven", "ministop", "di cho", "mua rau", "mua thit", "mua ca", "mua trung", "mua sua", "trai cay", "hoa qua", "tap hoa", "sieu thi"])) return "Ăn uống (au)";

  // 16. Tiền chi khác (ck)
  if (trimmed === "ck" || hasAnyPhraseGas_(p, ["chi khac", "tien chi khac", "phi ngan hang", "phi thuong nien", "phat nguoi", "hoc phi", "tieng anh", "khoa hoc", "gui tien", "ung ho", "tu thien", "quy lop", "quy cong ty"])) return "Tiền chi khác (ck)";

  return "❓ Chưa phân loại (cpl)";
}

function quetGmailDayLenSupabase() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return { ok: true, count: 0, message: "Đang có phiên quét khác chạy." };
  }

  try {
    var cfg = getConfig_();
    var props = PropertiesService.getScriptProperties();
    var scannedRaw = props.getProperty(SCANNED_PROP_KEY) || "[]";
    var scannedArr = [];
    try { scannedArr = JSON.parse(scannedRaw); if (!Array.isArray(scannedArr)) scannedArr = []; } catch (e) { scannedArr = []; }
    var scannedSet = {};
    for (var s = 0; s < scannedArr.length; s++) scannedSet[scannedArr[s]] = true;

    var searchQuery = "from:(" + cfg.bankEmails.join(" OR ") + ") is:unread -label:" + DONE_LABEL;
    var threads = GmailApp.search(searchQuery, 0, 25);
    if (!threads.length) {
      Logger.log("Không có email ngân hàng mới.");
      return { ok: true, count: 0, message: "Không có email ngân hàng mới." };
    }

    var tz = Session.getScriptTimeZone() || "Asia/Ho_Chi_Minh";
    var doneLabel = getOrCreateLabel_(DONE_LABEL);
    var bankLabelCache = {};
    var rowsToPush = [];
    var messagesToMark = [];
    var newIds = [];

    for (var i = 0; i < threads.length; i++) {
      var thread = threads[i];
      var msgs = thread.getMessages();

      for (var j = 0; j < msgs.length; j++) {
        var msg = msgs[j];
        var msgId = msg.getId();
        if (!msg.isUnread() || scannedSet[msgId]) continue;

        var fromAddr = msg.getFrom() || "";
        var subject = msg.getSubject() || "";
        var body = msg.getPlainBody() || "";
        var fullContent = subject + "\n" + body;

        if (fullContent.indexOf("VND") === -1 && fullContent.indexOf("VNĐ") === -1 && fullContent.indexOf("đ") === -1) {
          msg.markRead();
          continue;
        }

        var amountMatch =
          fullContent.match(/(?:vừa tăng|vừa giảm|tăng|giảm|So tien|Số tiền|Amount|SD TK|Biến động|GD|Giao dịch)\s*[:\-]?\s*([\+\-−]?[\d,.]+)\s*(?:VND|VNĐ|đ)/i) ||
          fullContent.match(/([\+\-−]?[\d,.]+)\s?(?:VND|VNĐ|đ)/i);

        if (!amountMatch) {
          msg.markRead();
          continue;
        }

        var signedAmtStr = amountMatch[1];
        var rawNum = signedAmtStr.replace(/[,.]/g, "").replace(/[\+\-−]/g, "");
        var amount = parseInt(rawNum, 10);
        if (!amount || amount <= 0) {
          msg.markRead();
          continue;
        }

        var rule = findBankRule_(fromAddr, fullContent);
        var txType = detectTxType_(signedAmtStr, fullContent, rule);
        var descMatch =
          fullContent.match(rule.remarkRegex) ||
          fullContent.match(/(?:Mô tả|Nội dung|Transaction remark|Remark|NDGD)\s*[:\-]\s*([^\r\n.]+)/i);
        var rawNote = descMatch && descMatch[1] ? descMatch[1].trim() : "Chuyển khoản ngân hàng";
        if (cfg.ownerLabel && rawNote.indexOf("[" + cfg.ownerLabel + "]") !== 0) {
          rawNote = "[" + cfg.ownerLabel + "] " + rawNote;
        }
        var msgDate = msg.getDate();

        rowsToPush.push({
          id: "gmail_" + msgId,
          type: txType,
          timestamp: Utilities.formatDate(msgDate, tz, "dd/MM/yyyy HH:mm:ss"),
          date: Utilities.formatDate(msgDate, tz, "yyyy-MM-dd"),
          account: rule.shortName,
          category: inferCategory_(txType, rawNote.toLowerCase()),
          amount: amount,
          note: rawNote,
          score: ""
        });

        messagesToMark.push({ thread: thread, msg: msg, bankName: rule.shortName, msgId: msgId });
        newIds.push(msgId);
      }
    }

    if (!rowsToPush.length) {
      Logger.log("Đã quét nhưng không có giao dịch hợp lệ.");
      return { ok: true, count: 0, message: "Không có giao dịch hợp lệ mới." };
    }

    if (cfg.ingestToken) {
      // Cách 1 (Khuyên dùng cho tài khoản Google Login): gửi thẳng bằng mã INGEST_TOKEN qua RPC ingest_raw_sms (KHÔNG cần mật khẩu)
      for (var ri = 0; ri < rowsToPush.length; ri++) {
        var r = rowsToPush[ri];
        var sign = r.type === "income" ? "+" : "-";
        var rawText = r.account + " " + sign + r.amount + " VND " + r.note;
        var resTok = UrlFetchApp.fetch(cfg.url + "/rest/v1/rpc/ingest_raw_sms", {
          method: "post",
          contentType: "application/json",
          headers: {
            apikey: cfg.anonKey,
            Authorization: "Bearer " + cfg.anonKey
          },
          payload: JSON.stringify({ p_token: cfg.ingestToken, p_raw_text: rawText }),
          muteHttpExceptions: true
        });
        var tokCode = resTok.getResponseCode();
        var tokBody = {};
        try { tokBody = JSON.parse(resTok.getContentText() || "{}"); } catch (_) {}
        if (tokCode < 200 || tokCode >= 300 || tokBody.ok === false) {
          throw new Error("Đẩy bằng INGEST_TOKEN thất bại (" + tokCode + "): " + (tokBody.error || resTok.getContentText()));
        }
      }
    } else {
      // Cách 2 (Tài khoản đăng ký bằng Email + Mật khẩu Supabase)
      var auth = signInSupabase_(cfg);
      var payload = rowsToPush.map(function (r) { r.user_id = auth.userId; if (cfg.householdId) r.household_id = cfg.householdId; return r; });

      var res = UrlFetchApp.fetch(cfg.url + "/rest/v1/transactions?on_conflict=user_id,id", {
        method: "post",
        contentType: "application/json",
        headers: {
          apikey: cfg.anonKey,
          Authorization: "Bearer " + auth.accessToken,
          Prefer: "resolution=merge-duplicates,return=minimal"
        },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });

      var code = res.getResponseCode();
      if (code < 200 || code >= 300) {
        throw new Error("Đẩy Supabase thất bại (" + code + "): " + res.getContentText());
      }
    }

    for (var m = 0; m < messagesToMark.length; m++) {
      var item = messagesToMark[m];
      item.thread.addLabel(doneLabel);
      if (!bankLabelCache[item.bankName]) {
        bankLabelCache[item.bankName] = getOrCreateLabel_("NganHang/" + item.bankName);
      }
      item.thread.addLabel(bankLabelCache[item.bankName]);
      item.msg.markRead();
    }

    var mergedIds = scannedArr.concat(newIds).slice(-500);
    props.setProperty(SCANNED_PROP_KEY, JSON.stringify(mergedIds));
    var okMsg = "Đã đẩy " + rowsToPush.length + " giao dịch mới lên Supabase.";
    Logger.log(okMsg);
    return { ok: true, count: rowsToPush.length, message: okMsg };
  } finally {
    lock.releaseLock();
  }
}

function pingSupabaseKeepAlive() {
  var props = PropertiesService.getScriptProperties();
  var url = String(props.getProperty("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  var anonKey = String(props.getProperty("SUPABASE_ANON_KEY") || "").trim();
  if (!url || !anonKey) throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_ANON_KEY.");

  var res = UrlFetchApp.fetch(url + "/rest/v1/user_profiles?select=user_id&limit=1", {
    method: "get",
    headers: { apikey: anonKey },
    muteHttpExceptions: true
  });
  var msg = "Keep-Alive Supabase HTTP " + res.getResponseCode() + " lúc " + new Date().toISOString();
  Logger.log(msg);
  return { ok: res.getResponseCode() < 500, status: res.getResponseCode(), message: msg };
}

function doPost(e) {
  try {
    var cfg = getConfig_();
    if (!cfg.triggerToken) {
      return jsonOut_({ ok: false, error: "Chưa cấu hình TRIGGER_TOKEN trong Script Properties." });
    }
    var body = {};
    try { body = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (_) {}
    var token = String(body.token || (e && e.parameter && e.parameter.token) || "").trim();
    if (token !== cfg.triggerToken) {
      return jsonOut_({ ok: false, error: "Sai TRIGGER_TOKEN. Không có quyền quét." });
    }
    return jsonOut_(quetGmailDayLenSupabase());
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || String(err) });
  }
}

function doGet() {
  return jsonOut_({ ok: true, message: "Gmail-to-Supabase Bridge V58 (17 ngân hàng VN - tự quét) đang hoạt động." });
}

function setupTrigger15Phut() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "quetGmailDayLenSupabase") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("quetGmailDayLenSupabase").timeBased().everyMinutes(15).create();
  Logger.log("Đã bật lịch tự quét Gmail mỗi 15 phút!");
}

function setupTriggerKeepAliveHangNgay() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "pingSupabaseKeepAlive") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("pingSupabaseKeepAlive").timeBased().everyDays(1).atHour(7).create();
  Logger.log("Đã bật lịch đánh thức Supabase mỗi ngày lúc 07:00!");
}

/**
 * Dọn dẹp an toàn các email ngân hàng ĐÃ QUÉT XONG (có nhãn TaiChinh_DaQuet)
 * và đã cũ hơn 30 ngày -> đưa vào Thùng rác Gmail.
 * Thùng rác Gmail vẫn giữ thêm 30 ngày nữa trước khi xóa hẳn để bạn đối soát nếu cần.
 */
function donDepEmailDaQuetCuoiThang() {
  var query = "label:" + DONE_LABEL + " older_than:30d -in:trash";
  var totalTrashed = 0;
  var batchLimit = 100;
  var maxLoops = 20; // tối đa 2.000 luồng/lần chạy để tránh timeout

  for (var loop = 0; loop < maxLoops; loop++) {
    var threads = GmailApp.search(query, 0, batchLimit);
    if (!threads || threads.length === 0) break;

    var toTrash = [];
    for (var i = 0; i < threads.length; i++) {
      // Chỉ đưa vào thùng rác khi toàn bộ luồng đã đọc (đảm bảo không sót tin mới)
      if (!threads[i].isUnread()) {
        toTrash.push(threads[i]);
      }
    }

    if (toTrash.length === 0) break;
    GmailApp.moveThreadsToTrash(toTrash);
    totalTrashed += toTrash.length;
    if (threads.length < batchLimit) break;
  }

  var msg = "Đã chuyển " + totalTrashed + " luồng email ngân hàng đã quét (>30 ngày) vào Thùng rác Gmail.";
  Logger.log(msg);
  return { ok: true, trashed: totalTrashed, message: msg };
}

/**
 * Tự động chạy dọn dẹp vào lúc 08:00 ngày mùng 1 hàng tháng.
 * Chạy hàm này ĐÚNG 1 LẦN trong Apps Script để bật lịch.
 */
function setupTriggerDonDepHangThang() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "donDepEmailDaQuetCuoiThang") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("donDepEmailDaQuetCuoiThang")
    .timeBased()
    .onMonthDay(1)
    .atHour(8)
    .create();
  Logger.log("Đã bật lịch tự dọn email ngân hàng đã quét lúc 08:00 ngày 1 hàng tháng!");
}
