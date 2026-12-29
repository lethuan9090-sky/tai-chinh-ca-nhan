(function () {
  const VAULT_KEY = 'qltc_vault_cfg_v1';
  const SESSION_MODE_KEY = 'qltc_display_mode_session_v1'; // 'simple' | 'full'
  const AUTO_LOCK_MS = 2 * 60 * 1000; // 2 minutes in background

  let bgHiddenAt = 0;

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normVi(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function fmtMoney(n) {
    const num = Math.round(Number(n) || 0);
    if (typeof window.formatVND === 'function') return window.formatVND(num);
    return num.toLocaleString('vi-VN') + ' ₫';
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  // ---------- PASSWORD HASHING (CLIENT-SIDE) ----------
  function getCloudVaultCfg() {
    try {
      const s = window.appState && window.appState.settings;
      if (!s || typeof s !== 'object') return null;
      const va = (s.vaultAuth && typeof s.vaultAuth === 'object') ? Object.assign({}, s.vaultAuth) : null;
      if (s.preferredMode === 'full' || s.preferredMode === 'simple') {
        const base = va || {};
        const pTs = Number(s.preferredModeAt) || 0;
        const vTs = Number(base.updatedAt) || 0;
        if (pTs >= vTs || !base.defaultMode) {
          base.defaultMode = s.preferredMode;
          base.autoLock = s.preferredMode !== 'full';
          if (pTs > vTs) base.updatedAt = pTs;
        }
        return base;
      }
      return va;
    } catch (_) {}
    return null;
  }

  function syncVaultCfgFromCloud() {
    const cloud = getCloudVaultCfg();
    if (!cloud) return false;
    let local = null;
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      if (raw) local = JSON.parse(raw);
    } catch (_) {}
    const cloudTs = Number(cloud.updatedAt) || 0;
    const localTs = Number(local && local.updatedAt) || 0;
    const modeChanged = Boolean(cloud.defaultMode && (!local || cloud.defaultMode !== local.defaultMode));
    const missingAuth = Boolean(cloud.hash && cloud.salt && (!local || !local.hash || !local.salt));
    if (!local || missingAuth || cloudTs > localTs) {
      const merged = Object.assign({}, local || {}, cloud);
      try { localStorage.setItem(VAULT_KEY, JSON.stringify(merged)); } catch (_) {}
      if (modeChanged && cloudTs >= localTs) {
        try { sessionStorage.removeItem(SESSION_MODE_KEY); } catch (_) {}
      }
      return true;
    }
    return false;
  }

  function pushVaultCfgToCloud(cfg) {
    try {
      if (!window.appState) return;
      if (!window.appState.settings || typeof window.appState.settings !== 'object') {
        window.appState.settings = {};
      }
      const patch = { vaultAuth: cfg || null };
      if (cfg && (cfg.defaultMode === 'full' || cfg.defaultMode === 'simple')) {
        patch.preferredMode = cfg.defaultMode;
        patch.preferredModeAt = Number(cfg.updatedAt) || Date.now();
        window.appState.settings.preferredMode = patch.preferredMode;
        window.appState.settings.preferredModeAt = patch.preferredModeAt;
      }
      if (cfg) window.appState.settings.vaultAuth = cfg;
      else delete window.appState.settings.vaultAuth;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateSettings', { settings: patch }, false).catch(() => {});
      }
    } catch (_) {}
  }

  function loadCfg() {
    syncVaultCfgFromCloud();
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && typeof obj === 'object' ? obj : null;
    } catch (_) {
      return null;
    }
  }

  function saveCfg(cfg) {
    const next = cfg ? Object.assign({}, cfg, { updatedAt: Date.now() }) : null;
    try {
      if (!next) localStorage.removeItem(VAULT_KEY);
      else localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    } catch (_) {}
    pushVaultCfgToCloud(next);
  }

  function hasPassword() {
    const c = loadCfg();
    return Boolean(c && c.hash && c.salt);
  }

  function isAutoLockEnabled() {
    const c = loadCfg();
    return !c || c.autoLock !== false;
  }

  function randomSalt() {
    const chars = 'abcdef0123456789';
    let s = '';
    for (let i = 0; i < 16; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  async function hashPin(pin, salt) {
    const input = `${salt}::qltc2026::${pin}`;
    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = new TextEncoder().encode(input);
        const digest = await window.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
    } catch (_) {}
    return fallbackHash(input);
  }

  async function verifyPin(pin) {
    const c = loadCfg();
    if (!c || !c.hash || !c.salt) return false;
    const h = await hashPin(String(pin || ''), c.salt);
    return h === c.hash;
  }

  // ---------- MODE STATE (DEFAULT: SIMPLE, OR USER-CHOSEN FULL) ----------
  function getMode() {
    try {
      const m = sessionStorage.getItem(SESSION_MODE_KEY);
      if (m === 'full' || m === 'simple') return m;
    } catch (_) {}
    const c = loadCfg();
    if (c && c.defaultMode === 'full') return 'full';
    return 'simple';
  }

  function setMode(mode) {
    if (mode === 'simple') txAccumOnly = false;
    const next = mode === 'full' ? 'full' : 'simple';
    try { sessionStorage.setItem(SESSION_MODE_KEY, next); } catch (_) {}
    applyModeUI();
    if (next === 'full') {
      setTimeout(() => {
        try {
          if (typeof window.switchView === 'function') {
            window.switchView('dashboard');
          } else {
            const btn = document.querySelector('.side-nav-item[data-nav="dashboard"], .mob-nav-item[data-nav="dashboard"]');
            if (btn) btn.click();
          }
          window.scrollTo({ top: 0, behavior: 'auto' });
        } catch (_) {}
      }, 30);
    }
  }

  // ---------- FILTERING FOR SIMPLE MODE ----------
  function getPeriodFilter() {
    const sel = document.getElementById('select-month') || document.getElementById('global-month-filter') || document.getElementById('global-month-select') || document.getElementById('tx-filter-month');
    if (sel && sel.value) {
      const v = String(sel.value).trim();
      if (v === 'ALL' || v === 'TODAY' || v === 'WEEK') return v;
      const m = parseInt(v.replace(/\D/g, ''), 10);
      if (m >= 1 && m <= 12) return String(m);
    }
    return String(new Date().getMonth() + 1);
  }

  function getCurrentMonthNum() {
    const p = getPeriodFilter();
    const m = parseInt(p, 10);
    if (m >= 1 && m <= 12) return m;
    return new Date().getMonth() + 1;
  }

  function getTxMonth(tx) {
    if (!tx) return 0;
    if (tx.month) {
      const m = parseInt(String(tx.month).replace(/\D/g, ''), 10);
      if (m >= 1 && m <= 12) return m;
    }
    const d = String(tx.date || '');
    const mIso = d.match(/^\d{4}-(\d{1,2})-/);
    if (mIso) return parseInt(mIso[1], 10);
    const mVn = d.match(/^\d{1,2}\/(\d{1,2})\//);
    if (mVn) return parseInt(mVn[1], 10);
    return 0;
  }

  function getTxYear(tx) {
    if (!tx) return 0;
    const d = String(tx.date || '');
    const mIso = d.match(/^(\d{4})-/);
    if (mIso) return parseInt(mIso[1], 10);
    const mVn = d.match(/\/(\d{4})$/);
    if (mVn) return parseInt(mVn[1], 10);
    if (tx.year) return parseInt(String(tx.year).replace(/\D/g, ''), 10) || 0;
    return 0;
  }

  function getActiveYear() {
    const y = Number(window.appState && window.appState.settings && window.appState.settings.year);
    if (y >= 2020 && y <= 2100) return y;
    try {
      return parseInt(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(new Date()), 10) || new Date().getFullYear();
    } catch (_) { return new Date().getFullYear(); }
  }

  function isMainIncomeTx(tx) {
    if (!tx || tx.type !== 'income') return false;
    const cat = normVi(tx.category);
    const note = normVi(tx.note || tx.description || tx.title || '');
    // 1. Explicitly exclude side / extra / passive / bonus / refund incomes from Simple Mode
    const isSideOrPassive =
      cat.includes('quy den') ||
      cat.includes('tay trai') ||
      cat.includes('thu nhap phu') ||
      cat.includes('thu nhap them') ||
      cat.includes('(tnp)') ||
      cat === 'tnp' ||
      cat.includes('lam them') ||
      cat.includes('ban hang phu') ||
      cat.includes('ban hang them') ||
      cat.includes('(bhp)') ||
      cat === 'bhp' ||
      cat.includes('thuong') ||
      cat.includes('bonus') ||
      cat.includes('kpi') ||
      cat.includes('cho thue') ||
      cat.includes('dau tu') ||
      cat.includes('co tuc') ||
      cat.includes('lai tiet kiem') ||
      cat.includes('lai suat') ||
      cat.includes('tiet kiem') ||
      cat.includes('tien hoan') ||
      cat.includes('hoan tien') ||
      cat.includes('(thl)') ||
      cat === 'thl' ||
      note.includes('thu nhap phu') ||
      note.includes('thu nhap them') ||
      note.includes('ban hang phu') ||
      note.includes('ban hang them') ||
      note.includes('tay trai') ||
      note.includes('lam them');
    if (isSideOrPassive) return false;

    // 2. Allow ONLY main incomes in Simple Mode: Lương, Kinh doanh, Bán hàng chính
    return (
      cat.includes('luong') ||
      cat.includes('(l)') ||
      cat === 'l' ||
      cat.includes('salary') ||
      cat.includes('kinh doanh') ||
      cat.includes('(kd)') ||
      cat === 'kd' ||
      cat.includes('ban hang') ||
      cat.includes('(bh)') ||
      cat.includes('(bhc)') ||
      cat === 'bh' ||
      cat === 'bhc' ||
      note.includes('tra luong')
    );
  }
  window.isMainIncomeTx = isMainIncomeTx;
  window.isMainIncomeCat = (cat) => isMainIncomeTx({ type: 'income', category: cat, note: '' });

  function isExpenseVisibleInSimple(tx) {
    if (!tx || tx.type !== 'expense') return false;
    const cat = normVi(tx.category);
    // Hide saving/investment/secret stash transfers
    if (
      cat.includes('tiet kiem') ||
      cat.includes('dau tu') ||
      cat.includes('quy den') ||
      cat.includes('hu 365') ||
      cat.includes('chung khoan') ||
      cat.includes('vang') ||
      cat.includes('crypto') ||
      cat.includes('bitcoin')
    ) return false;
    return true;
  }

  // ---------- VIETNAM REAL-TIME SORTING & DATE FILTER HELPERS ----------
  let sdDateFilter = ''; // '' = all in period, 'YYYY-MM-DD' = exact date
  let sdExpandIn = false;
  let sdExpandOut = false;
  const SD_MINI_LIMIT = 5;
  let txDateFilter = ''; // '' = all in period, 'YYYY-MM-DD' = exact date
  let txAccumOnly = false; // In Full Mode: true = show only Tiết kiệm (tk) & Đầu tư (dtu)
  let txExpandAll = false; // false = show 5 newest in Sổ Thu & Chi
  const TX_LIST_LIMIT = 5;

  function getTxBucket(tx) {
    if (!tx) return 'expense';
    if (tx.type === 'income') return 'income';
    const cat = normVi(tx.category);
    if (
      cat.includes('tiet kiem') ||
      cat === 'tk' ||
      cat.includes('(tk)') ||
      cat.includes('hu 365')
    ) return 'saving';
    if (
      cat.includes('dau tu') ||
      cat === 'dtu' ||
      cat.includes('(dtu)') ||
      cat.includes('chung khoan') ||
      cat.includes('crypto') ||
      cat.includes('bitcoin') ||
      cat.includes('vang')
    ) return 'invest';
    return 'expense';
  }

  function getVnNowParts(offsetDays = 0) {
    const ms = Date.now() + offsetDays * 86400000;
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false,
    });
    const parts = {};
    fmt.formatToParts(new Date(ms)).forEach((p) => { parts[p.type] = p.value; });
    const h = parts.hour === '24' ? '00' : parts.hour;
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      time: `${h}:${parts.minute}:${parts.second}`,
      ms,
    };
  }

  function getVnTodayStr() { return getVnNowParts(0).date; }
  function getVnYesterdayStr() { return getVnNowParts(-1).date; }

  function toIsoDate(val) {
    const s = String(val || '').trim();
    const mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (mIso) return `${mIso[1]}-${mIso[2].padStart(2, '0')}-${mIso[3].padStart(2, '0')}`;
    const mVn = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (mVn) {
      const y = mVn[3].length === 2 ? '20' + mVn[3] : mVn[3];
      return `${y}-${mVn[2].padStart(2, '0')}-${mVn[1].padStart(2, '0')}`;
    }
    return '';
  }

  function fmtShortVnDate(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
  }

  function getTxTimestampMs(tx) {
    if (!tx) return 0;
    const rawTs = String(tx.timestamp || tx.createdAt || tx.created_at || '').trim();
    if (rawTs) {
      // ISO timestamp with timezone or Z
      const parsed = Date.parse(rawTs);
      if (!isNaN(parsed)) return parsed;
      // Vietnamese "dd/MM/yyyy HH:mm:ss" or "HH:mm:ss dd/MM/yyyy"
      let m = rawTs.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (m) {
        const iso = `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}T${m[4].padStart(2,'0')}:${m[5]}:${m[6] || '00'}+07:00`;
        const p2 = Date.parse(iso);
        if (!isNaN(p2)) return p2;
      }
      m = rawTs.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (m) {
        const iso = `${m[6]}-${m[5].padStart(2,'0')}-${m[4].padStart(2,'0')}T${m[1].padStart(2,'0')}:${m[2]}:${m[3] || '00'}+07:00`;
        const p2 = Date.parse(iso);
        if (!isNaN(p2)) return p2;
      }
      m = rawTs.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
      if (m) {
        const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}+07:00`;
        const p2 = Date.parse(iso);
        if (!isNaN(p2)) return p2;
      }
    }
    const isoD = toIsoDate(tx.date);
    if (isoD) return Date.parse(`${isoD}T00:00:00+07:00`) || 0;
    return 0;
  }

  function compareTxVnDesc(a, b) {
    const da = toIsoDate(a && a.date);
    const db = toIsoDate(b && b.date);
    if (da !== db) return db.localeCompare(da);
    const ta = getTxTimestampMs(a);
    const tb = getTxTimestampMs(b);
    if (ta !== tb) return tb - ta;
    return String((b && b.id) || '').localeCompare(String((a && a.id) || ''));
  }

  function formatTxTimeLabel(tx) {
    const rawTs = String((tx && (tx.timestamp || tx.createdAt || tx.created_at)) || '').trim();
    const hm = rawTs.match(/\b(\d{1,2}):(\d{2})\b/);
    const dStr = fmtShortVnDate(toIsoDate(tx && tx.date));
    if (hm && dStr) return `${dStr} ${hm[1].padStart(2,'0')}:${hm[2]}`;
    return dStr || String((tx && tx.date) || '');
  }

  function getTxById(id) {
    const all = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    return all.find((t) => String(t.id) === String(id)) || null;
  }

  function getSimpleMonthData() {
    const p = getPeriodFilter();
    const m = getCurrentMonthNum();
    const activeY = getActiveYear();
    const all = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    const todayStr = getVnTodayStr();
    const todayMs = Date.parse(`${todayStr}T23:59:59+07:00`) || Date.now();
    const monthTxs = all.filter((tx) => {
      if (p === 'ALL') return true;
      if (p === 'TODAY') return toIsoDate(tx.date) === todayStr;
      if (p === 'WEEK') {
        const dIso = toIsoDate(tx.date);
        if (!dIso) return false;
        const dtMs = Date.parse(`${dIso}T12:00:00+07:00`);
        if (isNaN(dtMs)) return false;
        const diff = (todayMs - dtMs) / 86400000;
        return diff >= -0.5 && diff <= 7;
      }
      const ty = getTxYear(tx);
      return getTxMonth(tx) === m && (!ty || ty === activeY);
    });
    const isRef = (tx) => (typeof window.isRefundTx === 'function') ? window.isRefundTx(tx) : /^\[HOÀN:\s*[^\]]+\]/i.test(String((tx && tx.note) || ''));
    const refCat = (tx) => {
      if (typeof window.getRefundTargetCat === 'function') return window.getRefundTargetCat(tx);
      const mCat = String((tx && tx.note) || '').match(/^\[HOÀN:\s*([^\]]+)\]/i);
      return mCat ? mCat[1].trim() : '';
    };
    const mainIn = monthTxs.filter((tx) => isMainIncomeTx(tx) && !isRef(tx));
    const refunds = monthTxs.filter(isRef);
    const exp = monthTxs.filter(isExpenseVisibleInSimple);
    const totalIn = mainIn.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const grossExp = exp.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalRefund = refunds.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalExp = grossExp - totalRefund;

    const canonCatPv = (s) => {
      if (typeof window.getCanonCatKey === 'function') return window.getCanonCatKey(s);
      return String(s || '')
        .replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDFFF])/g, '')
        .replace(/\s*\([^)]*\)/g, '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/\s+/g, ' ')
        .trim();
    };
    const hasLeadingEmoji = (s) => /^[^\p{L}\p{N}\s]/u.test(String(s || '').trim());
    const catMap = {};
    const catLabelMap = {};
    exp.forEach((t) => {
      const raw = String(t.category || 'Chi tiêu khác').trim();
      const k = canonCatPv(raw) || 'chi tieu khac';
      catMap[k] = (catMap[k] || 0) + (Number(t.amount) || 0);
      if (!catLabelMap[k]) {
        catLabelMap[k] = raw;
      } else {
        const cur = catLabelMap[k];
        if (!hasLeadingEmoji(cur) && hasLeadingEmoji(raw)) catLabelMap[k] = raw;
        else if (hasLeadingEmoji(cur) === hasLeadingEmoji(raw) && raw.length > cur.length) catLabelMap[k] = raw;
      }
    });
    refunds.forEach((t) => {
      const target = String(refCat(t) || '').trim();
      const tk = canonCatPv(target);
      if (tk && catMap[tk] !== undefined) {
        catMap[tk] = catMap[tk] - (Number(t.amount) || 0);
      }
    });
    const topCats = Object.entries(catMap)
      .filter(([, v]) => v !== 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, v]) => [catLabelMap[k] || k, v]);

    // Filter recent lists by sdDateFilter (if set) across ALL user's transactions if date picked, else current period
    const baseForRecent = sdDateFilter
      ? all.filter((tx) => toIsoDate(tx.date) === sdDateFilter)
      : monthTxs;

    const recentInAll = baseForRecent.filter((tx) => isMainIncomeTx(tx) && !isRef(tx)).sort(compareTxVnDesc);
    const recentOutAll = baseForRecent.filter(isExpenseVisibleInSimple).sort(compareTxVnDesc);

    const recentInTotal = recentInAll.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const recentOutTotal = recentOutAll.reduce((s, t) => s + (Number(t.amount) || 0), 0);

    const recentIn = sdExpandIn ? recentInAll : recentInAll.slice(0, SD_MINI_LIMIT);
    const recentOut = sdExpandOut ? recentOutAll : recentOutAll.slice(0, SD_MINI_LIMIT);

    const prevM = m === 1 ? 12 : m - 1;
    const prevY = m === 1 ? activeY - 1 : activeY;
    const prevMonthAll = all.filter((tx) => {
      const ty = getTxYear(tx);
      return getTxMonth(tx) === prevM && (!ty || ty === prevY);
    });
    const prevExpGross = prevMonthAll.filter(isExpenseVisibleInSimple).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const prevExpRef = prevMonthAll.filter(isRef).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const prevExp = prevExpGross - prevExpRef;
    return {
      month: m, prevMonth: prevM, totalIn, totalExp, totalRefund, prevExp, remain: totalIn - totalExp,
      topCats, recentIn, recentOut, recentInAllCount: recentInAll.length, recentOutAllCount: recentOutAll.length,
      recentInTotal, recentOutTotal,
    };
  }

  // ---------- STYLES ----------
  function injectStyles() {
    if (document.getElementById('qltc-vault-css')) return;
    const st = document.createElement('style');
    st.id = 'qltc-vault-css';
    st.textContent = `
      /* Prevent hover-to-peek leak on blurred numbers */
      body.privacy-on .money-val:hover {
        filter: blur(6px) !important;
      }

      /* SIMPLE MODE: Hide sensitive sections cleanly */
      html.qltc-simple-mode #view-dashboard > :not(#qltc-simple-dashboard),
      html.qltc-simple-mode .side-nav-item[data-nav="jar365"],
      html.qltc-simple-mode .side-nav-item[data-nav="budget"],
      html.qltc-simple-mode .side-nav-item[data-nav="gmail"],
      html.qltc-simple-mode .mob-nav-item[data-nav="budget"],
      html.qltc-simple-mode #view-assets > .rounded-2xl:has(h3 [data-lucide="landmark"]),
      html.qltc-simple-mode #qltc-assets-card-hide-flag {
        display: none !important;
      }

      /* Fallback hiding for sidebar yearly goal / side income cards via JS class */
      html.qltc-simple-mode .qltc-vault-sensitive,
      html.qltc-simple-mode #tx-summary-totals {
        display: none !important;
      }

      /* Show simple dashboard only in simple mode */
      #qltc-simple-dashboard {
        display: none;
      }
      html.qltc-simple-mode #qltc-simple-dashboard {
        display: block;
      }

      .qltc-sd-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      @media (max-width: 720px) {
        .qltc-sd-grid {
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }
        .qltc-sd-kpi-remain {
          grid-column: 1 / -1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px !important;
        }
        .qltc-sd-kpi {
          padding: 10px 12px !important;
        }
        .qltc-sd-kpi-num {
          font-size: 16px !important;
        }
      }
      .qltc-sd-kpi {
        border-radius: 16px;
        padding: 14px 16px;
        border: 1px solid rgba(148,163,184,0.22);
        background: rgba(15,23,42,0.72);
        color: #f8fafc;
      }
      .qltc-sd-split {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      @media (max-width: 640px) {
        .qltc-sd-split {
          grid-template-columns: 1fr;
        }
      }
      html[data-qltc-theme="light"] .qltc-sd-kpi,
      html[data-qltc-theme="rose"] .qltc-sd-kpi {
        background: #ffffff;
        color: #0f172a;
        border-color: #e2e8f0;
      }
      .qltc-sd-panel {
        border-radius: 18px;
        padding: 16px 18px;
        border: 1px solid rgba(148,163,184,0.22);
        background: rgba(15,23,42,0.68);
        color: #f8fafc;
      }
      html[data-qltc-theme="light"] .qltc-sd-panel,
      html[data-qltc-theme="rose"] .qltc-sd-panel {
        background: #ffffff;
        color: #0f172a;
        border-color: #e2e8f0;
      }
      .qltc-sd-cols {
        display: grid;
        grid-template-columns: 1.1fr 1.4fr;
        gap: 12px;
        margin-top: 12px;
      }
      @media (max-width: 820px) {
        .qltc-sd-cols {
          grid-template-columns: 1fr;
        }
      }
      .qltc-sd-bar-bg {
        height: 7px;
        border-radius: 999px;
        background: rgba(148,163,184,0.2);
        overflow: hidden;
        margin-top: 4px;
      }
      .qltc-sd-bar-fill {
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #10b981, #06b6d4);
      }
      .qltc-vault-discreet-link {
        margin-top: 18px;
        padding: 12px 14px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 12px;
        color: rgba(148,163,184,0.78);
        background: transparent;
        border: 1px dashed rgba(148,163,184,0.22);
        cursor: pointer;
        width: 100%;
        text-align: left;
        transition: opacity .15s ease, border-color .15s ease;
      }
      .qltc-vault-discreet-link:hover {
        border-color: rgba(148,163,184,0.45);
        color: rgba(203,213,225,0.95);
      }
      html[data-qltc-theme="light"] .qltc-vault-discreet-link,
      html[data-qltc-theme="rose"] .qltc-vault-discreet-link {
        color: #64748b;
        border-color: #cbd5e1;
      }
      #qltc-vault-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(2,6,23,0.72);
        backdrop-filter: blur(6px);
        display: none;
        align-items: center;
        justify-content: center;
        z-index: 99999;
        padding: 16px;
      }
      #qltc-vault-modal-backdrop.open {
        display: flex;
      }
      .qltc-vault-modal {
        width: 100%;
        max-width: 390px;
        border-radius: 20px;
        padding: 20px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid rgba(148,163,184,0.28);
        box-shadow: 0 24px 60px rgba(0,0,0,0.55);
      }
      html[data-qltc-theme="light"] .qltc-vault-modal,
      html[data-qltc-theme="rose"] .qltc-vault-modal {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
      }
      .qltc-vault-input {
        width: 100%;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid rgba(148,163,184,0.35);
        background: rgba(30,41,59,0.55);
        color: inherit;
        font-size: 14px;
        outline: none;
        margin-top: 6px;
      }
      html[data-qltc-theme="light"] .qltc-vault-input,
      html[data-qltc-theme="rose"] .qltc-vault-input {
        background: #f8fafc;
      }
      .qltc-vault-btn {
        padding: 10px 14px;
        border-radius: 12px;
        border: none;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        transition: transform .12s ease, opacity .15s ease;
      }
      .qltc-vault-btn:active { transform: scale(0.96); }
      .qltc-vault-full-bar {
        display: none;
        align-items: center;
        justify-content: flex-end;
        gap: 6px;
        padding: 0;
        border: none;
        background: transparent;
        font-size: 11px;
        margin-bottom: 4px;
      }
      .qltc-vault-full-bar {
        display: flex !important;
      }
      html.qltc-simple-mode #qltc-vault-quick-lock,
      html.qltc-simple-mode #qltc-vault-pin-full-btn {
        display: none !important;
      }
      .qltc-vault-full-bar > span { display: none; }
      .qltc-vault-full-bar .qltc-vault-btn {
        padding: 4px 10px;
        font-size: 11px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.38);
        color: #10b981;
      }
    `;
    document.head.appendChild(st);
  }

  // ---------- MARK SENSITIVE SIDEBAR/ASSET BLOCKS ----------
  function markSensitiveBlocks() {
    // Sidebar yearly goal & side income cards
    const side = document.getElementById('sidebar');
    if (side) {
      side.querySelectorAll('div, section').forEach((el) => {
        if (el.children.length > 6) return;
        const txt = (el.textContent || '').trim();
        if (
          (txt.includes('Mục tiêu năm') && txt.includes('TK+ĐT') && el.offsetHeight > 28 && el.offsetHeight < 180) ||
          (txt.includes('Thu nhập tay trái') && el.offsetHeight > 28 && el.offsetHeight < 180)
        ) {
          el.classList.add('qltc-vault-sensitive');
        }
      });
    }

    // "Danh mục tài sản sở hữu" card & sensitive target inputs inside #view-assets
    const assetsView = document.getElementById('view-assets');
    if (assetsView) {
      assetsView.querySelectorAll('h3').forEach((h) => {
        if ((h.textContent || '').includes('Danh mục tài sản sở hữu')) {
          const card = h.closest('.rounded-2xl') || h.parentElement.parentElement;
          if (card) card.classList.add('qltc-vault-sensitive');
        }
      });
      assetsView.querySelectorAll('label').forEach((lbl) => {
        const t = normVi(lbl.textContent || '');
        if (t.includes('muc tieu nam') || t.includes('muc tieu tay trai')) {
          if (lbl.parentElement) lbl.parentElement.classList.add('qltc-vault-sensitive');
        }
      });
    }

    // Top-right quick-add / "Tài sản" references inside #view-transactions stay clean by filtering rows
    filterTransactionsTableForSimple();
  }

  function ensureTxDateFilterBar() {
    const countEl = document.getElementById('tx-summary-count');
    if (!countEl || !countEl.parentNode) return null;
    let bar = document.getElementById('qltc-tx-datebar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qltc-tx-datebar';
      bar.style.cssText = 'margin:8px 0 6px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;';
      countEl.parentNode.insertBefore(bar, countEl);
    }
    const todayStr = getVnTodayStr();
    const yestStr = getVnYesterdayStr();
    const chipStyle = (active) =>
      `padding:5px 10px;border-radius:999px;border:1px solid ${active ? '#10b981' : 'rgba(148,163,184,0.32)'};background:${active ? 'rgba(16,185,129,0.2)' : 'rgba(30,41,59,0.45)'};color:${active ? '#34d399' : 'inherit'};font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;`;

    bar.innerHTML = `
      <span style="opacity:0.75;font-weight:600;">Lọc ngày:</span>
      <button type="button" data-qtx-d="" style="${chipStyle(!txDateFilter)}">Tất cả ngày</button>
      <button type="button" data-qtx-d="${todayStr}" style="${chipStyle(txDateFilter === todayStr)}">Hôm nay (${fmtShortVnDate(todayStr).slice(0,5)})</button>
      <button type="button" data-qtx-d="${yestStr}" style="${chipStyle(txDateFilter === yestStr)}">Hôm qua (${fmtShortVnDate(yestStr).slice(0,5)})</button>
      ${getMode() === 'full' ? `<button type="button" id="qltc-tx-accum-chip" style="padding:5px 10px;border-radius:999px;border:1px solid ${txAccumOnly ? '#a855f7' : 'rgba(168,85,247,0.38)'};background:${txAccumOnly ? 'rgba(168,85,247,0.25)' : 'rgba(168,85,247,0.09)'};color:#c084fc;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">💎 Tích lũy (TK+ĐT)</button>` : ''}
      <input id="qltc-tx-date-input" type="date" value="${esc(txDateFilter)}" style="padding:4px 8px;border-radius:9px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:11.5px;font-weight:600;" />
      ${txDateFilter ? `<button type="button" data-qtx-d="" title="Xóa lọc ngày" style="padding:4px 8px;border-radius:9px;border:1px solid rgba(244,63,94,0.35);background:rgba(244,63,94,0.14);color:#fb7185;font-size:11.5px;font-weight:700;cursor:pointer;">× Xóa</button>` : ''}
      <button type="button" id="qltc-tx-expand-btn" style="display:none;padding:4px 10px;border-radius:999px;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.15);color:#34d399;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;"></button>
      <span id="qltc-tx-day-summary" style="margin-left:auto;font-size:11.5px;font-weight:700;display:inline-flex;flex-wrap:wrap;gap:8px;align-items:center;"></span>
    `;

    bar.querySelectorAll('[data-qtx-d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        txDateFilter = btn.getAttribute('data-qtx-d') || '';
        filterTransactionsTableForSimple();
      });
    });
    const inp = bar.querySelector('#qltc-tx-date-input');
    if (inp) {
      inp.addEventListener('change', (e) => {
        txDateFilter = e.target.value || '';
        filterTransactionsTableForSimple();
      });
    }
    const accumBtn = bar.querySelector('#qltc-tx-accum-chip');
    if (accumBtn) {
      accumBtn.addEventListener('click', () => {
        txAccumOnly = !txAccumOnly;
        filterTransactionsTableForSimple();
      });
    }
    const expandBtn = bar.querySelector('#qltc-tx-expand-btn');
    if (expandBtn) {
      expandBtn.addEventListener('click', () => {
        txExpandAll = !txExpandAll;
        filterTransactionsTableForSimple();
      });
    }
    return bar;
  }

  function filterTransactionsTableForSimple() {
    const isSimple = getMode() === 'simple';
    const bar = ensureTxDateFilterBar();
    const sortContainer = (container) => {
      if (!container) return;
      const items = Array.from(container.children).filter((el) => el.querySelector('select[data-inline-cat]'));
      if (items.length < 2) return;
      items.sort((a, b) => {
        const ida = a.querySelector('select[data-inline-cat]')?.getAttribute('data-inline-cat') || '';
        const idb = b.querySelector('select[data-inline-cat]')?.getAttribute('data-inline-cat') || '';
        return compareTxVnDesc(getTxById(ida), getTxById(idb));
      });
      items.forEach((el) => container.appendChild(el));
    };

    const tbody = document.getElementById('tx-tbody') || document.getElementById('tx-table-body');
    const mobList = document.getElementById('tx-mobile-list');

    // Sort BOTH desktop and mobile lists newest-first (Vietnam real-time)
    sortContainer(tbody);
    sortContainer(mobList);

    let visCount = 0;
    let visInc = 0;
    let visExp = 0;
    let visSave = 0;
    let visInvest = 0;
    const countedIds = new Set();

    const styleRowBadge = (el, tx) => {
      if (!tx || isSimple) return;
      const bucket = getTxBucket(tx);
      const badge = el.querySelector('span.rounded-full');
      if (!badge) return;
      if (bucket === 'saving') {
        const datePart = badge.textContent.includes('•') ? ' • ' + badge.textContent.split('•').slice(1).join('•').trim() : '';
        badge.textContent = 'Tích lũy' + datePart;
        badge.style.background = 'rgba(56,189,248,0.18)';
        badge.style.color = '#38bdf8';
        const amtInp = el.querySelector('input[data-inline-amount]');
        if (amtInp) amtInp.style.color = '#38bdf8';
      } else if (bucket === 'invest') {
        const datePart = badge.textContent.includes('•') ? ' • ' + badge.textContent.split('•').slice(1).join('•').trim() : '';
        badge.textContent = 'Đầu tư' + datePart;
        badge.style.background = 'rgba(168,85,247,0.20)';
        badge.style.color = '#c084fc';
        const amtInp = el.querySelector('input[data-inline-amount]');
        if (amtInp) amtInp.style.color = '#c084fc';
      }
    };

    const applyFilter = (nodes) => {
      let shownInList = 0;
      nodes.forEach((el) => {
        const sel = el.querySelector('select[data-inline-cat]');
        if (!sel) {
          el.style.removeProperty('display');
          return;
        }
        const id = String(sel.getAttribute('data-inline-cat') || '');
        const tx = getTxById(id);

        // Date filter applies in BOTH simple and full mode!
        if (txDateFilter && tx && toIsoDate(tx.date) !== txDateFilter) {
          el.style.display = 'none';
          return;
        }

        // In Simple mode, check the ACTUAL tx category/type — NEVER el.textContent (which contains <option>Tiết kiệm</option>!)
        if (isSimple && tx) {
          if (tx.type === 'expense' && !isExpenseVisibleInSimple(tx)) {
            el.style.display = 'none';
            return;
          }
          const isRefSimple = typeof window.isRefundTx === 'function' ? window.isRefundTx(tx) : /^\[HOÀN:/i.test(String(tx.note || ''));
          if (tx.type === 'income' && !isMainIncomeTx(tx) && !isRefSimple) {
            el.style.display = 'none';
            return;
          }
        }

        const bucket = tx ? getTxBucket(tx) : 'expense';
        if (!isSimple && txAccumOnly && bucket !== 'saving' && bucket !== 'invest') {
          el.style.display = 'none';
          return;
        }

        if (tx && !countedIds.has(id)) {
          countedIds.add(id);
          visCount++;
          const amt = Number(tx.amount) || 0;
          const isRef = typeof window.isRefundTx === 'function' ? window.isRefundTx(tx) : /^\[HOÀN:/i.test(String(tx.note || ''));
          if (bucket === 'income') {
            if (isRef) visExp -= amt;
            else visInc += amt;
          } else if (bucket === 'saving') visSave += amt;
          else if (bucket === 'invest') visInvest += amt;
          else visExp += amt;
        }
        shownInList++;
        if (!txExpandAll && shownInList > TX_LIST_LIMIT) {
          el.style.display = 'none';
          return;
        }
        el.style.removeProperty('display');
        styleRowBadge(el, tx);
      });
    };

    if (tbody) applyFilter(tbody.querySelectorAll('tr'));
    if (mobList) applyFilter(Array.from(mobList.children));

    // Update visible count & live total summary line (in BOTH Simple and Full mode)
    const countEl = document.getElementById('tx-summary-count');
    const expandBtn = (bar || document).querySelector('#qltc-tx-expand-btn');
    if (expandBtn) {
      if (visCount > TX_LIST_LIMIT) {
        expandBtn.style.display = 'inline-block';
        expandBtn.textContent = txExpandAll ? `Rút gọn (${TX_LIST_LIMIT}) ▴` : `Đầy đủ (${visCount}) ▾`;
      } else {
        expandBtn.style.display = 'none';
      }
    }
    if (countEl) {
      const label = txDateFilter ? `Ngày ${fmtShortVnDate(txDateFilter)}` : 'Kỳ hiện tại';
      const shownNow = (!txExpandAll && visCount > TX_LIST_LIMIT) ? TX_LIST_LIMIT : visCount;
      countEl.textContent = shownNow < visCount
        ? `Hiển thị ${shownNow}/${visCount} giao dịch gần nhất (${label})`
        : `Hiển thị ${visCount} giao dịch (${label})`;
    }
    const daySum = (bar || document).querySelector('#qltc-tx-day-summary');
    if (daySum) {
      const visAccum = visSave + visInvest;
      const net = visInc - visExp;
      const netCol = net >= 0 ? '#38bdf8' : '#f59e0b';
      const showPrefix = txDateFilter ? `Tổng ngày ${fmtShortVnDate(txDateFilter)}:` : 'Tổng:';
      const accumPart = !isSimple && (visAccum > 0 || txAccumOnly)
        ? `<span style="opacity:0.45;">•</span>
           <span class="money-val" style="color:#c084fc;" title="Tiết kiệm: ${fmtMoney(visSave)} • Đầu tư: ${fmtMoney(visInvest)}">Tích lũy ${fmtMoney(visAccum)}</span>`
        : '';
      daySum.innerHTML = `
        <span style="opacity:0.78;">${showPrefix}</span>
        <span class="money-val" style="color:#10b981;">Thu +${fmtMoney(visInc)}</span>
        <span style="opacity:0.45;">•</span>
        <span class="money-val" style="color:#fb7185;">Chi tiêu -${fmtMoney(visExp)}</span>
        ${accumPart}
        <span style="opacity:0.45;">•</span>
        <span class="money-val" style="color:${netCol};">Còn ${net >= 0 ? '+' : ''}${fmtMoney(net)}</span>
      `;
    }
  }

  // ---------- SIMPLE DASHBOARD UI ----------
  function ensureSimpleDashboard() {
    const dash = document.getElementById('view-dashboard');
    if (!dash) return;
    let box = document.getElementById('qltc-simple-dashboard');
    if (!box) {
      box = document.createElement('div');
      box.id = 'qltc-simple-dashboard';
      dash.insertBefore(box, dash.firstChild);
    }

    const d = getSimpleMonthData();
    const maxCat = d.topCats.length ? d.topCats[0][1] : 1;

    const catHtml = d.topCats.length
      ? d.topCats
          .map(([name, val]) => {
            const pct = Math.min(100, Math.round((val / maxCat) * 100));
            return `
              <div style="margin-bottom:10px;">
                <div style="display:flex;justify-content:space-between;font-size:12.5px;gap:8px;">
                  <span>${esc(name)}</span>
                  <strong class="money-val">${fmtMoney(val)}</strong>
                </div>
                <div class="qltc-sd-bar-bg"><div class="qltc-sd-bar-fill" style="width:${pct}%;"></div></div>
              </div>`;
          })
          .join('')
      : '<div style="font-size:12.5px;opacity:0.7;">Chưa có chi tiêu nào trong tháng này.</div>';

    const renderMiniList = (arr, isInc) => {
      if (!arr.length) {
        return `<div style="font-size:12px;opacity:0.68;padding:6px 0;">${isInc ? 'Chưa có khoản thu phù hợp.' : 'Chưa có khoản chi phù hợp.'}</div>`;
      }
      const sign = isInc ? '+' : '-';
      const color = isInc ? '#10b981' : '#f43f5e';
      return arr.map((t) => {
        const label = t.note || t.description || t.category || (isInc ? 'Thu nhập chính' : 'Chi tiêu');
        const tsLabel = formatTxTimeLabel(t);
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-size:12px;">
            <div style="min-width:0;">
              <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(label)}</div>
              <div style="font-size:10.5px;opacity:0.65;">${esc(t.category || '')} ${tsLabel ? '• ' + esc(tsLabel) : ''}</div>
            </div>
            <strong class="money-val" style="color:${color};white-space:nowrap;">${sign}${fmtMoney(t.amount)}</strong>
          </div>`;
      }).join('');
    };
    const inListHtml = renderMiniList(d.recentIn, true);
    const outListHtml = renderMiniList(d.recentOut, false);
    const sdToday = getVnTodayStr();
    const sdYest = getVnYesterdayStr();
    const isDarkNow = document.documentElement.classList.contains('dark');
    const sdChip = (active) => isDarkNow
      ? `padding:4px 10px;border-radius:999px;border:1px solid ${active ? '#10b981' : 'rgba(148,163,184,0.38)'};background:${active ? 'rgba(16,185,129,0.24)' : 'rgba(30,41,59,0.72)'};color:${active ? '#34d399' : '#e2e8f0'};font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;`
      : `padding:4px 10px;border-radius:999px;border:1px solid ${active ? '#059669' : '#cbd5e1'};background:${active ? '#d1fae5' : '#f1f5f9'};color:${active ? '#065f46' : '#1e293b'};font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;`;
    const sdNet = d.recentInTotal - d.recentOutTotal;

    box.innerHTML = `


      <div class="qltc-sd-grid">
        <div class="qltc-sd-kpi">
          <div style="font-size:11px;opacity:0.72;font-weight:600;">Thu chính (Lương / KD / BH)</div>
          <div class="money-val qltc-sd-kpi-num" style="font-size:20px;font-weight:800;color:#10b981;margin-top:3px;">${fmtMoney(d.totalIn)}</div>
        </div>
        <div class="qltc-sd-kpi">
          <div style="font-size:11px;opacity:0.72;font-weight:600;">Chi tiêu T${d.month}</div>
          <div class="money-val qltc-sd-kpi-num" style="font-size:20px;font-weight:800;color:#f43f5e;margin-top:3px;">${fmtMoney(d.totalExp)}</div>${d.totalRefund > 0 ? `<div style="font-size:10px;color:#22d3ee;font-weight:700;margin-top:1px;">↩️ Đã trừ hoàn: -${fmtMoney(d.totalRefund)}</div>` : ""}
          <div style="font-size:10.5px;margin-top:2px;opacity:0.85;">${
            d.prevExp > 0
              ? (() => {
                  const pct = Math.round(((d.totalExp - d.prevExp) / d.prevExp) * 100);
                  const col = pct > 0 ? '#fb7185' : '#34d399';
                  const arrow = pct > 0 ? '▲ +' : (pct < 0 ? '▼ ' : '');
                  return `<span style="color:${col};font-weight:700;">${arrow}${pct}%</span> vs T${d.prevMonth}`;
                })()
              : `Chưa có T${d.prevMonth}`
          }</div>
        </div>
        ${d.remain > 0 ? `
        <div class="qltc-sd-kpi qltc-sd-kpi-remain">
          <div style="font-size:11px;opacity:0.72;font-weight:600;">Còn lại trong tháng</div>
          <div class="money-val qltc-sd-kpi-num" style="font-size:20px;font-weight:800;color:#38bdf8;margin-top:2px;">${fmtMoney(d.remain)}</div>
        </div>` : ''}
      </div>

      <div class="qltc-sd-cols">
        <div class="qltc-sd-panel">
          <div style="font-size:13px;font-weight:800;margin-bottom:8px;">Chi tiêu chính tháng ${d.month}</div>
          ${catHtml}
        </div>
        <div class="qltc-sd-panel">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <div style="font-size:13px;font-weight:800;">Ghi chép gần đây (mới nhất → cũ nhất)</div>
            <button id="qltc-sd-more-btn" type="button" style="background:none;border:none;color:#38bdf8;font-size:11.5px;font-weight:700;cursor:pointer;">Xem tất cả →</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px;font-size:11px;">
            <button type="button" data-qsd-d="" style="${sdChip(!sdDateFilter)}">Tất cả</button>
            <button type="button" data-qsd-d="${sdToday}" style="${sdChip(sdDateFilter === sdToday)}">Hôm nay</button>
            <button type="button" data-qsd-d="${sdYest}" style="${sdChip(sdDateFilter === sdYest)}">Hôm qua</button>
            <label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;opacity:0.85;">📅<input id="qltc-sd-date-input" type="date" value="${esc(sdDateFilter)}" style="padding:3px 7px;border-radius:8px;border:1px solid rgba(148,163,184,0.45);font-size:11px;font-weight:600;" /></label>
          </div>
          ${sdDateFilter ? `
            <div style="padding:7px 10px;border-radius:10px;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.28);margin-bottom:8px;font-size:11.5px;font-weight:700;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <span>Tổng ngày ${fmtShortVnDate(sdDateFilter)}:</span>
              <span class="money-val" style="color:#10b981;">Thu +${fmtMoney(d.recentInTotal)}</span>
              <span class="money-val" style="color:#fb7185;">Chi -${fmtMoney(d.recentOutTotal)}</span>
              <span class="money-val" style="color:${sdNet >= 0 ? '#38bdf8' : '#f59e0b'};">Còn ${sdNet >= 0 ? '+' : ''}${fmtMoney(sdNet)}</span>
            </div>
          ` : ''}
          <div class="qltc-sd-split">
            <div style="padding:8px 10px;border-radius:12px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.22);">
              <div class="qltc-sd-in-hdr" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:-8px -10px 8px;padding:9px 11px;border-radius:11px 11px 0 0;background:#047857;border-bottom:1.5px solid #10b981;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="qltc-sd-in-lbl" style="font-size:13px;font-weight:800;color:#ffffff;">➕ Thêm tiền vào (${d.recentInAllCount})</span>
                  ${d.recentInAllCount > SD_MINI_LIMIT ? `<button id="qltc-sd-toggle-in" type="button" style="padding:2px 8px;border-radius:999px;border:1px solid rgba(255,255,255,0.65);background:rgba(0,0,0,0.28);color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;">${sdExpandIn ? 'Rút gọn ▴' : 'Đầy đủ ▾'}</button>` : ''}
                </div>
                <span class="money-val qltc-sd-in-total" style="font-size:15.5px;font-weight:900;color:#fef08a;letter-spacing:0.2px;font-variant-numeric:tabular-nums;white-space:nowrap;">+${fmtMoney(d.recentInTotal)}</span>
              </div>
              ${inListHtml}
            </div>
            <div style="padding:8px 10px;border-radius:12px;background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.22);">
              <div class="qltc-sd-out-hdr" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:-8px -10px 8px;padding:9px 11px;border-radius:11px 11px 0 0;background:#be123c;border-bottom:1.5px solid #fb7185;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span class="qltc-sd-out-lbl" style="font-size:13px;font-weight:800;color:#ffffff;">➖ Bớt tiền ra (${d.recentOutAllCount})</span>
                  ${d.recentOutAllCount > SD_MINI_LIMIT ? `<button id="qltc-sd-toggle-out" type="button" style="padding:2px 8px;border-radius:999px;border:1px solid rgba(255,255,255,0.65);background:rgba(0,0,0,0.28);color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;">${sdExpandOut ? 'Rút gọn ▴' : 'Đầy đủ ▾'}</button>` : ''}
                </div>
                <span class="money-val qltc-sd-out-total" style="font-size:15.5px;font-weight:900;color:#fef08a;letter-spacing:0.2px;font-variant-numeric:tabular-nums;white-space:nowrap;">-${fmtMoney(d.recentOutTotal)}</span>
              </div>
              ${outListHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    const addBtn = box.querySelector('#qltc-sd-add-btn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (typeof window.openTransactionModal === 'function') window.openTransactionModal();
        else {
          const btn = document.getElementById('btn-quick-add-top') || document.getElementById('btn-add-tx');
          if (btn) btn.click();
          else if (typeof window.switchView === 'function') window.switchView('transactions');
        }
      });
    }
    const moreBtn = box.querySelector('#qltc-sd-more-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        if (typeof window.switchView === 'function') window.switchView('transactions');
      });
    }
    const toggleInBtn = box.querySelector('#qltc-sd-toggle-in');
    if (toggleInBtn) {
      toggleInBtn.addEventListener('click', () => { sdExpandIn = !sdExpandIn; ensureSimpleDashboard(); });
    }
    const toggleOutBtn = box.querySelector('#qltc-sd-toggle-out');
    if (toggleOutBtn) {
      toggleOutBtn.addEventListener('click', () => { sdExpandOut = !sdExpandOut; ensureSimpleDashboard(); });
    }
    box.querySelectorAll('[data-qsd-d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sdDateFilter = btn.getAttribute('data-qsd-d') || '';
        ensureSimpleDashboard();
      });
    });
    const sdInp = box.querySelector('#qltc-sd-date-input');
    if (sdInp) {
      sdInp.addEventListener('change', (e) => {
        sdDateFilter = e.target.value || '';
        ensureSimpleDashboard();
      });
    }
  }

  // ---------- QUICK-LOCK BAR IN FULL MODE ----------
  function ensureFullModeBar() {
    const dash = document.getElementById('view-dashboard');
    if (!dash || document.getElementById('qltc-vault-full-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'qltc-vault-full-bar';
    bar.className = 'qltc-vault-full-bar';
    bar.innerHTML = `
      <span>Đang mở <strong>Chế độ đầy đủ</strong> (hiển thị tài sản, tiết kiệm &amp; đầu tư)</span>
      <button id="tc-bell-btn" type="button" class="qltc-vault-btn" title="Nhắc nhở hôm nay" aria-label="Nhắc nhở hôm nay" style="position:relative;display:none;align-items:center;justify-content:center;width:30px;height:28px;padding:0;border-radius:999px;background:rgba(245,158,11,0.16);color:#f59e0b;border:1px solid rgba(245,158,11,0.45);font-size:13px;">🔔<span id="tc-bell-dot" style="position:absolute;top:2px;right:3px;width:7px;height:7px;border-radius:999px;background:#f43f5e;"></span></button>
      <button id="qltc-vault-pin-full-btn" type="button" class="qltc-vault-btn" title="Bấm để khóa Chế độ đầy đủ làm mặc định" aria-label="Khóa hoặc mở khóa Chế độ đầy đủ" style="display:inline-flex;align-items:center;justify-content:center;width:30px;height:28px;padding:0;border-radius:999px;font-size:13px;cursor:pointer;">🔑</button>
      <button id="qltc-vault-quick-lock" type="button" class="qltc-vault-btn" title="Thu gọn về chế độ đơn giản" aria-label="Thu gọn lại" style="padding:4px 9px;font-size:11px;border-radius:999px;background:rgba(15,23,42,0.85);color:#f8fafc;border:1px solid rgba(148,163,184,0.35);">Thu gọn</button>
    `;
    dash.insertBefore(bar, dash.firstChild);

    const isFullLocked = () => {
      const c = loadCfg();
      return !!(c && c.defaultMode === 'full');
    };
    const syncFullLockBtn = () => {
      const lockBtn = bar.querySelector('#qltc-vault-pin-full-btn');
      const foldBtn = bar.querySelector('#qltc-vault-quick-lock');
      const locked = isFullLocked();
      if (lockBtn) {
        lockBtn.textContent = locked ? '🔐' : '🔑';
        lockBtn.title = locked
          ? 'Đang khóa Chế độ đầy đủ (không tự về đơn giản) — bấm để mở khóa'
          : 'Chế độ đầy đủ đang mở khóa (tự về đơn giản sau 2 phút) — bấm để khóa';
        lockBtn.style.background = locked ? 'rgba(16,185,129,0.22)' : 'rgba(15,23,42,0.75)';
        lockBtn.style.border = locked ? '1px solid rgba(16,185,129,0.65)' : '1px solid rgba(148,163,184,0.35)';
      }
      if (foldBtn) {
        foldBtn.style.opacity = locked ? '0.45' : '1';
        foldBtn.title = locked
          ? 'Đang khóa — bấm 🔑/🔐 bên cạnh để mở khóa trước khi thu gọn'
          : 'Thu gọn về chế độ đơn giản';
      }
    };
    window.__syncFullLockBtn = syncFullLockBtn;
    syncFullLockBtn();

    const bellBtn = bar.querySelector('#tc-bell-btn');
    if (bellBtn) {
      bellBtn.addEventListener('click', () => {
        window.__tcCoachOpen = !window.__tcCoachOpen;
        const cb = document.getElementById('daily-coach-banner');
        if (cb) cb.classList.toggle('hidden', !window.__tcCoachOpen);
      });
    }
    const pinBtn = bar.querySelector('#qltc-vault-pin-full-btn');
    if (pinBtn) {
      pinBtn.addEventListener('click', () => {
        const cur = loadCfg() || {};
        const nextLocked = !(cur.defaultMode === 'full');
        cur.defaultMode = nextLocked ? 'full' : 'simple';
        cur.autoLock = !nextLocked;
        saveCfg(cur);
        syncFullLockBtn();
        notify(
          nextLocked
            ? '🔐 Đã khóa Chế độ đầy đủ làm mặc định (không thu gọn & không tự về sau 2 phút).'
            : '🔑 Đã mở khóa — bạn có thể bấm Thu gọn hoặc để tự về đơn giản sau 2 phút.',
          nextLocked ? 'success' : 'info'
        );
      });
    }
    bar.querySelector('#qltc-vault-quick-lock').addEventListener('click', () => {
      if (isFullLocked()) {
        notify('🔐 Đang khóa Chế độ đầy đủ. Bấm nút 🔐 bên cạnh để mở khóa trước khi thu gọn.', 'warn');
        return;
      }
      setMode('simple');
      notify('Đã quay về Chế độ rút gọn.', 'info');
    });
  }

  // ---------- DISCREET ENTRY IN SETTINGS (#view-assets) ----------
  function ensureDiscreetEntry() {
    const viewAssets = document.getElementById('view-assets');
    if (!viewAssets || document.getElementById('qltc-vault-entry-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'qltc-vault-entry-btn';
    btn.type = 'button';
    btn.className = 'qltc-vault-discreet-link';
    btn.innerHTML = `
      <span>Tùy chọn hiển thị nâng cao</span>
      <span id="qltc-vault-entry-state" style="font-size:11px;opacity:0.75;">Rút gọn</span>
    `;
    btn.addEventListener('click', () => openVaultModal('mode'));
    viewAssets.appendChild(btn);
  }

  function applyModeUI() {
    const mode = getMode();
    document.documentElement.classList.toggle('qltc-simple-mode', mode === 'simple');
    const st = document.getElementById('qltc-vault-entry-state');
    if (st) st.textContent = mode === 'full' ? 'Đầy đủ' : 'Rút gọn';
    ensureSimpleDashboard();
    markSensitiveBlocks();
  }

  // ---------- MODAL ----------
  function ensureModal() {
    let bd = document.getElementById('qltc-vault-modal-backdrop');
    if (bd) return bd;
    bd = document.createElement('div');
    bd.id = 'qltc-vault-modal-backdrop';
    bd.innerHTML = `<div class="qltc-vault-modal" id="qltc-vault-modal-body"></div>`;
    bd.addEventListener('click', (e) => {
      if (e.target === bd) closeVaultModal();
    });
    document.body.appendChild(bd);
    return bd;
  }

  function closeVaultModal() {
    const bd = document.getElementById('qltc-vault-modal-backdrop');
    if (bd) bd.classList.remove('open');
  }

  // purpose: 'mode' | 'unhide-eye'
  function openVaultModal(purpose) {
    const bd = ensureModal();
    const body = document.getElementById('qltc-vault-modal-body');
    const configured = hasPassword();
    const mode = getMode();

    if (!configured) {
      // First-time setup
      body.innerHTML = `
        <div style="font-size:16px;font-weight:800;">Thiết lập mật khẩu hiển thị</div>
        <div style="font-size:12px;opacity:0.78;margin-top:4px;line-height:1.5;">
          Dùng để mở <strong>Chế độ đầy đủ</strong> (tài sản, tiết kiệm, đầu tư) và mở lại số tiền khi bấm biểu tượng con mắt. Ẩn số tiền thì không cần mật khẩu.
        </div>
        <label style="display:block;font-size:12px;font-weight:600;margin-top:12px;">Tạo mật khẩu / mã PIN (tối thiểu 4 ký tự)</label>
        <input id="qv-pin1" type="password" class="qltc-vault-input" placeholder="Nhập mã mới..." autocomplete="new-password" />
        <label style="display:block;font-size:12px;font-weight:600;margin-top:10px;">Nhập lại mật khẩu</label>
        <input id="qv-pin2" type="password" class="qltc-vault-input" placeholder="Xác nhận lại..." autocomplete="new-password" />
        <div style="display:flex;gap:8px;margin-top:14px;">
          <button id="qv-cancel" type="button" class="qltc-vault-btn" style="flex:1;background:rgba(148,163,184,0.2);color:inherit;">Hủy</button>
          <button id="qv-save" type="button" class="qltc-vault-btn" style="flex:1.4;background:#10b981;color:#fff;">Lưu &amp; Mở đầy đủ</button>
        </div>
      `;
      body.querySelector('#qv-cancel').addEventListener('click', closeVaultModal);
      body.querySelector('#qv-save').addEventListener('click', async () => {
        const p1 = (body.querySelector('#qv-pin1').value || '').trim();
        const p2 = (body.querySelector('#qv-pin2').value || '').trim();
        if (p1.length < 4) return notify('Mật khẩu cần tối thiểu 4 ký tự.', 'warn');
        if (p1 !== p2) return notify('Hai lần nhập chưa khớp.', 'warn');
        const salt = randomSalt();
        const hash = await hashPin(p1, salt);
        saveCfg({ salt, hash, autoLock: true });
        closeVaultModal();
        if (purpose === 'unhide-eye') {
          revealMoneyNow();
        } else {
          setMode('full');
          openFullModePrefModal();
        }
      });
      bd.classList.add('open');
      setTimeout(() => body.querySelector('#qv-pin1')?.focus(), 60);
      return;
    }

    if (purpose === 'mode' && mode === 'full') {
      // Already in full mode: manage settings
      const autoOn = isAutoLockEnabled();
      body.innerHTML = `
        <div style="font-size:16px;font-weight:800;">Tùy chọn hiển thị nâng cao</div>
        <div style="font-size:12px;opacity:0.78;margin-top:4px;">Bạn đang ở <strong>Chế độ đầy đủ</strong>.</div>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-top:12px;cursor:pointer;">
          <input id="qv-autolock" type="checkbox" ${autoOn ? 'checked' : ''} />
          <span>Tự về Rút gọn sau 2 phút thoát app / đổi tab</span>
        </label>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
          <button id="qv-lock-now" type="button" class="qltc-vault-btn" style="background:#10b981;color:#fff;">Thu gọn ngay (về Chế độ rút gọn)</button>
          <button id="qv-change-pin" type="button" class="qltc-vault-btn" style="background:rgba(56,189,248,0.18);color:#38bdf8;border:1px solid rgba(56,189,248,0.4);">Đổi mật khẩu hiển thị</button>
          <button id="qv-reset-pin" type="button" class="qltc-vault-btn" style="background:rgba(244,63,94,0.14);color:#fb7185;border:1px solid rgba(244,63,94,0.35);">Tắt bảo vệ bằng mật khẩu</button>
          <button id="qv-cancel" type="button" class="qltc-vault-btn" style="background:rgba(148,163,184,0.18);color:inherit;">Đóng</button>
        </div>
      `;
      body.querySelector('#qv-autolock').addEventListener('change', (e) => {
        const c = loadCfg() || {};
        c.autoLock = Boolean(e.target.checked);
        saveCfg(c);
        notify(c.autoLock ? 'Đã bật tự thu gọn sau 2 phút.' : 'Đã tắt tự thu gọn.', 'info');
      });
      body.querySelector('#qv-lock-now').addEventListener('click', () => {
        closeVaultModal();
        setMode('simple');
        notify('Đã quay về Chế độ rút gọn.', 'info');
      });
      body.querySelector('#qv-change-pin').addEventListener('click', () => openChangePinModal());
      body.querySelector('#qv-reset-pin').addEventListener('click', () => openResetPinModal());
      body.querySelector('#qv-cancel').addEventListener('click', closeVaultModal);
      bd.classList.add('open');
      return;
    }

    // Verify password to unlock Full Mode or unhide Eye Icon
    const title = purpose === 'unhide-eye' ? 'Nhập mật khẩu để hiện số tiền' : 'Nhập mật khẩu mở Chế độ đầy đủ';
    const sub = purpose === 'unhide-eye'
      ? 'Số tiền đang bị làm mờ. Bấm con mắt lần nữa để ẩn thì không cần mật khẩu.'
      : 'Vui lòng xác nhận mật khẩu để xem tài sản, tiết kiệm và đầu tư.';

    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;">${title}</div>
      <div style="font-size:12px;opacity:0.78;margin-top:4px;line-height:1.45;">${sub}</div>
      <input id="qv-pin-check" type="password" class="qltc-vault-input" placeholder="Nhập mật khẩu..." autocomplete="current-password" style="margin-top:12px;" />
      <div id="qv-err" style="font-size:12px;color:#fb7185;margin-top:6px;min-height:16px;"></div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button id="qv-cancel" type="button" class="qltc-vault-btn" style="flex:1;background:rgba(148,163,184,0.2);color:inherit;">Hủy</button>
        <button id="qv-ok" type="button" class="qltc-vault-btn" style="flex:1.4;background:#10b981;color:#fff;">Xác nhận</button>
      </div>
    `;
    const inp = body.querySelector('#qv-pin-check');
    const errEl = body.querySelector('#qv-err');
    const submit = async () => {
      const val = (inp.value || '').trim();
      const ok = await verifyPin(val);
      if (!ok) {
        errEl.textContent = 'Mật khẩu chưa đúng.';
        inp.focus();
        inp.select();
        return;
      }
      closeVaultModal();
      if (purpose === 'unhide-eye') {
        revealMoneyNow();
      } else {
        setMode('full');
        openFullModePrefModal();
      }
    };
    body.querySelector('#qv-cancel').addEventListener('click', closeVaultModal);
    body.querySelector('#qv-ok').addEventListener('click', submit);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    bd.classList.add('open');
    setTimeout(() => inp.focus(), 60);
  }

  function openFullModePrefModal() {
    ensureVaultModal();
    const bd = document.getElementById('qltc-vault-modal-bd');
    const body = document.getElementById('qltc-vault-modal-body');
    const c = loadCfg() || {};
    const isFullDef = c.defaultMode === 'full';
    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;">🔓 Đã mở Chế độ đầy đủ</div>
      <div style="font-size:12.5px;opacity:0.8;margin-top:6px;line-height:1.45;">
        Bạn muốn đặt <b>Chế độ đầy đủ</b> làm mặc định mỗi lần mở app, hay tự động trở về <b>Chế độ đơn giản</b> sau 2 phút chạy nền?
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
        <button id="qv-pref-default-full" class="qltc-vault-btn qltc-vault-btn-primary" style="width:100%;padding:10px 12px;text-align:center;">
          ⭐ Đặt Chế độ đầy đủ làm mặc định
        </button>
        <button id="qv-pref-auto-2m" class="qltc-vault-btn qltc-vault-btn-soft" style="width:100%;padding:10px 12px;text-align:center;">
          ⏱️ Sau 2 phút tự về Chế độ đơn giản
        </button>
      </div>
      <div style="font-size:11px;opacity:0.65;margin-top:10px;text-align:center;">
        ${isFullDef ? 'Hiện tại: đang đặt Chế độ đầy đủ làm mặc định. ' : ''}Bạn vẫn luôn có nút <b>🔒 Thu gọn</b> ở góc trên để về Chế độ đơn giản bất kỳ lúc nào.
      </div>
    `;
    body.querySelector('#qv-pref-default-full').addEventListener('click', () => {
      const cur = loadCfg() || {};
      cur.defaultMode = 'full';
      cur.autoLock = false;
      saveCfg(cur);
      if (typeof window.__syncFullLockBtn === 'function') window.__syncFullLockBtn();
      closeVaultModal();
      notify('🔐 Đã khóa Chế độ đầy đủ làm mặc định.', 'success');
    });
    body.querySelector('#qv-pref-auto-2m').addEventListener('click', () => {
      const cur = loadCfg() || {};
      cur.defaultMode = 'simple';
      cur.autoLock = true;
      saveCfg(cur);
      if (typeof window.__syncFullLockBtn === 'function') window.__syncFullLockBtn();
      closeVaultModal();
      notify('🔑 Sẽ tự trở về Chế độ đơn giản sau 2 phút chạy nền.', 'info');
    });
    bd.classList.add('open');
  }

  function openChangePinModal() {
    const body = document.getElementById('qltc-vault-modal-body');
    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;">Đổi mật khẩu hiển thị</div>
      <input id="qv-old" type="password" class="qltc-vault-input" placeholder="Mật khẩu hiện tại" style="margin-top:12px;" />
      <input id="qv-new1" type="password" class="qltc-vault-input" placeholder="Mật khẩu mới (tối thiểu 4 ký tự)" />
      <input id="qv-new2" type="password" class="qltc-vault-input" placeholder="Nhập lại mật khẩu mới" />
      <div id="qv-err" style="font-size:12px;color:#fb7185;margin-top:6px;min-height:16px;"></div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button id="qv-cancel" type="button" class="qltc-vault-btn" style="flex:1;background:rgba(148,163,184,0.2);color:inherit;">Hủy</button>
        <button id="qv-save" type="button" class="qltc-vault-btn" style="flex:1.4;background:#10b981;color:#fff;">Cập nhật</button>
      </div>
    `;
    body.querySelector('#qv-cancel').addEventListener('click', closeVaultModal);
    body.querySelector('#qv-save').addEventListener('click', async () => {
      const err = body.querySelector('#qv-err');
      if (!(await verifyPin((body.querySelector('#qv-old').value || '').trim()))) {
        err.textContent = 'Mật khẩu hiện tại chưa đúng.';
        return;
      }
      const n1 = (body.querySelector('#qv-new1').value || '').trim();
      const n2 = (body.querySelector('#qv-new2').value || '').trim();
      if (n1.length < 4) { err.textContent = 'Mật khẩu mới cần tối thiểu 4 ký tự.'; return; }
      if (n1 !== n2) { err.textContent = 'Hai lần nhập chưa khớp.'; return; }
      const c = loadCfg() || {};
      const salt = randomSalt();
      saveCfg({ salt, hash: await hashPin(n1, salt), autoLock: c.autoLock !== false });
      closeVaultModal();
      notify('Đã đổi mật khẩu hiển thị.', 'success');
    });
  }

  function openResetPinModal() {
    const body = document.getElementById('qltc-vault-modal-body');
    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;">Tắt bảo vệ mật khẩu</div>
      <div style="font-size:12px;opacity:0.78;margin-top:4px;">Nhập mật khẩu hiện tại để tắt yêu cầu mật khẩu khi mở Chế độ đầy đủ hoặc bấm con mắt.</div>
      <input id="qv-old" type="password" class="qltc-vault-input" placeholder="Mật khẩu hiện tại" style="margin-top:12px;" />
      <div id="qv-err" style="font-size:12px;color:#fb7185;margin-top:6px;min-height:16px;"></div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button id="qv-cancel" type="button" class="qltc-vault-btn" style="flex:1;background:rgba(148,163,184,0.2);color:inherit;">Hủy</button>
        <button id="qv-off" type="button" class="qltc-vault-btn" style="flex:1.4;background:#f43f5e;color:#fff;">Tắt bảo vệ</button>
      </div>
    `;
    body.querySelector('#qv-cancel').addEventListener('click', closeVaultModal);
    body.querySelector('#qv-off').addEventListener('click', async () => {
      if (!(await verifyPin((body.querySelector('#qv-old').value || '').trim()))) {
        body.querySelector('#qv-err').textContent = 'Mật khẩu hiện tại chưa đúng.';
        return;
      }
      saveCfg(null);
      closeVaultModal();
      notify('Đã tắt bảo vệ bằng mật khẩu.', 'info');
    });
  }

  // ---------- INTERCEPT EYE ICON (UNHIDE REQUIRES PASSWORD) ----------
  function isPrivacyOn() {
    return document.body.classList.contains('privacy-on') || Boolean(window.appState && window.appState.settings && window.appState.settings.privacyMode);
  }

  function revealMoneyNow() {
    if (window.appState && window.appState.settings) {
      window.appState.settings.privacyMode = false;
    }
    document.body.classList.remove('privacy-on');
    const ico = document.getElementById('privacy-icon-desktop');
    if (ico) ico.setAttribute('data-lucide', 'eye');
    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
    if (typeof window.saveAppState === 'function') {
      try { window.saveAppState(); } catch (_) {}
    }
    notify('Đã hiện số tiền.', 'success');
  }

  function interceptPrivacyControls() {
    ['btn-privacy-desktop', 'btn-privacy-mobile'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.qvBound) return;
      el.dataset.qvBound = '1';
      el.addEventListener('click', (e) => {
        // Only require password when currently HIDDEN and trying to SHOW
        if (getMode() === 'full' && isPrivacyOn() && hasPassword()) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          openVaultModal('unhide-eye');
        }
      }, true);
    });

    if (!window.__qltcVaultKeyBound) {
      window.__qltcVaultKeyBound = true;
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (getMode() === 'full' && isPrivacyOn() && hasPassword()) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            openVaultModal('unhide-eye');
          }
        }
      }, true);
    }
  }

  // ---------- AUTO-LOCK WHEN APP GOES TO BACKGROUND ----------
  function setupAutoLock() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        bgHiddenAt = Date.now();
      } else if (bgHiddenAt && getMode() === 'full' && hasPassword() && isAutoLockEnabled() && !(loadCfg() && loadCfg().defaultMode === 'full')) {
        if (Date.now() - bgHiddenAt >= AUTO_LOCK_MS) {
          setMode('simple');
          notify('Đã tự thu gọn về Chế độ rút gọn để bảo mật.', 'info');
        }
        bgHiddenAt = 0;
      }
    });
  }

  // ---------- HOOK APP RENDERS ----------
  function bindMonthFilterListener() {
    const sel = document.getElementById('select-month') || document.getElementById('global-month-filter') || document.getElementById('global-month-select');
    if (sel && !sel.dataset.qvMonthBound) {
      sel.dataset.qvMonthBound = '1';
      sel.addEventListener('change', () => {
        setTimeout(() => {
          ensureSimpleDashboard();
          filterTransactionsTableForSimple();
        }, 60);
      });
    }
  }

  function hookRenders() {
    bindMonthFilterListener();
    ['renderDashboard', 'renderTransactionsView', 'renderAll'].forEach((fnName) => {
      const orig = window[fnName];
      if (typeof orig === 'function' && !orig.__qvWrapped) {
        const wrapped = function (...args) {
          const r = orig.apply(this, args);
          try {
            if (fnName === 'renderAll' && syncVaultCfgFromCloud()) {
              applyModeUI();
            }
            if (typeof window.__syncFullLockBtn === 'function') window.__syncFullLockBtn();
            ensureSimpleDashboard();
            markSensitiveBlocks();
            interceptPrivacyControls();
          } catch (_) {}
          return r;
        };
        wrapped.__qvWrapped = true;
        window[fnName] = wrapped;
      }
    });
  }

  function init() {
    injectStyles();
    ensureFullModeBar();
    ensureDiscreetEntry();
    applyModeUI();
    interceptPrivacyControls();
    setupAutoLock();
    hookRenders();

    // Refresh after async Supabase load
    setTimeout(() => {
      ensureFullModeBar();
      ensureDiscreetEntry();
      applyModeUI();
      interceptPrivacyControls();
      hookRenders();
    }, 800);
    setTimeout(() => {
      try {
        if (!syncVaultCfgFromCloud()) {
          const raw = localStorage.getItem(VAULT_KEY);
          const local = raw ? JSON.parse(raw) : null;
          if (local && local.hash && local.salt && !getCloudVaultCfg()) {
            const next = Object.assign({}, local, { updatedAt: local.updatedAt || Date.now() });
            localStorage.setItem(VAULT_KEY, JSON.stringify(next));
            pushVaultCfgToCloud(next);
          }
        }
      } catch (_) {}
      applyModeUI();
      if (typeof window.__syncFullLockBtn === 'function') window.__syncFullLockBtn();
      interceptPrivacyControls();
    }, 2000);
  }

  window.QLTC_VAULT = {
    getMode,
    setMode,
    hasPassword,
    openModal: openVaultModal,
    refresh: applyModeUI,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
