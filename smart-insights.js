(function () {
  const RULES_KEY = 'qltc_smart_rules_v1';

  function normVi(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .toLowerCase().trim();
  }
  function fmtShort(n) {
    const v = Math.abs(Number(n) || 0);
    const sign = n < 0 ? '-' : '';
    if (v >= 1e9) return sign + (v / 1e9).toFixed(1).replace('.0', '') + 'tỷ';
    if (v >= 1e6) return sign + (v / 1e6).toFixed(1).replace('.0', '') + 'tr';
    if (v >= 1e3) return sign + Math.round(v / 1e3) + 'k';
    return sign + v + 'đ';
  }
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function isUnclassified(tx) {
    const c = normVi(tx && tx.category);
    return !c || c === 'cpl' || c.includes('chua phan loai') || c.includes('(cpl)') || c === 'khac' || c.startsWith('khac ') || c === 'thu khac' || c === 'chi khac' || c.includes('chua ro');
  }
  function isPrivacyOn() {
    return Boolean(window.appState && window.appState.settings && window.appState.settings.privacyMode);
  }

  /* === 1. TỰ HỌC QUY TẮC PHÂN LOẠI (SMART RULES) === */
  function loadRules() {
    try {
      const fromCloud = window.appState && window.appState.settings && Array.isArray(window.appState.settings.smartRules)
        ? window.appState.settings.smartRules : null;
      if (fromCloud && fromCloud.length) return fromCloud;
      const local = JSON.parse(localStorage.getItem(RULES_KEY) || '[]');
      return Array.isArray(local) ? local : [];
    } catch (_) { return []; }
  }

  function saveRules(rules) {
    try { localStorage.setItem(RULES_KEY, JSON.stringify(rules)); } catch (_) {}
    if (window.appState && window.appState.settings) {
      window.appState.settings.smartRules = rules;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateSettings', { settings: window.appState.settings }, false).catch(() => {});
      }
    }
    updateRecapCard();
  }

  function extractKeyword(note) {
    let raw = String(note || '')
      .replace(/\[.*?\]/g, ' ')
      .replace(/\b(mb|vcb|tcb|bidv|acb|vpbank|tpbank|sacombank|vietinbank|timo|ck|chuyen khoan|thanh toan|gd|ma gd|ref|vnd|d)\b/gi, ' ')
      .replace(/\d{4,}/g, ' ')
      .replace(/[^\p{L}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const parts = raw.split(' ').filter((w) => w.length >= 2);
    if (!parts.length) return '';
    return parts.slice(0, 3).join(' ').trim();
  }

  function learnRule(note, type, category, customKw) {
    const kwRaw = String(customKw || extractKeyword(note) || '').trim();
    const kw = normVi(kwRaw);
    if (kw.length < 3 || !category) return null;
    if (isUnclassified({ category })) return null;
    const rules = loadRules().filter((r) => normVi(r.keyword) !== kw);
    rules.unshift({ keyword: kwRaw, kwNorm: kw, type: type === 'income' ? 'income' : 'expense', category, hits: 0 });
    saveRules(rules.slice(0, 80));
    return kwRaw;
  }

  function matchRule(tx) {
    const rules = loadRules();
    if (!rules.length) return null;
    const hay = normVi(`${tx.note || ''} ${tx.account || ''}`);
    if (!hay) return null;
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.kwNorm && hay.includes(r.kwNorm)) return r;
    }
    return null;
  }

  let _applyingRules = false;
  async function applySmartRulesNow(silent) {
    if (_applyingRules) return 0;
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    const rules = loadRules();
    if (!rules.length || !txs.length) return 0;
    const targets = txs.filter((t) => isUnclassified(t));
    if (!targets.length) return 0;

    _applyingRules = true;
    let applied = 0;
    try {
      for (const tx of targets) {
        const r = matchRule(tx);
        if (!r) continue;
        tx.type = r.type;
        tx.category = r.category;
        r.hits = (Number(r.hits) || 0) + 1;
        applied++;
        if (typeof window.postGasAction === 'function') {
          await window.postGasAction('updateTransaction', { transaction: tx }, false);
        }
      }
      if (applied > 0) {
        saveRules(rules);
        if (typeof window.saveAppState === 'function') window.saveAppState();
        if (typeof window.renderAll === 'function') window.renderAll();
        if (window.QLTC_EDITOR && window.QLTC_EDITOR.refreshBadges) window.QLTC_EDITOR.refreshBadges();
        if (!silent && typeof window.showToast === 'function') {
          window.showToast(`Tự học đã phân loại ${applied} giao dịch!`, 'success');
        }
      }
    } finally {
      _applyingRules = false;
    }
    return applied;
  }

  /* === 2. THẺ TỔNG KẾT THÁNG + 3. CẢNH BÁO NGÂN SÁCH THEO NHỊP NGÀY === */
  function injectStyles() {
    if (document.getElementById('qltc-insights-css')) return;
    const style = document.createElement('style');
    style.id = 'qltc-insights-css';
    style.textContent = `
      #qltc-recap-card {
        border-radius: 16px;
        padding: 12px 14px;
        background: rgba(15, 23, 42, 0.72);
        border: 1px solid rgba(148, 163, 184, 0.2);
        color: #f1f5f9;
        margin-bottom: 8px;
        overflow: visible;
        height: auto;
        box-sizing: border-box;
      }
      html[data-qltc-theme="oled"] #qltc-recap-card { background: #0a0a0a; border-color: rgba(255,255,255,0.14); }
      html[data-qltc-theme="emerald"] #qltc-recap-card { background: rgba(6, 32, 23, 0.85); border-color: rgba(16,185,129,0.24); }
      html[data-qltc-theme="light"] #qltc-recap-card { background: #ffffff; border-color: #e2e8f0; color: #0f172a; }
      html[data-qltc-theme="rose"] #qltc-recap-card { background: #fff9fb; border-color: #fbcfe8; color: #4c0519; }

      .qr-head {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        margin-bottom: 9px;
      }
      .qr-title {
        font-size: 11px; font-weight: 800; letter-spacing: 0.03em; text-transform: uppercase; opacity: 0.72;
      }
      .qr-rules-btn {
        font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.32); background: rgba(148, 163, 184, 0.12);
        color: inherit; cursor: pointer; touch-action: manipulation; outline: none;
      }
      .qr-stats {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
      }
      .qr-stat {
        padding: 8px 10px; border-radius: 12px;
        background: rgba(148, 163, 184, 0.09);
        min-width: 0;
      }
      .qr-s-lbl { font-size: 10.5px; opacity: 0.7; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .qr-s-val { font-size: 13px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .qr-pacing {
        margin-top: 9px; padding: 8px 11px; border-radius: 10px;
        font-size: 11.5px; font-weight: 600; line-height: 1.45;
        white-space: normal; word-break: break-word; overflow-wrap: anywhere;
        height: auto; max-width: 100%; box-sizing: border-box;
      }
      @media (max-width: 520px) {
        .qr-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
        .qr-stat { padding: 7px 8px; }
        .qr-s-val { font-size: 12px; white-space: normal; }
      }
      .qr-pacing.ok { background: rgba(16, 185, 129, 0.13); color: #10b981; }
      .qr-pacing.warn { background: rgba(245, 158, 11, 0.16); color: #d97706; }
      .qr-pacing.over { background: rgba(244, 63, 94, 0.16); color: #e11d48; }
      html.dark .qr-pacing.warn { color: #fbbf24; }
      html.dark .qr-pacing.over { color: #fb7185; }

      /* Modal quản lý quy tắc tự nhớ */
      #qltc-rules-modal {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        width: 100vw; height: 100dvh; z-index: 99999;
        background: rgba(2, 6, 23, 0.78);
        display: none; align-items: center; justify-content: center;
        padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
        box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif;
      }
      .qrm-card {
        width: 100%; max-width: min(460px, calc(100vw - 24px)); max-height: 82dvh;
        display: flex; flex-direction: column; overflow: hidden;
        background: #0b1622; color: #f8fafc; border: 1px solid #334155;
        border-radius: 18px; box-shadow: 0 24px 64px rgba(0,0,0,0.65);
      }
      html[data-qltc-theme="light"] .qrm-card { background: #ffffff; color: #0f172a; border-color: #cbd5e1; }
      html[data-qltc-theme="rose"] .qrm-card { background: #ffffff; color: #4c0519; border-color: #f9a8d4; }
      .qrm-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid rgba(148,163,184,0.22); }
      .qrm-body { overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 12px 16px; flex: 1; font-size: 12.5px; }
      .qrm-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 9px 11px; border-radius: 11px; margin-bottom: 7px;
        background: rgba(148,163,184,0.1); border: 1px solid rgba(148,163,184,0.2);
      }
      .qrm-btn {
        padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent; color: inherit; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function mountRecapCard() {
    const dash = document.getElementById('view-dashboard');
    if (!dash || document.getElementById('qltc-recap-card')) return;
    const hero = document.getElementById('qltc-hero-card');
    const card = document.createElement('div');
    card.id = 'qltc-recap-card';
    card.innerHTML = `
      <div class="qr-head">
        <span id="qr-title" class="qr-title">Tổng kết tháng</span>
        <button id="qr-rules-btn" type="button" class="qr-rules-btn">🧠 Quy tắc (0)</button>
      </div>
      <div class="qr-stats">
        <div class="qr-stat">
          <div class="qr-s-lbl">Tiết kiệm</div>
          <div id="qr-save-val" class="qr-s-val">0%</div>
        </div>
        <div class="qr-stat">
          <div class="qr-s-lbl">Chi nhiều nhất</div>
          <div id="qr-top-val" class="qr-s-val">—</div>
        </div>
        <div class="qr-stat">
          <div class="qr-s-lbl">So tháng trước</div>
          <div id="qr-delta-val" class="qr-s-val">—</div>
        </div>
      </div>
      <div id="qr-pacing" class="qr-pacing ok">✓ Đang cập nhật nhịp chi tiêu...</div>
    `;
    if (hero && hero.parentNode) hero.insertAdjacentElement('afterend', card);
    else dash.insertBefore(card, dash.firstElementChild);

    card.querySelector('#qr-rules-btn').addEventListener('click', openRulesModal);
  }

  function computePacing(monthTx, m, y, totalInc) {
    const now = new Date();
    const isCurrentMonth = (now.getMonth() + 1 === m && now.getFullYear() === y);
    const daysInMonth = new Date(y, m, 0).getDate();
    const dayNow = isCurrentMonth ? now.getDate() : daysInMonth;
    const dayPct = Math.round((dayNow / daysInMonth) * 100);

    // 1. Check category budgets first (if user configured any)
    const budgets = (window.appState && window.appState.categoryBudgets) || {};
    let worst = null;
    Object.keys(budgets).forEach((cat) => {
      const limit = Number(budgets[cat]) || 0;
      if (limit <= 0) return;
      const canonB = (s) => (typeof window.getCanonCatKey === 'function')
        ? window.getCanonCatKey(s)
        : normVi(String(s || '').replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDFFF])/g, '').replace(/\s*\([^)]*\)/g, '').trim()).replace(/\s+/g, ' ').trim();
      const base = canonB(cat);
      const isRefB = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : false);
      const refCatB = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
      const spent = monthTx.reduce((s, t) => {
        if (isRefB(t)) return (base && canonB(refCatB(t)) === base) ? s - (Number(t.amount) || 0) : s;
        if (t.type !== 'income' && base && canonB(t.category) === base) return s + (Number(t.amount) || 0);
        return s;
      }, 0);
      if (spent < 100000) return;
      const pct = Math.round((spent / limit) * 100);
      const diff = pct - dayPct;
      if (!worst || diff > worst.diff) worst = { label: cat.replace(/\(.*?\)/g, '').trim(), pct, diff, dayNow, daysInMonth, dayPct };
    });

    // 1a. Time-aware alert for any category OVER 100% or spending too fast for remaining days of month
    const remDays = Math.max(1, daysInMonth - dayNow + 1);
    let overCat = null;
    let warnCat = null;
    Object.keys(budgets).forEach((cat) => {
      const limit = Number(budgets[cat]) || 0;
      if (limit <= 0) return;
      const canonB2 = (s) => (typeof window.getCanonCatKey === 'function')
        ? window.getCanonCatKey(s)
        : normVi(String(s || '').replace(/([\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDFFF])/g, '').replace(/\s*\([^)]*\)/g, '').trim()).replace(/\s+/g, ' ').trim();
      const base = canonB2(cat);
      if (!base) return;
      const isRefB2 = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : false);
      const refCatB2 = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
      const spent = monthTx.reduce((s, t) => {
        if (isRefB2(t)) return (canonB2(refCatB2(t)) === base) ? s - (Number(t.amount) || 0) : s;
        if (t.type !== 'income' && canonB2(t.category) === base) return s + (Number(t.amount) || 0);
        return s;
      }, 0);
      if (spent <= 0) return;
      const pct = Math.round((spent / limit) * 100);
      const paceDiff = pct - dayPct;
      const dailyAllow = spent < limit ? Math.round((limit - spent) / remDays) : 0;
      const label = cat.replace(/\(.*?\)/g, '').trim();
      if (spent > limit) {
        if (!overCat || (spent - limit) > overCat.overAmt) overCat = { label, pct, overAmt: spent - limit };
      } else if ((paceDiff >= 20 && pct >= 50) || (pct >= 90 && remDays >= 3)) {
        if (!warnCat || paceDiff > warnCat.paceDiff) warnCat = { label, pct, paceDiff, dailyAllow, remain: limit - spent };
      }
    });
    if (overCat) {
      return {
        cls: 'over',
        text: `🚨 Vượt giới hạn "${overCat.label}": đã dùng ${overCat.pct}% (vượt ${overCat.overAmt.toLocaleString('vi-VN')} ₫).`
      };
    }
    if (warnCat) {
      return {
        cls: 'warn',
        text: `⚠️ "${warnCat.label}" chi nhanh: ${warnCat.pct}% trần / qua ${dayPct}% tháng (còn ${remDays} ngày → ~${warnCat.dailyAllow.toLocaleString('vi-VN')} ₫/ng).`
      };
    }

    if (worst && worst.diff >= 15) {
      const cls = worst.pct >= 95 ? 'over' : 'warn';
      return {
        cls,
        text: `⚡ Nhịp chi ${worst.label}: đã dùng ${worst.pct}% ngân sách (ngày ${worst.dayNow}/${worst.daysInMonth} — nhanh hơn nhịp ${worst.diff}%).`
      };
    }

    // 2. Fallback: overall living expense vs target % of income
    const limitPct = Number((window.appState && window.appState.settings && window.appState.settings.expenseLimitPct) || 60);
    const isExclPersonalCap = (cat) => {
      const c = String(cat || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
      return (
        c.includes('tiet kiem') || c === 'tk' || c.includes('(tk)') ||
        c.includes('dau tu') || c === 'dtu' || c.includes('(dtu)') ||
        c.includes('bieu bo me') || c === 'bm' || c.includes('(bm)') ||
        c.includes('cong tac phi') || c === 'ctp' || c.includes('(ctp)')
      );
    };
    const isRefSi = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : false);
    const refCatSi = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
    const totalExpGross = monthTx.filter((t) => t.type !== 'income' && !isExclPersonalCap(t.category)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalExpRef = monthTx.filter((t) => isRefSi(t) && !isExclPersonalCap(refCatSi(t))).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalExp = totalExpGross - totalExpRef;
    if (totalInc > 0) {
      const cap = (totalInc * limitPct) / 100;
      const capPct = Math.round((totalExp / cap) * 100);
      const diff = capPct - dayPct;
      if (diff >= 15 && totalExp >= 200000) {
        return {
          cls: capPct >= 95 ? 'over' : 'warn',
          text: `⚡ Chi cá nhân đã chạm ${capPct}% trần (${limitPct}% thu, trừ BM/TK/ĐT/CTP) dù mới qua ${dayPct}% tháng (ngày ${dayNow}/${daysInMonth}).`
        };
      }
      return {
        cls: 'ok',
        text: `✓ Nhịp chi ổn định: đã dùng ${capPct}% trần (qua ${dayPct}% tháng — ngày ${dayNow}/${daysInMonth}).`
      };
    }
    return {
      cls: 'ok',
      text: `✓ Đã qua ${dayPct}% tháng (${dayNow}/${daysInMonth}). Ghi thêm Thu nhập hoặc hạn mức để bật cảnh báo nhịp.`
    };
  }

  function updateRecapCard() {
    const card = document.getElementById('qltc-recap-card');
    if (!card) return;
    const rules = loadRules();
    const rb = document.getElementById('qr-rules-btn');
    if (rb) rb.textContent = `🧠 Quy tắc (${rules.length})`;

    const now = new Date();
    const sel = document.getElementById('select-month') || document.getElementById('global-month-filter') || document.getElementById('global-month-select');
    const m = sel && Number(sel.value) ? Number(sel.value) : (now.getMonth() + 1);
    const y = (window.appState && window.appState.settings && Number(window.appState.settings.year)) || now.getFullYear();
    const title = document.getElementById('qr-title');
    if (title) title.textContent = `Tổng kết tháng ${m}/${y}`;

    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    const curPrefix = `${y}-${String(m).padStart(2, '0')}`;
    const prevDate = new Date(y, m - 2, 1);
    const prevPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const monthTx = txs.filter((t) => String(t.date || '').startsWith(curPrefix));
    const prevTx = txs.filter((t) => String(t.date || '').startsWith(prevPrefix));

    const isRefSi2 = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : false);
    const inc = monthTx.filter((t) => t.type === 'income' && !isRefSi2(t)).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expGross = monthTx.filter((t) => t.type !== 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expRef = monthTx.filter(isRefSi2).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const exp = expGross - expRef;
    const prevExpGross = prevTx.filter((t) => t.type !== 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const prevExpRef = prevTx.filter(isRefSi2).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const prevExp = prevExpGross - prevExpRef;

    const priv = isPrivacyOn();
    const saveEl = document.getElementById('qr-save-val');
    if (saveEl) {
      if (priv) saveEl.textContent = '••%';
      else if (inc > 0) {
        const rate = Math.round(((inc - exp) / inc) * 100);
        saveEl.textContent = `${rate}%`;
        saveEl.style.color = rate >= 20 ? '#10b981' : (rate >= 0 ? '#f59e0b' : '#f43f5e');
      } else {
        saveEl.textContent = '—';
        saveEl.style.color = 'inherit';
      }
    }

    const canonCatSi = (s) => {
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
    const isRefSi = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : /^\[HOÀN:\s*[^\]]+\]/i.test(String((t && t.note) || '')));
    const refCatSi = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
    const byCat = {};
    const byCatLabel = {};
    const hasEm = (s) => /^[^\p{L}\p{N}\s]/u.test(String(s || '').trim());
    monthTx.forEach((t) => {
      if (isRefSi(t)) {
        const target = refCatSi(t);
        const tk = canonCatSi(target);
        if (tk) byCat[tk] = (byCat[tk] || 0) - (Number(t.amount) || 0);
      } else if (t.type !== 'income') {
        const disp = String(t.category || 'Chưa phân loại').replace(/\(.*?\)/g, '').trim() || 'Khác';
        const k = canonCatSi(disp) || 'khac';
        byCat[k] = (byCat[k] || 0) + (Number(t.amount) || 0);
        if (!byCatLabel[k] || (!hasEm(byCatLabel[k]) && hasEm(disp))) byCatLabel[k] = disp;
      }
    });
    const topEntry = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0];
    const topEl = document.getElementById('qr-top-val');
    if (topEl) {
      topEl.textContent = priv ? '••••' : (topEntry ? `${byCatLabel[topEntry[0]] || topEntry[0]} (${fmtShort(topEntry[1])})` : 'Chưa chi');
    }

    const deltaEl = document.getElementById('qr-delta-val');
    if (deltaEl) {
      if (priv) { deltaEl.textContent = '••%'; deltaEl.style.color = 'inherit'; }
      else if (prevExp > 0) {
        const pct = Math.round(((exp - prevExp) / prevExp) * 100);
        deltaEl.textContent = pct > 0 ? `▲ +${pct}%` : (pct < 0 ? `▼ ${pct}%` : '0%');
        deltaEl.style.color = pct > 0 ? '#f43f5e' : '#10b981';
      } else {
        deltaEl.textContent = `Chưa có T${prevDate.getMonth() + 1}`;
        deltaEl.style.color = 'inherit';
      }
    }

    const pacingEl = document.getElementById('qr-pacing');
    if (pacingEl) {
      if (priv) {
        pacingEl.className = 'qr-pacing ok';
        pacingEl.textContent = 'Đã ẩn số liệu (chế độ riêng tư).';
      } else {
        const p = computePacing(monthTx, m, y, inc);
        pacingEl.className = `qr-pacing ${p.cls}`;
        pacingEl.textContent = p.text;
      }
    }
  }

  /* === MODAL QUẢN LÝ QUY TẮC TỰ NHỚ === */
  function buildRulesModal() {
    if (document.getElementById('qltc-rules-modal')) return;
    const bd = document.createElement('div');
    bd.id = 'qltc-rules-modal';
    bd.innerHTML = `
      <div class="qrm-card">
        <div class="qrm-head">
          <div style="font-size:15px;font-weight:800;">🧠 Quy tắc tự học phân loại</div>
          <button id="qrm-close" type="button" class="qrm-btn">Đóng ×</button>
        </div>
        <div style="padding:10px 16px 0;font-size:11.5px;opacity:0.8;line-height:1.45;">
          Mỗi khi bạn sửa mục chưa phân loại và giữ tích <strong>"Tự nhớ cho lần sau"</strong>, app sẽ lưu từ khóa tại đây để tự phân loại các giao dịch Gmail tiếp theo.
        </div>
        <div id="qrm-body" class="qrm-body"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:8px 16px 14px;border-top:1px solid rgba(148,163,184,0.16);">
          <button id="qrm-apply" type="button" class="qrm-btn" style="background:#0d9488;color:#fff;border-color:transparent;">Áp dụng ngay</button>
        </div>
      </div>
    `;
    document.body.appendChild(bd);
    bd.querySelector('#qrm-close').addEventListener('click', () => { bd.style.display = 'none'; document.body.style.overflow = ''; });
    bd.addEventListener('click', (e) => { if (e.target === bd) { bd.style.display = 'none'; document.body.style.overflow = ''; } });
    bd.querySelector('#qrm-apply').addEventListener('click', async () => {
      const n = await applySmartRulesNow(false);
      if (!n && typeof window.showToast === 'function') window.showToast('Không có giao dịch chưa phân loại nào khớp quy tắc.', 'info');
      renderRulesList();
    });
  }

  function renderRulesList() {
    const body = document.getElementById('qrm-body');
    if (!body) return;
    const rules = loadRules();
    if (!rules.length) {
      body.innerHTML = `<div style="text-align:center;padding:24px 8px;opacity:0.75;">Chưa có quy tắc nào. Khi bạn sửa 1 khoản chưa phân loại và giữ tích <strong>Tự nhớ cho lần sau</strong>, quy tắc sẽ xuất hiện ở đây.</div>`;
      return;
    }
    body.innerHTML = rules.map((r, i) => `
      <div class="qrm-row">
        <div style="min-width:0;">
          <div style="font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">"${esc(r.keyword)}" → ${esc(r.category)}</div>
          <div style="font-size:11px;opacity:0.72;">${r.type === 'income' ? 'Thu nhập' : 'Chi tiêu'} • Đã tự áp dụng ${Number(r.hits) || 0} lần</div>
        </div>
        <button type="button" class="qrm-btn" data-del-rule="${i}">Xóa</button>
      </div>
    `).join('');
    body.querySelectorAll('[data-del-rule]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.getAttribute('data-del-rule'));
        const cur = loadRules();
        cur.splice(idx, 1);
        saveRules(cur);
        renderRulesList();
      });
    });
  }

  function openRulesModal() {
    buildRulesModal();
    renderRulesList();
    document.getElementById('qltc-rules-modal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function init() {
    injectStyles();
    mountRecapCard();
    buildRulesModal();
    updateRecapCard();
    setTimeout(() => applySmartRulesNow(true), 1200);
    if (typeof window.renderAll === 'function' && !window._qltcInsightsHooked) {
      window._qltcInsightsHooked = true;
      const origRA = window.renderAll;
      window.renderAll = function () {
        const r = origRA.apply(this, arguments);
        setTimeout(() => { updateRecapCard(); }, 70);
        return r;
      };
    }
    setInterval(updateRecapCard, 3000);
  }

  window.QLTC_RULES = {
    learn: learnRule,
    applyNow: applySmartRulesNow,
    openModal: openRulesModal,
    extractKeyword: extractKeyword,
    count: () => loadRules().length
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
