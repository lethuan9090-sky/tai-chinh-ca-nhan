(function () {
  const selectedInc = new Set();
  const selectedExp = new Set();
  let chosenIncCat = '';
  let chosenExpCat = '';

  function normVi(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  const RULE_STOPWORDS = new Set(['va', 'cua', 'cho', 'tu', 'den', 'to', 'for', 'the', 'in', 'on', 'at', 'of', 'gd', 'ck', 'chuyen', 'khoan', 'tien', 'napas', 'ibft', 'qr', 'vietqr', 'thanh', 'toan', 'noi', 'dung', 'gui', 'nhan']);
  function normMatch(s) {
    return normVi(s)
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function matchesRule(noteRaw, kwRaw) {
    const nNorm = normMatch(noteRaw);
    if (!nNorm) return false;
    const nTokens = new Set(nNorm.split(' ').filter(Boolean));
    const parts = String(kwRaw || '').split(/[,|]+/).map((p) => normMatch(p)).filter((p) => p.length >= 2);
    for (const part of parts) {
      // 1. Substring phrase match (accent/punctuation/spacing insensitive)
      if (nNorm.includes(part)) return true;
      // 2. Flexible word-bag match so minor bank text changes still hit
      const kWords = part.split(' ').filter((w) => w.length >= 2 && !RULE_STOPWORDS.has(w));
      if (kWords.length >= 2) {
        let hitCount = 0;
        for (const w of kWords) {
          if (nTokens.has(w) || nNorm.includes(w)) hitCount++;
        }
        const need = kWords.length >= 4 ? Math.max(3, Math.ceil(kWords.length * 0.6)) : kWords.length;
        if (hitCount >= need) return true;
      }
    }
    return false;
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const BUILTIN_CAT_KEYWORDS = {
    income: [
      { code: 'tnp', catHints: ['thu nhap phu', 'thu nhap them', 'tay trai', 'ban hang them', 'ban hang phu'], kws: ['thu nhap phu', 'thu nhap them', 'tay trai', 'lam them', 'ban hang phu', 'ban hang them', 'tnp', 'bh phu'] },
      { code: 'ctn', catHints: ['cho thue nha', 'cho thue'], kws: ['cho thue nha', 'tien cho thue', 'khach thue nha'] },
      { code: 'l', catHints: ['luong'], kws: ['luong', 'salary', 'payroll', 'tra luong', 'thanh toan luong', 'tam ung luong', 'phu cap'] },
      { code: 'th', catHints: ['thuong'], kws: ['thuong', 'bonus', 'kpi', 'thang 13', 'thuong tet', 'li xi', 'lixi', 'hoa hong', 'commission'] },
      { code: 'kd', catHints: ['kinh doanh'], kws: ['kinh doanh', 'doanh thu kd', 'loi nhuan kd'] },
      { code: 'bh', catHints: ['ban hang chinh', 'ban hang'], kws: ['ban hang', 'thanh toan don', 'don hang', 'cod', 'doanh thu', 'tien hang', 'coc hang', 'chot don', 'khach ck', 'giao hang tiet kiem', 'ghtk', 'ghn'] },
      { code: 'ltk', catHints: ['lai tiet kiem', 'lai ngan hang', 'lai suat'], kws: ['lai tiet kiem', 'lai tien gui', 'lai suat', 'tra lai', 'interest'] },
      { code: 'ct', catHints: ['co tuc', 'dau tu'], kws: ['co tuc', 'dividend', 'loi nhuan dau tu', 'ban co phieu', 'lai chung khoan'] },
      { code: 'thl', catHints: ['tien hoan lai', 'tien hoan', 'hoan tien'], kws: ['hoan tien', 'tien hoan', 'refund', 'cashback', 'hoan lai'] },
      { code: 'k', catHints: ['khac'], kws: ['trung thuong'] }
    ],
    expense: [
      { code: 'tk', catHints: ['tiet kiem'], kws: ['tiet kiem', 'money pot', 'auto recurring', 'du phong', 'quy du phong', 'gui tiet kiem', 'tich luy', 'heo dat', 'tui than tai', 'sinh loi tu dong', 'saving', 'savings'] },
      { code: 'dtu', catHints: ['dau tu'], kws: ['dau tu', 'chung khoan', 'vps', 'ssi', 'vndirect', 'tcbs', 'dnse', 'fmarket', 'chung chi quy', 'ccq', 'etf', 'mua vang', 'sjc', 'doji', 'pnj', 'bao tin minh chau', 'crypto', 'binance', 'usdt', 'dragon capital', 'vinacapital'] },
      { code: 'bm', catHints: ['bieu bo me'], kws: ['bieu bo me', 'bieu ba me', 'gui me', 'gui bo', 'bieu me', 'bieu bo', 'chu cap', 'bao hieu'] },
      { code: 'xxcv', catHints: ['xang xe cong viec'], kws: ['xang cong viec', 'xang cv', 'di cong tac xang'] },
      { code: 'ctp', catHints: ['cong tac phi'], kws: ['cong tac phi', 'cong tac', 'khach san', 'tiep khach'] },
      { code: 'sc', catHints: ['sua chua'], kws: ['sua chua', 'bao duong', 'thay nhot', 'thay lop', 'lop xe', 'sua xe', 'sua dieu hoa', 'sua dien', 'sua nuoc', 'tho sua'] },
      { code: 'td', catHints: ['tra da'], kws: ['tra da', 'nuoc mia', 'nuoc ngot', 'sting', 'bo huc', 'redbull'] },
      { code: 'au', catHints: ['an uong'], kws: ['an uong', 'com trua', 'com toi', 'com sang', 'com binh dan', 'com van phong', 'quan com', 'an com', 'pho', 'bun', 'banh mi', 'lau', 'nuong', 'quan an', 'nha hang', 'buffet', 'winmart', 'bach hoa xanh', 'bhx', 'coopmart', 'aeon', 'big c', 'lotte mart', 'circle k', 'gs25', 'grabfood', 'shopeefood', 'befood', 'highlands', 'phuc long', 'katinat', 'starbucks', 'gong cha', 'mixue', 'cafe', 'ca phe', 'coffee', 'tra sua', 'kfc', 'lotteria', 'jollibee'] },
      { code: 'tn', catHints: ['thue nha'], kws: ['thue nha', 'tien nha', 'tien phong', 'tien tro', 'chung cu', 'dat coc nha', 'tien dien', 'evn', 'tien nuoc', 'sawaco', 'cap nuoc', 'phi dich vu', 'phi quan ly', 'internet', 'fpt telecom', 'vnpt', 'viettel home'] },
      { code: 'dt', catHints: ['dien thoai'], kws: ['dien thoai', 'nap the', '4g', '5g', 'viettel', 'vinaphone', 'mobifone', 'vietnamobile', 'cuoc dien thoai', 'goi data'] },
      { code: 'kb', catHints: ['kham benh', 'thuoc'], kws: ['kham benh', 'benh vien', 'phong kham', 'nha khoa', 'xet nghiem', 'tiem chung', 'nha thuoc', 'long chau', 'pharmacity', 'an khang', 'thuoc', 'vitamin', 'bao hiem y te'] },
      { code: 'xx', catHints: ['xang xe'], kws: ['xang', 'petrolimex', 'pvoil', 'do xang', 'gui xe', 've xe', 'phi cau duong', 'vetc', 'epass', 'grab', 'be bike', 'be car', 'xanh sm', 'taxi', 've tau', 've may bay', 'rua xe'] },
      { code: 'qt', catHints: ['qua tang'], kws: ['qua tang', 'sinh nhat', 'mung cuoi', 'dam cuoi', 'tien mung', 'phong bi', 'hoa tuoi', 'qua tet', 'valentine'] },
      { code: 'gt', catHints: ['giai tri'], kws: ['giai tri', 'xem phim', 'cgv', 'lotte cinema', 'galaxy cinema', 'bhd', 'netflix', 'spotify', 'youtube premium', 'apple music', 'icloud', 'steam', 'game', 'du lich', 'resort', 'homestay', 'karaoke', 'bi a', 'billiard', 'massage', 'gym', 'fitness'] },
      { code: 'ms', catHints: ['mua sam'], kws: ['mua sam', 'shopee', 'lazada', 'tiki', 'tiktok', 'uniqlo', 'zara', 'decathlon', 'dien may', 'tgdd', 'the gioi di dong', 'cellphones', 'fpt shop', 'my pham', 'guardian', 'hasaki', 'watsons', 'gia dung', 'quan ao', 'giay dep'] }
    ]
  };

  function resolveUserCategory(typeKey, entry) {
    const opts = getCategoryOptions();
    const pool = typeKey === 'income' ? opts.inc : opts.exp;
    if (!pool.length) return null;
    const codeTag = '(' + entry.code + ')';
    let hit = pool.find((c) => normVi(c).includes(codeTag));
    if (hit) return hit;
    for (const h of entry.catHints) {
      hit = pool.find((c) => normMatch(c).includes(h));
      if (hit) return hit;
    }
    return null;
  }

  function matchBuiltinCategory(tx) {
    const typeKey = tx && tx.type === 'income' ? 'income' : 'expense';
    const nNorm = normMatch(tx && tx.note || '');
    if (!nNorm) return null;
    const nPad = ' ' + nNorm + ' ';
    const list = BUILTIN_CAT_KEYWORDS[typeKey] || [];
    for (const entry of list) {
      for (const kw of entry.kws) {
        const k = normMatch(kw);
        if (!k) continue;
        if (k.includes(' ') ? nNorm.includes(k) : nPad.includes(' ' + k + ' ')) {
          const cat = resolveUserCategory(typeKey, entry);
          if (cat) return { type: typeKey, category: cat };
        }
      }
    }
    return null;
  }

  function isUnclass(tx) {
    const c = normVi(tx && tx.category);
    return !c || c === 'cpl' || c.includes('chua phan loai') || c.includes('(cpl)') || c === 'chua ro';
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function getTxById(id) {
    const txs = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    return txs.find((t) => String(t.id) === String(id)) || null;
  }

  function getVisibleUnclassSplit() {
    const visibleIds = new Set();
    const tbody = document.getElementById('tx-tbody');
    if (tbody) {
      tbody.querySelectorAll('select[data-inline-cat]').forEach((sel) => {
        const id = sel.getAttribute('data-inline-cat');
        if (id) visibleIds.add(String(id));
      });
    }
    if (visibleIds.size === 0) {
      const mob = document.getElementById('tx-mobile-list');
      if (mob) {
        mob.querySelectorAll('select[data-inline-cat]').forEach((sel) => {
          const id = sel.getAttribute('data-inline-cat');
          if (id) visibleIds.add(String(id));
        });
      }
    }

    const txs = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    const list = txs.filter((t) => visibleIds.has(String(t.id)) && isUnclass(t));
    return {
      inc: list.filter((t) => t.type === 'income'),
      exp: list.filter((t) => t.type !== 'income'),
    };
  }

  function getCategoryOptions() {
    const st = window.appState || {};
    const expRaw = Array.isArray(st.expenseCategories) && st.expenseCategories.length
      ? st.expenseCategories
      : (Array.isArray(st.settings && st.settings.expenseCategories) && st.settings.expenseCategories.length
          ? st.settings.expenseCategories
          : [
              'Ăn uống (au)', 'Thuê nhà (tn)', 'Biếu bố mẹ (bm)', 'Mua sắm (ms)',
              'Điện thoại (dt)', 'Khám bệnh, thuốc (kb)', 'Xăng xe cá nhân (xx)',
              'Quà tặng (qt)', 'Tiền chi khác (ck)', 'Công tác phí (ctp)',
              'Xăng xe công việc (xxcv)', 'Tiết kiệm (tk)', 'Đầu tư (dtu)',
              'Giải trí (gt)', 'Sửa chữa (sc)', 'Trà đá (td)'
            ]);
    const incRaw = Array.isArray(st.incomeCategories) && st.incomeCategories.length
      ? st.incomeCategories
      : (Array.isArray(st.settings && st.settings.incomeCategories) && st.settings.incomeCategories.length
          ? st.settings.incomeCategories
          : ['Lương (l)', 'Thưởng (th)', 'Bán hàng (bh)', 'Khác (k)']);
    return {
      exp: expRaw.filter((c) => !normVi(c).includes('chua phan loai') && normVi(c) !== 'cpl'),
      inc: incRaw.filter((c) => !normVi(c).includes('chua phan loai') && normVi(c) !== 'cpl'),
    };
  }


  // --- v80: Ghi nhớ quy tắc tự phân loại giao dịch ---
  const RULES_KEY_BASE = 'qltc_cat_rules_v2';
  let rememberChecked = true;
  let applyingAuto = false;

  function getRulesStorageKey() {
    try {
      const u = window.SUPABASE_ADAPTER && typeof window.SUPABASE_ADAPTER.getUser === 'function'
        ? window.SUPABASE_ADAPTER.getUser()
        : null;
      const uid = u && (u.id || u.email) ? String(u.id || u.email).toLowerCase().replace(/[^a-z0-9_-]/g, '_') : 'local';
      return `${RULES_KEY_BASE}_${uid}`;
    } catch (_) {
      return `${RULES_KEY_BASE}_local`;
    }
  }

  function readRules() {
    let local = [];
    try { local = JSON.parse(localStorage.getItem(getRulesStorageKey()) || '[]'); } catch (_) { local = []; }
    if (!Array.isArray(local)) local = [];
    const remote = (window.appState && window.appState.settings && Array.isArray(window.appState.settings.categoryRules))
      ? window.appState.settings.categoryRules
      : [];
    const map = new Map();
    for (const r of [...remote, ...local]) {
      if (!r || !r.keyword || !r.category) continue;
      const kw = normVi(r.keyword);
      if (kw.length < 3) continue;
      map.set(kw, { keyword: kw, type: r.type === 'income' ? 'income' : 'expense', category: r.category, createdAt: r.createdAt || '' });
    }
    return Array.from(map.values());
  }

  function saveRules(rules) {
    try { localStorage.setItem(getRulesStorageKey(), JSON.stringify(rules.slice(-200))); } catch (_) {}
    if (window.appState && window.appState.settings) {
      window.appState.settings.categoryRules = rules;
    }
    if (window.SUPABASE_ADAPTER && window.SUPABASE_ADAPTER.enabled && window.SUPABASE_ADAPTER.getUser && window.SUPABASE_ADAPTER.getUser()) {
      try {
        window.SUPABASE_ADAPTER.handleAction('updateSettings', { settings: { categoryRules: rules } }).catch(() => {});
      } catch (_) {}
    }
    renderRulesSettingsBtn();
  }

  function extractKeyword(note) {
    let s = normVi(note);
    // Remove dates, times, bank reference codes, and long numbers so saved rules stay clean & reusable
    s = s
      .replace(/\b\d{1,2}[\/\-]\d{1,2}([\/\-]\d{2,4})?\b/g, ' ')
      .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ')
      .replace(/\b(mbvcb|vcb|tcb|acb|bidv|vietin|icb|ft|gd|ref|ma gd|stk|tk)\.?\d*[a-z0-9]*\b/gi, ' ')
      .replace(/\b\d{4,}\b/g, ' ')
      .replace(/\bthang\s*\d{1,2}\b/g, ' ')
      .replace(/\bt\d{1,2}\b/g, ' ')
      .replace(/[^a-z0-9,\s]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    // If note contains a specific known multi-brand/category keyword phrase, keep it short & focused
    if (s.length > 48) s = s.slice(0, 48).replace(/\s+\S*$/, '').trim();
    return s;
  }

  // Keep digits, letters, semicolons, dots, hyphens intact when user types a rule manually
  // (e.g. "0365740565;NAP" stays "0365740565;nap" instead of getting stripped to "nap")
  function cleanManualRuleKeyword(raw) {
    return normVi(raw).replace(/\s+/g, ' ').trim();
  }

  function learnRulesFromTxs(txList, typeKey, catVal) {
    const rules = readRules();
    const map = new Map(rules.map((r) => [normVi(r.keyword), r]));
    let added = 0;
    for (const tx of txList) {
      const kw = extractKeyword(tx.note || '');
      if (kw.length < 3) continue;
      if (!map.has(kw) || map.get(kw).category !== catVal || map.get(kw).type !== typeKey) {
        map.set(kw, { keyword: kw, type: typeKey, category: catVal, createdAt: new Date().toLocaleDateString('vi-VN') });
        added++;
      }
    }
    if (added > 0) saveRules(Array.from(map.values()));
    return added;
  }

  async function autoApplyRules() {
    if (applyingAuto || !window.appState || !Array.isArray(window.appState.transactions)) return 0;
    const rules = readRules();
    applyingAuto = true;
    const matched = [];
    for (const tx of window.appState.transactions) {
      if (!isUnclass(tx)) continue;
      const n = normVi(tx.note || '');
      if (!n) continue;
      const hit = rules.find((r) => matchesRule(tx.note || '', r.keyword)) || matchBuiltinCategory(tx);
      if (hit) {
        tx.type = hit.type;
        tx.category = hit.category;
        matched.push(tx);
      }
    }
    if (matched.length > 0) {
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        for (const tx of matched) {
          try { window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
        }
      }
      notify(`Đã tự phân loại ${matched.length} giao dịch theo quy tắc đã nhớ!`, 'success');
      const fEl = document.getElementById('tx-filter-type');
      const remU = window.appState.transactions.filter(isUnclass).length;
      if (fEl && fEl.value === 'UNCLASS' && remU === 0) fEl.value = 'ALL';
      if (typeof window.renderAll === 'function') {
        setTimeout(() => { try { window.renderAll(); } catch (_) {} }, 30);
      }
    }
    applyingAuto = false;
    return matched.length;
  }

  function openQuickRememberModal(tx) {
    if (!tx) return;
    const old = document.getElementById('qltc-quick-remember-modal');
    if (old) old.remove();
    const isDark = document.documentElement.classList.contains('dark');
    const bg = isDark ? '#0f172a' : '#ffffff';
    const fg = isDark ? '#f1f5f9' : '#0f172a';
    const bd = isDark ? '#334155' : '#cbd5e1';
    const inpBg = isDark ? '#1e293b' : '#f8fafc';
    const cats = getCategoryOptions();
    const initType = tx.type === 'income' ? 'income' : 'expense';
    const kwInit = extractKeyword(tx.note || '') || normVi(tx.account || '');

    const overlay = document.createElement('div');
    overlay.id = 'qltc-quick-remember-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10060;background:rgba(2,6,23,0.68);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;';
    const card = document.createElement('div');
    card.style.cssText = `width:100%;max-width:400px;box-sizing:border-box;border-radius:18px;padding:16px;background:${bg};color:${fg};border:1px solid ${bd};box-shadow:0 20px 50px rgba(0,0,0,0.45);font-size:13px;`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <div style="font-weight:800;font-size:14.5px;">🧠 Ghi nhớ phân loại cho giao dịch này</div>
        <button type="button" id="qqr-close" style="border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer;padding:2px 6px;">✕</button>
      </div>
      <div style="font-size:11.5px;opacity:0.8;margin-bottom:10px;">
        Lần sau hễ có giao dịch mới chứa từ khóa dưới đây, app sẽ tự gán đúng danh mục — không báo <b>Chưa phân loại</b> nữa.
      </div>
      <div style="display:grid;gap:8px;">
        <div>
          <div style="font-size:11px;font-weight:700;opacity:0.8;margin-bottom:3px;">Từ khóa nhận diện (có thể rút gọn cho dễ khớp):</div>
          <input id="qqr-kw" type="text" value="${escHtml(kwInit)}" placeholder="VD: money pot, netflix..." style="width:100%;box-sizing:border-box;padding:9px 10px;border-radius:10px;border:1px solid ${bd};background:${inpBg};color:${fg};font-size:13px;" />
        </div>
        <div style="display:grid;grid-template-columns:90px minmax(0,1fr);gap:8px;">
          <select id="qqr-type" style="width:100%;box-sizing:border-box;padding:9px 8px;border-radius:10px;border:1px solid ${bd};background:${inpBg};color:${fg};font-size:13px;">
            <option value="expense" ${initType === 'expense' ? 'selected' : ''}>Chi</option>
            <option value="income" ${initType === 'income' ? 'selected' : ''}>Thu</option>
          </select>
          <select id="qqr-cat" style="width:100%;min-width:0;box-sizing:border-box;padding:9px 8px;border-radius:10px;border:1px solid ${bd};background:${inpBg};color:${fg};font-size:13px;"></select>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
          <button type="button" id="qqr-cancel" style="border:0;border-radius:10px;padding:9px 14px;background:rgba(148,163,184,0.22);color:inherit;font-weight:700;font-size:12.5px;cursor:pointer;">Hủy</button>
          <button type="button" id="qqr-save" style="border:0;border-radius:10px;padding:9px 14px;background:#0f766e;color:#fff;font-weight:800;font-size:12.5px;cursor:pointer;">Lưu & phân loại</button>
        </div>
      </div>
    `;
    const typeSel = card.querySelector('#qqr-type');
    const catSel = card.querySelector('#qqr-cat');
    const fillCats = () => {
      const arr = typeSel.value === 'income' ? cats.inc : cats.exp;
      catSel.innerHTML = arr.map((c) => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
      if (tx.category && arr.includes(tx.category) && !isUnclass(tx)) {
        catSel.value = tx.category;
      } else {
        const autoHit = matchBuiltinCategory({ type: typeSel.value, note: tx.note || '' });
        if (autoHit && arr.includes(autoHit.category)) catSel.value = autoHit.category;
      }
    };
    fillCats();
    typeSel.addEventListener('change', fillCats);

    card.querySelector('#qqr-save').addEventListener('click', async () => {
      const kw = cleanManualRuleKeyword(card.querySelector('#qqr-kw').value);
      if (kw.length < 3) return notify('Từ khóa cần ít nhất 3 ký tự.', 'warn');
      const tp = typeSel.value === 'income' ? 'income' : 'expense';
      const ct = catSel.value;
      if (!ct) return notify('Hãy chọn danh mục.', 'warn');

      // 1. Save rule
      const list = readRules().filter((r) => normVi(r.keyword) !== kw);
      list.unshift({ keyword: kw, type: tp, category: ct, createdAt: new Date().toLocaleDateString('vi-VN') });
      saveRules(list);

      // 2. Apply to current tx immediately
      tx.type = tp;
      tx.category = ct;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        try { window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
      }

      // 3. Also auto-apply to any other matching unclassified txs
      overlay.remove();
      const extra = await autoApplyRules();
      const filterEl = document.getElementById('tx-filter-type');
      const remUnclass = (window.appState && Array.isArray(window.appState.transactions))
        ? window.appState.transactions.filter(isUnclass).length
        : 0;
      if (filterEl && filterEl.value === 'UNCLASS' && remUnclass === 0) {
        filterEl.value = 'ALL';
      }
      if (typeof window.renderAll === 'function') window.renderAll();
      if (typeof window.renderTransactionsView === 'function') window.renderTransactionsView();
      renderBars();
      notify(`Đã ghi nhớ “${kw}” → ${ct}${extra > 0 ? ` (+tự phân loại thêm ${extra} GD)` : ''}!`, 'success');
    });

    card.querySelector('#qqr-close').addEventListener('click', () => overlay.remove());
    card.querySelector('#qqr-cancel').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function openRulesModal() {
    const old = document.getElementById('qltc-rules-modal');
    if (old) old.remove();
    const overlay = document.createElement('div');
    overlay.id = 'qltc-rules-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10055;background:rgba(2,6,23,0.68);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;';
    const isDark = document.documentElement.classList.contains('dark');
    const bg = isDark ? '#0f172a' : '#ffffff';
    const fg = isDark ? '#f1f5f9' : '#0f172a';
    const bd = isDark ? '#334155' : '#cbd5e1';
    const inpBg = isDark ? '#1e293b' : '#f8fafc';
    const cats = getCategoryOptions();
    let editIdx = -1;

    const card = document.createElement('div');
    card.style.cssText = `width:100%;max-width:440px;max-height:84vh;overflow:auto;box-sizing:border-box;border-radius:18px;padding:16px;background:${bg};color:${fg};border:1px solid ${bd};box-shadow:0 20px 50px rgba(0,0,0,0.45);font-size:13px;`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
        <div id="qr-title" style="font-weight:800;font-size:15px;">🧠 Quy tắc đã ghi nhớ</div>
        <button type="button" id="qr-close" style="border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer;padding:2px 6px;">✕</button>
      </div>
      <div style="font-size:11.5px;opacity:0.8;margin-bottom:10px;">Không cần khớp chính xác 100% — chỉ cần giao dịch sau chứa <b>cụm từ khóa</b> (giữ nguyên <b>số, chữ, dấu <code>;</code></b>; tự bỏ dấu tiếng Việt khi so khớp). Có thể ngăn cách nhiều cụm bằng dấu phẩy <code>,</code>.</div>
      <div style="display:grid;gap:8px;margin-bottom:12px;padding:10px;border-radius:12px;border:1px solid ${bd};box-sizing:border-box;">
        <input id="qr-kw" type="text" placeholder="Cụm từ khóa (VD: money pot, netflix, winmart...)" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid ${bd};background:${inpBg};color:${fg};font-size:12.5px;" />
        <div style="display:grid;grid-template-columns:76px minmax(0,1fr);gap:6px;">
          <select id="qr-type" style="width:100%;box-sizing:border-box;padding:8px 6px;border-radius:10px;border:1px solid ${bd};background:${inpBg};color:${fg};font-size:12px;">
            <option value="expense">Chi</option>
            <option value="income">Thu</option>
          </select>
          <select id="qr-cat" style="width:100%;min-width:0;box-sizing:border-box;padding:8px 6px;border-radius:10px;border:1px solid ${bd};background:${inpBg};color:${fg};font-size:12px;"></select>
        </div>
        <div style="display:flex;gap:6px;justify-content:flex-end;">
          <button type="button" id="qr-cancel-edit" style="display:none;border:0;border-radius:10px;padding:7px 12px;background:rgba(148,163,184,0.22);color:inherit;font-weight:700;font-size:12px;cursor:pointer;">Hủy sửa</button>
          <button type="button" id="qr-add" style="border:0;border-radius:10px;padding:7px 14px;background:#0f766e;color:#fff;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">+ Thêm quy tắc</button>
        </div>
      </div>
      <div id="qr-list" style="display:grid;gap:6px;"></div>
    `;

    const kwInp = card.querySelector('#qr-kw');
    const typeSel = card.querySelector('#qr-type');
    const catSel = card.querySelector('#qr-cat');
    const addBtn = card.querySelector('#qr-add');
    const cancelEditBtn = card.querySelector('#qr-cancel-edit');
    const fillCats = (preferCat) => {
      const arr = typeSel.value === 'income' ? cats.inc : cats.exp;
      catSel.innerHTML = arr.map((c) => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
      if (preferCat && arr.includes(preferCat)) catSel.value = preferCat;
    };
    fillCats();
    typeSel.addEventListener('change', () => fillCats());

    const resetForm = () => {
      editIdx = -1;
      kwInp.value = '';
      addBtn.textContent = '+ Thêm quy tắc';
      cancelEditBtn.style.display = 'none';
    };
    cancelEditBtn.addEventListener('click', resetForm);

    const drawList = () => {
      const cur = readRules();
      card.querySelector('#qr-title').textContent = `🧠 Quy tắc đã ghi nhớ (${cur.length})`;
      card.querySelector('#qr-list').innerHTML = cur.length ? cur.map((r, i) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid ${bd};box-sizing:border-box;">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;word-break:break-word;">“${escHtml(r.keyword)}”</div>
            <div style="font-size:11px;opacity:0.8;">${r.type === 'income' ? 'Thu' : 'Chi'} → <b>${escHtml(r.category)}</b></div>
          </div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <button type="button" data-qr-edit="${i}" style="border:0;border-radius:8px;padding:5px 8px;background:rgba(14,165,233,0.22);color:${isDark ? '#7dd3fc' : '#0369a1'};font-size:11px;font-weight:700;cursor:pointer;">Sửa</button>
            <button type="button" data-qr-del="${i}" style="border:0;border-radius:8px;padding:5px 8px;background:#e11d48;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Xóa</button>
          </div>
        </div>
      `).join('') : '<div style="text-align:center;opacity:0.7;font-size:12px;padding:12px;">Chưa có quy tắc nào. Hãy bấm nút <b>Ghi nhớ</b> ngay trên giao dịch Chưa phân loại!</div>';

      card.querySelectorAll('[data-qr-edit]').forEach((btn) => btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.qrEdit);
        const r = readRules()[idx];
        if (!r) return;
        editIdx = idx;
        kwInp.value = r.keyword;
        typeSel.value = r.type === 'income' ? 'income' : 'expense';
        fillCats(r.category);
        addBtn.textContent = 'Lưu thay đổi';
        cancelEditBtn.style.display = 'inline-block';
        kwInp.focus();
      }));

      card.querySelectorAll('[data-qr-del]').forEach((btn) => btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.qrDel);
        const list = readRules();
        list.splice(idx, 1);
        saveRules(list);
        if (editIdx === idx) resetForm();
        drawList();
        renderBars();
      }));
    };
    drawList();

    addBtn.addEventListener('click', () => {
      const kw = cleanManualRuleKeyword(kwInp.value);
      if (kw.length < 3) return notify('Từ khóa cần ít nhất 3 ký tự.', 'warn');
      const list = readRules();
      if (editIdx >= 0 && editIdx < list.length) {
        list[editIdx] = { keyword: kw, type: typeSel.value, category: catSel.value, createdAt: list[editIdx].createdAt || new Date().toLocaleDateString('vi-VN') };
      } else {
        const filtered = list.filter((r) => normVi(r.keyword) !== kw);
        filtered.unshift({ keyword: kw, type: typeSel.value, category: catSel.value, createdAt: new Date().toLocaleDateString('vi-VN') });
        saveRules(filtered);
        resetForm();
        drawList();
        autoApplyRules();
        renderBars();
        return;
      }
      saveRules(list);
      resetForm();
      drawList();
      autoApplyRules();
      renderBars();
    });

    card.querySelector('#qr-close').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function renderRulesSettingsBtn() {
    const view = document.getElementById('view-assets');
    if (!view) return;
    let bar = document.getElementById('qltc-rules-settings-card');
    const isDark = document.documentElement.classList.contains('dark');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qltc-rules-settings-card';
      bar.style.cssText = 'border-radius:16px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;';
      view.appendChild(bar);
    }
    bar.style.background = isDark ? 'rgba(15,23,42,0.9)' : '#ffffff';
    bar.style.color = isDark ? '#f1f5f9' : '#0f172a';
    bar.style.border = `1px solid ${isDark ? 'rgba(148,163,184,0.28)' : '#cbd5e1'}`;
    const cnt = readRules().length;
    bar.innerHTML = `
      <div><b>🧠 Quy tắc tự phân loại</b><div style="font-size:11px;opacity:0.75;">Tự gán danh mục cho giao dịch lặp lại (${cnt} quy tắc)</div></div>
      <button type="button" id="qltc-open-rules-btn" style="border:0;border-radius:10px;padding:8px 12px;background:#0f766e;color:#fff;font-weight:700;font-size:12px;cursor:pointer;white-space:nowrap;">Quản lý</button>
    `;
    bar.querySelector('#qltc-open-rules-btn').addEventListener('click', openRulesModal);
  }

  async function applyBulk(typeKey, catVal) {
    const set = typeKey === 'income' ? selectedInc : selectedExp;
    if (!set.size) {
      return notify(
        typeKey === 'income'
          ? 'Hãy tích chọn ít nhất 1 khoản THU.'
          : 'Hãy tích chọn ít nhất 1 khoản CHI.',
        'warn'
      );
    }
    if (!catVal) return notify('Hãy chọn danh mục.', 'warn');
    const txs = (window.appState && window.appState.transactions) || [];
    const updated = [];
    txs.forEach((t) => {
      if (set.has(String(t.id))) {
        t.category = catVal;
        t.type = typeKey;
        updated.push(t);
      }
    });
    set.clear();
    if (typeof window.saveAppState === 'function') window.saveAppState();
    if (typeof window.renderAll === 'function') window.renderAll();
    if (typeof window.postGasAction === 'function') {
      for (const tx of updated) {
        try { await window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
      }
    }
    let learned = 0;
    if (rememberChecked && updated.length) {
      learned = learnRulesFromTxs(updated, typeKey, catVal);
    }
    notify(`Đã phân loại ${updated.length} khoản ${typeKey === 'income' ? 'Thu' : 'Chi'} → ${catVal}${learned > 0 ? ` (đã nhớ ${learned} quy tắc mới)` : ''}!`, 'success');
    renderBars();
  }

  function renderBars() {
    const anchor = document.getElementById('tx-mobile-list') || document.getElementById('tx-tbody')?.closest('.overflow-x-auto');
    if (!anchor || !anchor.parentNode) return;
    const filterEl = document.getElementById('tx-filter-type');
    const isUnclassView = filterEl && filterEl.value === 'UNCLASS';
    const { inc, exp } = getVisibleUnclassSplit();

    let wrap = document.getElementById('qltc-bulk-wrap');
    if (!isUnclassView || (inc.length === 0 && exp.length === 0)) {
      if (wrap) wrap.style.display = 'none';
      injectCheckboxes();
      return;
    }

    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'qltc-bulk-wrap';
      wrap.style.cssText = 'margin:10px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;';
      anchor.parentNode.insertBefore(wrap, anchor);
    }
    wrap.style.display = 'grid';

    // Prune stale IDs that are no longer visible or unclassified
    const validInc = new Set(inc.map((t) => String(t.id)));
    const validExp = new Set(exp.map((t) => String(t.id)));
    Array.from(selectedInc).forEach((id) => { if (!validInc.has(id)) selectedInc.delete(id); });
    Array.from(selectedExp).forEach((id) => { if (!validExp.has(id)) selectedExp.delete(id); });

    const cats = getCategoryOptions();
    if (!chosenIncCat || !cats.inc.includes(chosenIncCat)) chosenIncCat = cats.inc[0] || '';
    if (!chosenExpCat || !cats.exp.includes(chosenExpCat)) chosenExpCat = cats.exp[0] || '';

    const parts = [];

    if (inc.length > 0) {
      const allInc = selectedInc.size === inc.length;
      const opts = cats.inc
        .map((c) => `<option value="${escHtml(c)}" ${c === chosenIncCat ? 'selected' : ''}>${escHtml(c)}</option>`)
        .join('');
      parts.push(`
        <div style="padding:10px 12px;border-radius:14px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.38);display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;">
          <div style="font-weight:800;color:#10b981;width:100%;">➕ THU chưa phân loại (${inc.length})</div>
          <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;cursor:pointer;">
            <input id="qltc-bulk-all-inc" type="checkbox" ${allInc ? 'checked' : ''} />
            <span>Chọn tất cả Thu (${selectedInc.size}/${inc.length})</span>
          </label>
          <select id="qltc-bulk-cat-inc" style="flex:1;min-width:130px;padding:6px 8px;border-radius:9px;border:1px solid rgba(16,185,129,0.4);background:rgba(15,23,42,0.88);color:#f8fafc;font-size:12px;font-weight:600;">
            ${opts}
          </select>
          <button id="qltc-bulk-apply-inc" type="button" style="padding:6px 12px;border-radius:9px;border:none;background:#10b981;color:#fff;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">
            Áp dụng Thu (${selectedInc.size})
          </button>
        </div>
      `);
    }

    if (exp.length > 0) {
      const allExp = selectedExp.size === exp.length;
      const opts = cats.exp
        .map((c) => `<option value="${escHtml(c)}" ${c === chosenExpCat ? 'selected' : ''}>${escHtml(c)}</option>`)
        .join('');
      parts.push(`
        <div style="padding:10px 12px;border-radius:14px;background:rgba(244,63,94,0.12);border:1px solid rgba(244,63,94,0.38);display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;">
          <div style="font-weight:800;color:#fb7185;width:100%;">➖ CHI chưa phân loại (${exp.length})</div>
          <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;cursor:pointer;">
            <input id="qltc-bulk-all-exp" type="checkbox" ${allExp ? 'checked' : ''} />
            <span>Chọn tất cả Chi (${selectedExp.size}/${exp.length})</span>
          </label>
          <select id="qltc-bulk-cat-exp" style="flex:1;min-width:130px;padding:6px 8px;border-radius:9px;border:1px solid rgba(244,63,94,0.4);background:rgba(15,23,42,0.88);color:#f8fafc;font-size:12px;font-weight:600;">
            ${opts}
          </select>
          <button id="qltc-bulk-apply-exp" type="button" style="padding:6px 12px;border-radius:9px;border:none;background:#f43f5e;color:#fff;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">
            Áp dụng Chi (${selectedExp.size})
          </button>
        </div>
      `);
    }

    wrap.innerHTML = parts.join('');

    const allIncCb = wrap.querySelector('#qltc-bulk-all-inc');
    if (allIncCb) {
      allIncCb.addEventListener('change', (e) => {
        selectedInc.clear();
        if (e.target.checked) inc.forEach((t) => selectedInc.add(String(t.id)));
        renderBars();
      });
    }
    const catIncSel = wrap.querySelector('#qltc-bulk-cat-inc');
    if (catIncSel) {
      catIncSel.addEventListener('change', (e) => { chosenIncCat = e.target.value; });
    }
    const applyIncBtn = wrap.querySelector('#qltc-bulk-apply-inc');
    if (applyIncBtn) {
      applyIncBtn.addEventListener('click', () => {
        const val = wrap.querySelector('#qltc-bulk-cat-inc')?.value || chosenIncCat;
        applyBulk('income', val);
      });
    }

    const allExpCb = wrap.querySelector('#qltc-bulk-all-exp');
    if (allExpCb) {
      allExpCb.addEventListener('change', (e) => {
        selectedExp.clear();
        if (e.target.checked) exp.forEach((t) => selectedExp.add(String(t.id)));
        renderBars();
      });
    }
    const catExpSel = wrap.querySelector('#qltc-bulk-cat-exp');
    if (catExpSel) {
      catExpSel.addEventListener('change', (e) => { chosenExpCat = e.target.value; });
    }
    const applyExpBtn = wrap.querySelector('#qltc-bulk-apply-exp');
    if (applyExpBtn) {
      applyExpBtn.addEventListener('click', () => {
        const val = wrap.querySelector('#qltc-bulk-cat-exp')?.value || chosenExpCat;
        applyBulk('expense', val);
      });
    }

    // Thanh ghi nhớ quy tắc cho lần sau
    let rBar = document.getElementById('qltc-bulk-remember-bar');
    if (wrap && !rBar) {
      rBar = document.createElement('div');
      rBar.id = 'qltc-bulk-remember-bar';
      rBar.style.cssText = 'grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:10px;background:rgba(15,118,110,0.14);border:1px solid rgba(16,185,129,0.35);font-size:12px;';
      wrap.appendChild(rBar);
    }
    if (rBar) {
      const cnt = readRules().length;
      rBar.innerHTML = `
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:600;">
          <input type="checkbox" id="qltc-remember-chk" ${rememberChecked ? 'checked' : ''} style="width:16px;height:16px;accent-color:#10b981;" />
          <span>Ghi nhớ cho lần sau (tự phân loại nếu gặp lại)</span>
        </label>
        <button type="button" id="qltc-bulk-rules-btn" style="border:0;border-radius:8px;padding:5px 10px;background:#0f766e;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">Quy tắc (${cnt})</button>
      `;
      rBar.querySelector('#qltc-remember-chk').addEventListener('change', (e) => { rememberChecked = Boolean(e.target.checked); });
      rBar.querySelector('#qltc-bulk-rules-btn').addEventListener('click', openRulesModal);
    }
    injectCheckboxes();
  }

  function injectCheckboxes() {
    const filterEl = document.getElementById('tx-filter-type');
    const isUnclassView = filterEl && filterEl.value === 'UNCLASS';

    const attach = (node, id, isMobile) => {
      const old = node.querySelector('.qltc-bulk-cb-wrap');
      if (!isUnclassView || !id) {
        if (old) old.remove();
        return;
      }
      const tx = getTxById(id);
      const isInc = tx && tx.type === 'income';
      const set = isInc ? selectedInc : selectedExp;
      const color = isInc ? '#10b981' : '#fb7185';
      const tag = isInc ? 'Thu' : 'Chi';
      if (old) {
        const cb = old.querySelector('input');
        if (cb) cb.checked = set.has(String(id));
        return;
      }
      const wrap = document.createElement('label');
      wrap.className = 'qltc-bulk-cb-wrap';
      wrap.style.cssText = isMobile
        ? `display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:${color};margin-bottom:6px;cursor:pointer;`
        : `display:inline-flex;align-items:center;margin-right:6px;cursor:pointer;accent-color:${color};`;
      wrap.innerHTML = isMobile
        ? `<input type="checkbox" style="accent-color:${color};" ${set.has(String(id)) ? 'checked' : ''} /><span>Chọn khoản ${tag} này</span>`
        : `<input type="checkbox" style="accent-color:${color};" ${set.has(String(id)) ? 'checked' : ''} />`;
      wrap.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) set.add(String(id));
        else set.delete(String(id));
        renderBars();
      });
      const host = isMobile ? node : node.querySelector('td');
      if (host) host.insertBefore(wrap, host.firstChild);
    };

    const attachRememberBtn = (node, id, isMobile) => {
      const oldBtn = node.querySelector('.qltc-inline-remember-btn');
      const tx = id ? getTxById(id) : null;
      if (!tx || !isUnclass(tx)) {
        if (oldBtn) oldBtn.remove();
        return;
      }
      if (oldBtn) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'qltc-inline-remember-btn';
      btn.textContent = '🧠 Ghi nhớ';
      btn.title = 'Ghi nhớ từ khóa giao dịch này để lần sau tự phân loại';
      btn.style.cssText = isMobile
        ? 'margin-top:6px;margin-left:auto;display:inline-flex;align-items:center;gap:4px;border:1px solid rgba(16,185,129,0.5);background:rgba(15,118,110,0.2);color:#34d399;border-radius:8px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;'
        : 'margin-left:6px;display:inline-flex;align-items:center;gap:3px;border:1px solid rgba(16,185,129,0.5);background:rgba(15,118,110,0.2);color:#34d399;border-radius:7px;padding:3px 7px;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openQuickRememberModal(tx);
      });
      const sel = node.querySelector('select[data-inline-cat]');
      if (isMobile) {
        if (!document.documentElement.classList.contains('dark')) {
          btn.style.color = '#047857';
          btn.style.background = '#ecfdf5';
        }
        node.appendChild(btn);
      } else if (sel && sel.parentNode) {
        if (!document.documentElement.classList.contains('dark')) {
          btn.style.color = '#047857';
          btn.style.background = '#ecfdf5';
        }
        sel.parentNode.appendChild(btn);
      }
    };

    const tbody = document.getElementById('tx-tbody');
    if (tbody) {
      tbody.querySelectorAll('tr').forEach((tr) => {
        const sel = tr.querySelector('select[data-inline-cat]');
        const txId = sel ? sel.getAttribute('data-inline-cat') : '';
        attach(tr, txId, false);
        attachRememberBtn(tr, txId, false);
      });
    }

    const mob = document.getElementById('tx-mobile-list');
    if (mob) {
      Array.from(mob.children).forEach((card) => {
        const sel = card.querySelector('select[data-inline-cat]');
        const txId = sel ? sel.getAttribute('data-inline-cat') : '';
        attach(card, txId, true);
        attachRememberBtn(card, txId, true);
      });
    }
  }

  function hook() {
    const filterEl = document.getElementById('tx-filter-type');
    if (filterEl && !filterEl.dataset.bulkBound) {
      filterEl.dataset.bulkBound = '1';
      filterEl.addEventListener('change', () => setTimeout(renderBars, 80));
    }
    const orig = window.renderTransactionsView;
    if (typeof orig === 'function' && !orig.__bulkWrapped) {
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        setTimeout(renderBars, 40);
        return r;
      };
      wrapped.__bulkWrapped = true;
      window.renderTransactionsView = wrapped;
    }
  }

  function init() {
    hook();
    setTimeout(() => { hook(); autoApplyRules(); renderBars(); renderRulesSettingsBtn(); }, 900);
    setTimeout(() => { autoApplyRules(); renderBars(); renderRulesSettingsBtn(); }, 2000);
    if (typeof window.renderAll === 'function' && !window.renderAll.__rulesWrapped) {
      const origRA = window.renderAll;
      const wrappedRA = function (...args) {
        const r = origRA.apply(this, args);
        setTimeout(() => { autoApplyRules(); renderRulesSettingsBtn(); }, 80);
        return r;
      };
      wrappedRA.__rulesWrapped = true;
      window.renderAll = wrappedRA;
    }
  }

  window.TC_CAT_RULES = { readRules, autoApplyRules, openRulesModal };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
