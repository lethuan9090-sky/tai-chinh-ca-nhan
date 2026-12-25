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

var MAX_BANK_EMAILS = 3;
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
    senders: ["vcbdigibank@info.vietcombank.com.vn", "info@vietcombank.com.vn"],
    incomeKeywords: ["ghi có", "ghi co", "tiền vào", "credit", "nhận được", "cộng tiền"],
    expenseKeywords: ["ghi nợ", "ghi no", "tiền ra", "debit", "thanh toán", "trừ tiền", "chuyển khoản đi", "rút tiền"],
    remarkRegex: /(?:Nội dung|ND|Ref|Remark|Chi tiết GD)\s*[:\-]?\s*([^\r\n]+)/i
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
    senders: ["no-reply@vpbank.com.vn", "vpbankonline@vpbank.com.vn"],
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
    "chuyển tiền đến", "chuyen tien den", "biến động: -", "debit", "debited",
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
  var rawBanks = String(props.getProperty("BANK_EMAILS") || "support@timo.vn");
  var triggerToken = String(props.getProperty("TRIGGER_TOKEN") || "").trim();
  var ownerLabel = String(props.getProperty("OWNER_LABEL") || "").trim();
  var householdId = String(props.getProperty("HOUSEHOLD_ID") || "").trim().toLowerCase();

  if (!url || !anonKey || !email || !password) {
    throw new Error("Thiếu cấu hình trong Script Properties (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_EMAIL, SUPABASE_PASSWORD).");
  }

  var bankEmails = rawBanks
    .split(/[,;\n]+/)
    .map(function (e) { return e.trim(); })
    .filter(function (e) { return e.indexOf("@") > -1; })
    .slice(0, MAX_BANK_EMAILS);

  if (bankEmails.length === 0) bankEmails = ["support@timo.vn"];
  return { url: url, anonKey: anonKey, email: email, password: password, bankEmails: bankEmails, triggerToken: triggerToken, ownerLabel: ownerLabel, householdId: householdId };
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
  // Chuyển khoản trống / mặc định -> KHÔNG bao giờ đoán bừa vào Ăn uống
  if (!p.trim() || p.trim() === "chuyen khoan ngan hang" || p.trim() === "chuyen tien" || p.trim() === "ck") {
    return type === "income" ? "cpl" : "❓ Chưa phân loại (cpl)";
  }

  if (type === "income") {
    if (hasAnyPhraseGas_(p, ["luong", "salary", "payroll", "tra luong", "tam ung luong"])) return "Lương (l)";
    if (hasAnyPhraseGas_(p, ["thuong", "bonus", "thuong tet", "hoa hong", "kpi"])) return "Thưởng (th)";
    if (hasAnyPhraseGas_(p, ["ban hang", "don hang", "chot don", "thanh toan don", "khach chuyen", "shopee seller", "cod", "tiktok shop"])) return "Bán hàng (bh)";
    return "cpl";
  }

  // Khớp nguyên từ/cụm từ tiếng Việt (tuyệt đối không dùng "an" rời để tránh khớp "ngan hang", "khoan", "thanh toan")
  if (hasAnyPhraseGas_(p, ["bieu bo me", "gui bo me", "gui me", "gui bo", "bao hieu", "cho me", "cho bo", "phu cap bo me"])) return "Biếu bố mẹ (bm)";
  if (hasAnyPhraseGas_(p, ["cong tac phi", "cong tac", "tiep khach", "khach san cong tac"])) return "Công tác phí (ctp)";
  if (hasAnyPhraseGas_(p, ["an uong", "an sang", "an trua", "an toi", "an vat", "an dem", "bun", "pho", "com tam", "com binh dan", "com van phong", "banh mi", "hu tieu", "mien", "chao", "lau", "nuong", "bbq", "buffet", "nhau", "quan an", "nha hang", "kfc", "lotteria", "jollibee", "mcdonalds", "pizza", "burger", "sushi", "ga ran", "grabfood", "shopeefood", "befood", "baemin", "highlands", "phuc long", "starbucks", "katinat", "the coffee house", "trung nguyen", "ca phe", "cafe", "coffee", "tra sua", "tra chanh", "tra da", "nuoc mia", "sinh to", "winmart", "bhx", "bach hoa xanh", "coopmart", "big c", "go", "lotte mart", "aeon", "circle k", "gs25", "familymart", "7 eleven", "di cho", "sieu thi"])) return "Ăn uống (au)";
  if (hasAnyPhraseGas_(p, ["xang xe cong viec", "di giao hang", "grab cong viec"])) return "Xăng xe công việc (xxcv)";
  if (hasAnyPhraseGas_(p, ["do xang", "xang", "petrolimex", "pvoil", "gui xe", "ve xe", "grab", "grabbike", "grabcar", "be", "xanh sm", "taxi", "mai linh", "vinasun", "vetc", "epass", "cau duong", "ve tau", "ve may bay", "vietjet", "vietnam airlines", "bamboo"])) return "Xăng xe cá nhân (xx)";
  if (hasAnyPhraseGas_(p, ["thue nha", "tien nha", "tien phong", "phong tro", "tien dien", "evn", "dien luc", "tien nuoc", "cap nuoc", "internet", "wifi", "fpt telecom", "vnpt", "chung cu", "phi quan ly", "tien rac", "ga", "binh gas"])) return "Thuê nhà (tn)";
  if (hasAnyPhraseGas_(p, ["dien thoai", "nap the", "nap tien dt", "4g", "5g", "data", "cuoc di dong", "viettel", "vinaphone", "mobifone", "sim"])) return "Điện thoại (dt)";
  if (hasAnyPhraseGas_(p, ["kham benh", "benh vien", "phong kham", "bac si", "nha khoa", "nha thuoc", "long chau", "pharmacity", "an khang", "mua thuoc", "thuoc", "xet nghiem", "tiem phong", "bhyt", "vitamin"])) return "Khám bệnh, thuốc (kb)";
  if (hasAnyPhraseGas_(p, ["shopee", "lazada", "tiki", "tiktok shop", "sendo", "mua sam", "quan ao", "ao thun", "ao so mi", "quan jean", "vay", "dam", "giay", "dep", "tui xach", "balo", "dong ho", "my pham", "son", "kem chong nang", "dau goi", "sua tam", "nuoc giat", "gia dung", "do gia dung", "vat dung", "dien may", "the gioi di dong", "cellphones", "fpt shop", "uniqlo", "zara", "h&m"])) return "Mua sắm (ms)";
  if (hasAnyPhraseGas_(p, ["sua chua", "sua xe", "thay dau", "thay nhot", "bao duong", "va xe", "rua xe", "sua dien thoai", "sua laptop", "sua dieu hoa", "sua may giat"])) return "Sửa chữa (sc)";
  if (hasAnyPhraseGas_(p, ["qua tang", "tang qua", "sinh nhat", "dam cuoi", "tien mung", "mung cuoi", "li xi", "hoa tuoi", "thoi noi", "gio qua"])) return "Quà tặng (qt)";
  if (hasAnyPhraseGas_(p, ["giai tri", "xem phim", "cgv", "lotte cinema", "galaxy cinema", "netflix", "spotify", "youtube premium", "icloud", "karaoke", "game", "du lich", "resort", "homestay", "ve vui choi", "gym", "yoga", "cau long", "bong da", "pickleball"])) return "Giải trí (gt)";
  if (hasAnyPhraseGas_(p, ["tiet kiem", "gui tiet kiem", "hu 365", "tich luy", "heo dat", "so tiet kiem"])) return "Tiết kiệm (tk)";
  if (hasAnyPhraseGas_(p, ["dau tu", "chung khoan", "co phieu", "etf", "chung chi quy", "trai phieu", "mua vang", "vang sjc", "paj", "pnj", "doji", "ssi", "vndirect", "tcbs", "vps", "crypto", "usdt"])) return "Đầu tư (dtu)";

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
  return jsonOut_({ ok: true, message: "Gmail-to-Supabase Bridge V3 (10 ngân hàng VN) đang hoạt động." });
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
