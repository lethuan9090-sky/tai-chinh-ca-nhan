/**
 * TC Banking Pro (v78)
 * 1. Thẻ Tổng kết tháng chuẩn ngân hàng + Chỉ số Quỹ dự phòng khẩn cấp (X tháng)
 * 2. Tự động lưu chốt sổ hàng tháng (Monthly Snapshots) — lưu máy & đồng bộ Supabase
 * 3. Cảnh báo giao dịch nghi trùng (1 chạm Xóa bản thừa / Hoàn tác 5 giây / Giữ cả hai)
 * 4. Trung tâm Hỗ trợ / Báo lỗi 1 chạm, Sao lưu JSON & Chế độ mượt cho máy yếu
 */
(function () {
  const APP_VERSION = 'v83';
  const DUP_DISMISS_KEY = 'qltc_dup_dismissed_v1';
  const BACKUP_TS_KEY = 'qltc_last_backup_ts_v1';
  const SNAPSHOT_KEY = 'qltc_monthly_snapshots_v1';
  const LITE_MODE_KEY = 'qltc_lite_mode_v1';
  const STYLE_ID = 'tc-banking-pro-style';
  let snapExpanded = false;
  let lastRemoteSnapSync = 0;
  let renderTimer = null;

  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
      .tc-bp-card {
        border-radius: 16px;
        padding: 14px 16px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: rgba(15, 23, 42, 0.9);
        color: #f1f5f9;
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      html:not(.dark) .tc-bp-card {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
      }
      .tc-bp-title {
        font-size: 13.5px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }
      .tc-bp-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 0;
        font-size: 12.5px;
        border-bottom: 1px dashed rgba(148, 163, 184, 0.22);
      }
      .tc-bp-row:last-child { border-bottom: 0; }
      .tc-bp-muted { opacity: 0.78; }
      .tc-bp-num { font-variant-numeric: tabular-nums; font-weight: 700; white-space: nowrap; }
      .tc-bp-pos { color: #10b981; }
      html:not(.dark) .tc-bp-pos { color: #047857; }
      .tc-bp-neg { color: #fb7185; }
      html:not(.dark) .tc-bp-neg { color: #be123c; }
      .tc-bp-info { color: #38bdf8; }
      html:not(.dark) .tc-bp-info { color: #0369a1; }
      .tc-bp-warn { color: #fbbf24; }
      html:not(.dark) .tc-bp-warn { color: #b45309; }
      .tc-bp-bar-bg {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.24);
        overflow: hidden;
        margin: 6px 0;
      }
      .tc-bp-bar-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.25s ease;
      }
      .tc-bp-btn {
        border: 0;
        border-radius: 10px;
        padding: 8px 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .tc-bp-btn-primary { background: #0f766e; color: #ffffff; }
      .tc-bp-btn-soft { background: rgba(148, 163, 184, 0.2); color: inherit; }
      .tc-bp-btn-danger { background: #e11d48; color: #ffffff; }
      .tc-dup-alert {
        border-radius: 14px;
        padding: 12px 14px;
        border: 1px solid rgba(245, 158, 11, 0.55);
        background: rgba(120, 53, 15, 0.22);
        color: #fef3c7;
        font-size: 12.5px;
      }
      html:not(.dark) .tc-dup-alert {
        background: #fffbeb;
        color: #78350f;
        border-color: #f59e0b;
      }
      .tc-dup-item {
        margin-top: 8px;
        padding: 8px 10px;
        border-radius: 10px;
        background: rgba(15, 23, 42, 0.45);
        border: 1px solid rgba(245, 158, 11, 0.3);
      }
      html:not(.dark) .tc-dup-item {
        background: #ffffff;
        border-color: #fcd34d;
      }
      .tc-bp-pill {
        font-size: 10.5px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .tc-snap-item {
        margin-top: 6px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.24);
        background: rgba(148, 163, 184, 0.08);
        font-size: 11.5px;
      }
      /* Chế độ mượt cho máy cấu hình yếu */
      html.tc-lite-mode *,
      html.tc-lite-mode *::before,
      html.tc-lite-mode *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      html.tc-lite-mode .shadow-xl,
      html.tc-lite-mode .shadow-2xl,
      html.tc-lite-mode .shadow-lg {
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.16) !important;
      }
      html.tc-lite-mode {
        scroll-behavior: auto !important;
      }
    `;
    document.head.appendChild(st);
  }

  // --- Lite Mode (Low-spec phone optimization) ---
  function detectLowEndDevice() {
    const lowCpu = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    const lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return Boolean(lowCpu || lowMem || reduced);
  }

  function isLiteModeOn() {
    try {
      return localStorage.getItem(LITE_MODE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function applyLiteMode(on) {
    document.documentElement.classList.toggle('tc-lite-mode', Boolean(on));
    if (window.Chart && window.Chart.defaults) {
      window.Chart.defaults.animation = on ? false : { duration: 350 };
    }
  }

  function setLiteMode(on) {
    try { localStorage.setItem(LITE_MODE_KEY, on ? '1' : '0'); } catch (_) {}
    applyLiteMode(on);
    renderSupportCard();
    if (typeof window.tcToast === 'function') {
      window.tcToast(on ? 'Đã bật Chế độ tiết kiệm cho máy yếu (tắt hiệu ứng nặng).' : 'Đã bật Chế độ đẹp nhất (mặc định).', 'success');
    }
  }

  applyLiteMode(isLiteModeOn());
  window.addEventListener('load', () => applyLiteMode(isLiteModeOn()));

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtVnd(n) {
    const val = Math.round(Number(n) || 0);
    return val.toLocaleString('vi-VN') + ' ₫';
  }

  function isExcludedCap(cat) {
    const l = norm(cat);
    return (
      l.includes('bieu bo me') || /\(bm\)/.test(l) ||
      l.includes('tiet kiem') || /\(tk\)/.test(l) ||
      l.includes('dau tu') || /\(dtu\)/.test(l) ||
      l.includes('cong tac phi') || /\(ctp\)/.test(l)
    );
  }

  function isSaveOrInvest(cat) {
    const l = norm(cat);
    return l.includes('tiet kiem') || /\(tk\)/.test(l) || l.includes('dau tu') || /\(dtu\)/.test(l);
  }

  function getSelectedYearMonth() {
    const st = window.appState || {};
    const now = new Date();
    const y = Number(st.settings && st.settings.year) || now.getFullYear();
    let m = now.getMonth() + 1;
    try {
      if (typeof window.getSelectedMonthKey === 'function') {
        const pk = window.getSelectedMonthKey();
        if (pk && pk !== 'ALL') {
          const parsed = parseInt(pk, 10);
          if (!isNaN(parsed) && parsed >= 1 && parsed <= 12) m = parsed;
        }
      }
    } catch (_) {}
    return { y, m };
  }

  function parseTxYM(tx) {
    const d = String(tx.date || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
      return { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) };
    }
    if (/^\d{2}\/\d{2}\/\d{4}/.test(d)) {
      return { y: Number(d.slice(6, 10)), m: Number(d.slice(3, 5)) };
    }
    return null;
  }

  function parseTxYMD(tx) {
    const d = String((tx && tx.date) || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
      return { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)), d: Number(d.slice(8, 10)) };
    }
    if (/^\d{2}\/\d{2}\/\d{4}/.test(d)) {
      return { y: Number(d.slice(6, 10)), m: Number(d.slice(3, 5)), d: Number(d.slice(0, 2)) };
    }
    return null;
  }

  function getVnTodayYMD() {
    const iso = typeof window.vnTodayIso === 'function'
      ? window.vnTodayIso()
      : new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    return { y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)), d: Number(iso.slice(8, 10)) };
  }

  /**
   * Emergency Fund calculation based on FULL months of living expenses:
   * - If >= 1 completed full month exists (mk < current VN month, span >= 20d or >= 10 active days),
   *   average ONLY those completed full months (never diluted by partial current/first month).
   * - Otherwise, project a full 30-day month from the actual observed day span and flag mode='projected'.
   * - Reserve fund uses dedicated Savings/Reserve assets (fallback: sum of 'Tiết kiệm' transactions),
   *   separate from everyday liquid bank balances.
   */
  function computeEmergencyFundStats(txs, assets) {
    const list = Array.isArray(txs) ? txs : [];
    const assetList = Array.isArray(assets) ? assets : [];
    const isRef = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : false);
    const refCat = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
    const today = getVnTodayYMD();
    const curYMKey = `${today.y}-${String(today.m).padStart(2, '0')}`;

    const buckets = new Map();
    for (const tx of list) {
      const ymd = parseTxYMD(tx);
      if (!ymd || !ymd.y || !ymd.m || !ymd.d) continue;
      const amt = Number(tx.amount) || 0;
      const mk = `${ymd.y}-${String(ymd.m).padStart(2, '0')}`;
      if (!buckets.has(mk)) {
        buckets.set(mk, { mk, y: ymd.y, m: ymd.m, net: 0, minD: ymd.d, maxD: ymd.d, days: new Set(), hasLiving: false, hasEarlyExpense: false });
      }
      const b = buckets.get(mk);
      if (ymd.d < b.minD) b.minD = ymd.d;
      if (ymd.d > b.maxD) b.maxD = ymd.d;
      b.days.add(ymd.d);
      if (tx.type === 'expense' && !isExcludedCap(tx.category)) {
        b.net += amt;
        b.hasLiving = true;
        if (amt > 0 && ymd.d >= 1 && ymd.d <= 5) b.hasEarlyExpense = true;
      } else if (isRef(tx) && !isExcludedCap(refCat(tx))) {
        b.net -= amt;
        b.hasLiving = true;
      }
    }

    // Rule: completed past month (mk < current VN month) with at least one living
    // expense between the 1st and 5th of the month. Use the MOST RECENT qualifying
    // month as the 1-month baseline for the 6-month emergency fund target.
    const fullMonths = [];
    for (const [mk, b] of buckets.entries()) {
      if (!b.hasLiving || b.net <= 0) continue;
      if (mk < curYMKey && b.hasEarlyExpense) {
        fullMonths.push(b);
      }
    }
    fullMonths.sort((a, b) => a.mk.localeCompare(b.mk));

    const fullCount = fullMonths.length;
    const latestMonth = fullCount > 0 ? fullMonths[fullCount - 1] : null;
    const avgLiving = latestMonth ? latestMonth.net : 0;
    const refMonthKey = latestMonth ? latestMonth.mk : '';
    const refMonthLabel = latestMonth ? `T${latestMonth.m}/${latestMonth.y}` : '';
    const mode = latestMonth ? 'full' : 'none';

    const liquid = assetList
      .filter((a) => {
        const g = norm(a.group || a.type || '');
        return g.includes('thanh khoan') || g.includes('tien mat') || g.includes('ngan hang') || g.includes('tiet kiem');
      })
      .reduce((s, a) => s + Math.max(0, Number(a.marketValue) || 0), 0);
    const savingsAssetsTotal = assetList
      .filter((a) => {
        const g = norm(a.group || a.type || '');
        const nm = norm(a.name || '');
        return g.includes('tiet kiem') || nm.includes('tiet kiem') || nm.includes('du phong') || nm.includes('money pot');
      })
      .reduce((s, a) => s + Math.max(0, Number(a.marketValue) || 0), 0);
    const txSavedTotal = list
      .filter((t) => t.type === 'expense' && norm(t.category || '').includes('tiet kiem'))
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const reserveFund = savingsAssetsTotal > 0 ? savingsAssetsTotal : txSavedTotal;
    const target6m = avgLiving * 6;
    const monthsCover = avgLiving > 0 ? reserveFund / avgLiving : 0;

    return { liquid, reserveFund, savingsAssetsTotal, txSavedTotal, avgLiving, target6m, monthsCover, mode, fullCount, refMonthKey, refMonthLabel };
  }
  window.computeEmergencyFundStats = computeEmergencyFundStats;

  // --- Monthly Snapshots Archive ---
  function readSnapshots() {
    let local = {};
    try {
      local = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || '{}') || {};
    } catch (_) { local = {}; }
    const remote = (window.appState && window.appState.settings && window.appState.settings.monthlySnapshots) || {};
    return Object.assign({}, remote, local);
  }

  function saveSnapshot(snap, forceRemote = false) {
    if (!snap || !snap.ym) return;
    const all = readSnapshots();
    const prev = all[snap.ym];
    const changed = !prev ||
      prev.income !== snap.income ||
      prev.livingExp !== snap.livingExp ||
      prev.savedInv !== snap.savedInv ||
      prev.liquid !== snap.liquid ||
      prev.txCount !== snap.txCount;

    if (!changed && !forceRemote) return;
    all[snap.ym] = snap;
    try {
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(all));
    } catch (_) {}
    if (window.appState && window.appState.settings) {
      window.appState.settings.monthlySnapshots = all;
    }
    const now = Date.now();
    const shouldSync = forceRemote || (changed && now - lastRemoteSnapSync > 6 * 3600 * 1000);
    if (shouldSync && window.SUPABASE_ADAPTER && window.SUPABASE_ADAPTER.enabled && window.SUPABASE_ADAPTER.getUser && window.SUPABASE_ADAPTER.getUser()) {
      lastRemoteSnapSync = now;
      try {
        window.SUPABASE_ADAPTER.handleAction('updateSettings', { settings: { monthlySnapshots: all } }).catch(() => {});
      } catch (_) {}
    }
  }

  // --- Duplicate Detector ---
  function getDismissedSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(DUP_DISMISS_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveDismissedPair(key) {
    const set = getDismissedSet();
    set.add(key);
    try {
      localStorage.setItem(DUP_DISMISS_KEY, JSON.stringify(Array.from(set).slice(-200)));
    } catch (_) {}
  }

  function detectDuplicates() {
    const st = window.appState;
    if (!st || !Array.isArray(st.transactions)) return [];
    const dismissed = getDismissedSet();
    const buckets = new Map();
    for (const tx of st.transactions) {
      if (!tx || !tx.id || !tx.date || !tx.amount) continue;
      const amt = Math.round(Number(tx.amount) || 0);
      if (amt <= 0) continue;
      const k = `${tx.type}|${tx.date}|${amt}`;
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(tx);
    }
    const pairs = [];
    for (const [, list] of buckets.entries()) {
      if (list.length < 2) continue;
      const a = list[0];
      const b = list[1];
      const pairKey = [String(a.id), String(b.id)].sort().join('__');
      if (dismissed.has(pairKey)) continue;
      pairs.push({ pairKey, a, b, count: list.length });
    }
    return pairs.slice(0, 8);
  }

  // --- 1. Render Monthly Statement, Emergency Fund & Auto Snapshot Archive ---
  function renderMonthlySummaryCard() {
    const dash = document.getElementById('view-dashboard');
    if (!dash || !window.appState) return;
    let card = document.getElementById('tc-monthly-statement-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'tc-monthly-statement-card';
      card.className = 'tc-bp-card';
      dash.appendChild(card);
    }

    const txs = Array.isArray(window.appState.transactions) ? window.appState.transactions : [];
    const { y, m } = getSelectedYearMonth();
    const ymKey = `${y}-${String(m).padStart(2, '0')}`;
    const prevM = m === 1 ? 12 : m - 1;
    const prevY = m === 1 ? y - 1 : y;

    const curTxs = [];
    const prevTxs = [];

    for (const tx of txs) {
      const ym = parseTxYM(tx);
      if (!ym) continue;
      const amt = Number(tx.amount) || 0;
      if (ym.y === y && ym.m === m) curTxs.push(tx);
      if (ym.y === prevY && ym.m === prevM) prevTxs.push(tx);
    }

    const isRefBp = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : false);
    const refCatBp = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
    const income = curTxs.filter((t) => t.type === 'income' && !isRefBp(t)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const livingExpGross = curTxs.filter((t) => t.type === 'expense' && !isExcludedCap(t.category)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const livingRefBp = curTxs.filter((t) => isRefBp(t) && !isExcludedCap(refCatBp(t))).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const livingExp = livingExpGross - livingRefBp;
    const savedInv = curTxs.filter((t) => t.type === 'expense' && isSaveOrInvest(t.category)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const netFlow = income - livingExp;
    const saveRate = income > 0 ? Math.round((Math.max(0, netFlow) / income) * 100) : 0;

    // Top 2 rising categories vs previous month + top 3 categories for snapshot
    const canonBp = (s) => (typeof window.getCanonCatKey === 'function')
      ? window.getCanonCatKey(s)
      : String(s || '').replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDFFF])/g, '').replace(/\s*\([^)]*\)/g, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
    const hasEmBp = (s) => /^[^\p{L}\p{N}\s]/u.test(String(s || '').trim());
    const catCur = new Map();
    const catPrev = new Map();
    const catLabelBp = new Map();
    const accumBp = (list, map) => {
      for (const t of list) {
        if (isRefBp(t)) {
          const target = refCatBp(t);
          if (isExcludedCap(target)) continue;
          const tk = canonBp(target);
          if (tk) map.set(tk, (map.get(tk) || 0) - (Number(t.amount) || 0));
        } else if (t.type === 'expense' && !isExcludedCap(t.category)) {
          const raw = String(t.category || 'Khác').trim();
          const k = canonBp(raw) || 'khac';
          map.set(k, (map.get(k) || 0) + (Number(t.amount) || 0));
          const curLbl = catLabelBp.get(k);
          if (!curLbl || (!hasEmBp(curLbl) && hasEmBp(raw))) catLabelBp.set(k, raw);
        }
      }
    };
    accumBp(curTxs, catCur);
    accumBp(prevTxs, catPrev);
    const rising = [];
    for (const [k, v] of catCur.entries()) {
      const p = catPrev.get(k) || 0;
      const diff = v - p;
      if (diff > 0) rising.push({ c: catLabelBp.get(k) || k, diff, v });
    }
    rising.sort((a, b) => b.diff - a.diff);
    const topRising = rising.slice(0, 2);
    const topCats = Array.from(catCur.entries()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => ({ c: catLabelBp.get(k) || k, v }));

    // Emergency fund ratio: DEDICATED savings/reserve fund divided by FULL-month average living expense
    const assets = Array.isArray(window.appState.assets) ? window.appState.assets : [];
    const ef = computeEmergencyFundStats(txs, assets);
    const { liquid, reserveFund, avgLiving, target6m, monthsCover } = ef;
    const efPct = Math.min(100, Math.round((monthsCover / 6) * 100));
    const efColor = monthsCover >= 6 ? '#10b981' : (monthsCover >= 3 ? '#f59e0b' : '#f43f5e');
    const showEfAlert = avgLiving > 0 && reserveFund < target6m;
    const efShortfall = Math.max(0, Math.round(target6m - reserveFund));
    const efText = showEfAlert
      ? (monthsCover < 3
          ? `Cảnh báo mỏng (< 3 tháng) • Thiếu ${mask(fmtVnd(efShortfall))}`
          : `Chưa đủ 6 tháng • Thiếu ${mask(fmtVnd(efShortfall))}`)
      : '';

    // Auto-save snapshot for the selected month whenever there is real activity
    const currentSnap = {
      ym: ymKey, y, m,
      income, livingExp, savedInv, netFlow, saveRate, liquid,
      txCount: curTxs.length,
      topCats,
      savedAt: new Date().toLocaleDateString('vi-VN')
    };
    if (curTxs.length > 0 || liquid > 0) {
      saveSnapshot(currentSnap, false);
    }

    const allSnaps = Object.values(readSnapshots()).sort((a, b) => String(b.ym).localeCompare(String(a.ym)));
    const privacyOn = Boolean(window.appState.settings && window.appState.settings.privacyMode);
    const mask = (s) => (privacyOn ? '••••••' : s);

    card.innerHTML = `
      <div class="tc-bp-title">
        <span>🏦 Tổng kết tháng ${m}/${y}</span>
        <span class="tc-bp-pill" style="background:rgba(16,185,129,0.2);color:#10b981;">Tự chốt sổ</span>
      </div>
      <div class="tc-bp-row">
        <span class="tc-bp-muted">1. Thu nhập thực nhận</span>
        <span class="tc-bp-num tc-bp-pos">+${mask(fmtVnd(income))}</span>
      </div>
      <div class="tc-bp-row">
        <span class="tc-bp-muted">2. Chi sinh hoạt (trừ BM, TK, ĐT, CTP)</span>
        <span class="tc-bp-num tc-bp-neg">-${mask(fmtVnd(livingExp))}</span>
      </div>
      <div class="tc-bp-row">
        <span style="font-weight:700;">3. Dòng tiền ròng (Thu − Chi SH)</span>
        <span class="tc-bp-num ${netFlow >= 0 ? 'tc-bp-pos' : 'tc-bp-neg'}">${netFlow >= 0 ? '+' : ''}${mask(fmtVnd(netFlow))}</span>
      </div>
      <div class="tc-bp-row">
        <span class="tc-bp-muted">4. Đã chuyển Tiết kiệm / Đầu tư</span>
        <span class="tc-bp-num tc-bp-info">${mask(fmtVnd(savedInv))}</span>
      </div>
      <div class="tc-bp-row">
        <span class="tc-bp-muted">5. Tỷ lệ giữ lại (Dư ròng / Thu)</span>
        <span class="tc-bp-num ${saveRate >= 20 ? 'tc-bp-pos' : (saveRate > 0 ? 'tc-bp-warn' : 'tc-bp-neg')}">${income > 0 ? saveRate + '%' : '—'}</span>
      </div>
      ${topRising.length ? `<div style="font-size:11.5px;margin-top:8px;opacity:0.86;">📈 Tăng so với T${prevM}: ${topRising.map((x) => `<b>${esc(x.c)}</b> (+${mask(fmtVnd(x.diff))})`).join(' • ')}</div>` : ''}
      ${showEfAlert ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.22);">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;gap:8px;">
          <span style="font-weight:700;">🛡️ Quỹ dự phòng khẩn cấp</span>
          <span class="tc-bp-num" style="color:${efColor};">${monthsCover.toFixed(1).replace('.', ',')} tháng</span>
        </div>
        <div class="tc-bp-bar-bg"><div class="tc-bp-bar-fill" style="width:${efPct}%;background:${efColor};"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:11px;opacity:0.85;gap:6px;flex-wrap:wrap;">
          <span>${efText}</span>
          <span>Quỹ TK: ${mask(fmtVnd(reserveFund))} / MT 6T: ${mask(fmtVnd(Math.round(target6m)))} • Thanh khoản: ${mask(fmtVnd(liquid))}</span>
        </div>
      </div>` : ''}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.22);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <button type="button" id="tc-btn-toggle-snaps" class="tc-bp-btn tc-bp-btn-soft">🗂️ Lịch sử chốt sổ (${allSnaps.length}) ${snapExpanded ? '▴' : '▾'}</button>
          <button type="button" id="tc-btn-save-snap-now" class="tc-bp-btn tc-bp-btn-primary">Chốt sổ T${m}/${y}</button>
        </div>
        ${snapExpanded ? (allSnaps.length ? allSnaps.map((s) => `
          <div class="tc-snap-item">
            <div style="display:flex;justify-content:space-between;font-weight:800;margin-bottom:3px;">
              <span>Tháng ${s.m}/${s.y} (${s.txCount || 0} GD)</span>
              <span class="${(s.netFlow || 0) >= 0 ? 'tc-bp-pos' : 'tc-bp-neg'}">${(s.netFlow || 0) >= 0 ? '+' : ''}${mask(fmtVnd(s.netFlow))}</span>
            </div>
            <div style="opacity:0.85;">Thu: +${mask(fmtVnd(s.income))} • Chi SH: -${mask(fmtVnd(s.livingExp))} • TK/ĐT: ${mask(fmtVnd(s.savedInv))} • Giữ lại: <b>${s.income > 0 ? s.saveRate + '%' : '—'}</b></div>
            ${Array.isArray(s.topCats) && s.topCats.length ? `<div style="opacity:0.75;margin-top:2px;">Top chi: ${s.topCats.map((tc) => `${esc(tc.c)} (${mask(fmtVnd(tc.v))})`).join(', ')}</div>` : ''}
            <div style="opacity:0.6;font-size:10.5px;margin-top:2px;">Cập nhật: ${esc(s.savedAt || '')} • Thanh khoản: ${mask(fmtVnd(s.liquid || 0))}</div>
          </div>
        `).join('') : '<div style="font-size:11.5px;opacity:0.7;margin-top:8px;">Chưa có bản chốt sổ nào.</div>') : ''}
      </div>
    `;

    card.querySelector('#tc-btn-toggle-snaps').addEventListener('click', () => {
      snapExpanded = !snapExpanded;
      renderMonthlySummaryCard();
    });
    card.querySelector('#tc-btn-save-snap-now').addEventListener('click', () => {
      saveSnapshot(currentSnap, true);
      snapExpanded = true;
      renderMonthlySummaryCard();
      if (typeof window.tcToast === 'function') {
        window.tcToast(`Đã lưu chốt sổ Tháng ${m}/${y} (trên máy & đám mây).`, 'success');
      }
    });
  }

  // --- 2. Duplicate Warning Banner in #view-transactions ---
  function renderDuplicateBanner() {
    const view = document.getElementById('view-transactions');
    if (!view) return;
    let box = document.getElementById('tc-dup-alert-box');
    const pairs = detectDuplicates();
    if (!pairs.length) {
      if (box) box.remove();
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.id = 'tc-dup-alert-box';
      box.className = 'tc-dup-alert';
      view.prepend(box);
    }
    box.innerHTML = `
      <div style="font-weight:800;">⚠️ Phát hiện ${pairs.length} cặp giao dịch nghi trùng lặp (cùng ngày, loại & số tiền)</div>
      <div style="font-size:11.5px;opacity:0.85;margin-top:2px;">Kiểm tra nhanh để tránh bị cộng đôi khi vừa nhập tay vừa đồng bộ tự động.</div>
      ${pairs.map((p, i) => `
        <div class="tc-dup-item">
          <div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;">
            <span>${esc(p.a.date)} • ${esc(p.a.category || 'Chưa phân loại')}</span>
            <span>${fmtVnd(p.a.amount)}</span>
          </div>
          <div style="font-size:11px;opacity:0.85;margin-top:2px;">
            1) ${esc(p.a.note || '(không ghi chú)')} — ${esc(p.a.account || '')}<br/>
            2) ${esc(p.b.note || '(không ghi chú)')} — ${esc(p.b.account || '')}
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button type="button" class="tc-bp-btn tc-bp-btn-danger" data-dup-del="${i}">Xóa bản 2</button>
            <button type="button" class="tc-bp-btn tc-bp-btn-soft" data-dup-keep="${i}">Giữ cả hai</button>
          </div>
        </div>
      `).join('')}
    `;

    box.querySelectorAll('[data-dup-del]').forEach((btn) => btn.addEventListener('click', async () => {
      const p = pairs[Number(btn.dataset.dupDel)];
      if (!p) return;
      const ok = (typeof window.tcConfirm === 'function')
        ? await window.tcConfirm(`Xóa giao dịch nghi trùng "${p.b.note || p.b.category}" (${fmtVnd(p.b.amount)}, ngày ${p.b.date})?`, { title: 'Xóa bản ghi thừa', okText: 'Xóa', cancelText: 'Hủy', danger: true })
        : confirm(`Xóa bản ghi trùng ${fmtVnd(p.b.amount)}?`);
      if (!ok) return;
      const idx = window.appState.transactions.findIndex((t) => String(t.id) === String(p.b.id));
      if (idx === -1) return;
      const removed = window.appState.transactions.splice(idx, 1)[0];
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.renderAll === 'function') window.renderAll();
      if (typeof window.postGasAction === 'function') window.postGasAction('deleteTransaction', { id: removed.id }, false);
      if (typeof window.tcToast === 'function') {
        window.tcToast(`Đã xóa bản ghi trùng ${fmtVnd(removed.amount)}`, 'info', 'Hoàn tác', () => {
          window.appState.transactions.unshift(removed);
          if (typeof window.saveAppState === 'function') window.saveAppState();
          if (typeof window.renderAll === 'function') window.renderAll();
          if (typeof window.postGasAction === 'function') window.postGasAction('addTransaction', { transaction: removed }, false);
        }, 5000);
      }
    }));

    box.querySelectorAll('[data-dup-keep]').forEach((btn) => btn.addEventListener('click', () => {
      const p = pairs[Number(btn.dataset.dupKeep)];
      if (!p) return;
      saveDismissedPair(p.pairKey);
      renderAllPro();
      if (typeof window.tcToast === 'function') window.tcToast('Đã đánh dấu giữ cả hai giao dịch.', 'success');
    }));
  }

  // --- 3. Support / Diagnostics, Lite Mode & Backup Center in #view-assets ---
  function getErrorLog() {
    try {
      const arr = JSON.parse(localStorage.getItem('qltc_error_log_v1') || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function exportJsonBackup() {
    try {
      const data = JSON.stringify(window.appState || {}, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const fname = `TC-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      localStorage.setItem(BACKUP_TS_KEY, String(Date.now()));
      renderSupportCard();
      if (typeof window.tcToast === 'function') window.tcToast(`Đã tải bản sao lưu ${fname}`, 'success');
    } catch (err) {
      if (typeof window.tcAlert === 'function') window.tcAlert('Không thể xuất file sao lưu: ' + err.message, 'Lỗi sao lưu');
    }
  }

  function renderSupportCard() {
    const view = document.getElementById('view-assets');
    if (!view) return;
    let card = document.getElementById('tc-support-center-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'tc-support-center-card';
      card.className = 'tc-bp-card';
      view.appendChild(card);
    }

    const queueCnt = window.TC_OFFLINE && typeof window.TC_OFFLINE.getCount === 'function' ? window.TC_OFFLINE.getCount() : 0;
    const liteOn = isLiteModeOn();
    const lastBackup = Number(localStorage.getItem(BACKUP_TS_KEY) || 0);
    const daysSinceBackup = lastBackup > 0 ? Math.floor((Date.now() - lastBackup) / 86400000) : null;
    const backupHint = daysSinceBackup === null
      ? 'Chưa sao lưu JSON từ máy này — nên tải 1 bản/tháng.'
      : (daysSinceBackup >= 30 ? `Đã ${daysSinceBackup} ngày chưa sao lưu JSON — nên dự phòng ngay.` : `Lần sao lưu gần nhất: ${daysSinceBackup === 0 ? 'Hôm nay' : daysSinceBackup + ' ngày trước'}.`);

    card.innerHTML = `
      <div class="tc-bp-title">
        <span>⚡ Hiệu năng & Sao lưu dự phòng</span>
        <span class="tc-bp-pill" style="background:rgba(14,165,233,0.18);color:#38bdf8;">TC ${APP_VERSION}</span>
      </div>
      <div style="font-size:12px;opacity:0.86;line-height:1.5;">
        Hiển thị: <b>${liteOn ? 'Chế độ tiết kiệm (Máy yếu)' : 'Chế độ đẹp nhất (Mặc định)'}</b>${queueCnt > 0 ? ` • Chờ đồng bộ: <b>${queueCnt}</b>` : ''}<br/>
        <span style="opacity:0.78;">Mặc định luôn mở giao diện đẹp nhất. Chỉ cần bật <b>Chế độ tiết kiệm</b> nếu điện thoại đời cũ bị giật lag hoặc tốn pin.</span><br/>
        ${backupHint}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
        <button type="button" id="tc-btn-toggle-lite" class="tc-bp-btn ${liteOn ? 'tc-bp-btn-primary' : 'tc-bp-btn-soft'}">${liteOn ? 'Tắt chế độ tiết kiệm (về mặc định)' : 'Chế độ tiết kiệm (Máy yếu)'}</button>
        <button type="button" id="tc-btn-quick-backup" class="tc-bp-btn tc-bp-btn-soft">💾 Sao lưu JSON</button>
      </div>
    `;

    card.querySelector('#tc-btn-toggle-lite').addEventListener('click', () => setLiteMode(!isLiteModeOn()));
    card.querySelector('#tc-btn-quick-backup').addEventListener('click', exportJsonBackup);
  }

  function renderAllPro() {
    try { renderMonthlySummaryCard(); } catch (e) { console.error('[banking-pro monthly]', e); }
    try { const oldDup = document.getElementById('tc-dup-alert-box'); if (oldDup) oldDup.remove(); } catch (_) {}
    try { renderSupportCard(); } catch (e) { console.error('[banking-pro support]', e); }
  }

  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(renderAllPro, 100);
  }

  let hooked = false;
  function tryHook() {
    if (hooked) return;
    if (typeof window.renderAll === 'function') {
      const orig = window.renderAll;
      window.renderAll = function () {
        const res = orig.apply(this, arguments);
        scheduleRender();
        return res;
      };
      hooked = true;
    }
  }

  window.TC_BANKING_PRO = {
    version: APP_VERSION,
    refresh: renderAllPro,

    readSnapshots,
    setLiteMode,
    isLiteModeOn
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { tryHook(); setTimeout(renderAllPro, 180); });
  } else {
    tryHook();
    setTimeout(renderAllPro, 180);
  }
  window.addEventListener('load', () => { tryHook(); setTimeout(renderAllPro, 300); });
})();
