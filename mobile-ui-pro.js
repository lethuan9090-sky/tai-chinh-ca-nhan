(function () {
  function fmtVnd(n) {
    return Math.round(Number(n) || 0).toLocaleString('vi-VN') + ' ₫';
  }
  function fmtShort(n) {
    const v = Math.abs(Number(n) || 0);
    const sign = n < 0 ? '-' : '';
    if (v >= 1e9) return sign + (v / 1e9).toFixed(1).replace('.0', '') + 'tỷ';
    if (v >= 1e6) return sign + (v / 1e6).toFixed(1).replace('.0', '') + 'tr';
    if (v >= 1e3) return sign + Math.round(v / 1e3) + 'k';
    return sign + v + 'đ';
  }

  function injectStyles() {
    if (document.getElementById('qltc-ui-pro-css')) return;
    const style = document.createElement('style');
    style.id = 'qltc-ui-pro-css';
    style.textContent = `
      /* === THẺ HERO SỐ DƯ TỐI GIẢN (GỌN TRÊN MÁY TÍNH, 4 NÚT TRÒN TRÊN ĐIỆN THOẠI) === */
      #qltc-hero-card {
        border-radius: 18px;
        padding: 15px 16px 13px;
        background: linear-gradient(145deg, rgba(15, 28, 42, 0.96), rgba(9, 19, 30, 0.98));
        border: 1px solid rgba(45, 212, 191, 0.22);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
        color: #f8fafc;
        margin-bottom: 8px;
      }
      html[data-qltc-theme="oled"] #qltc-hero-card {
        background: #0a0a0a; border-color: rgba(255,255,255,0.16);
      }
      html[data-qltc-theme="emerald"] #qltc-hero-card {
        background: linear-gradient(145deg, #072219, #051711); border-color: rgba(16,185,129,0.28);
      }
      html[data-qltc-theme="light"] #qltc-hero-card {
        background: #ffffff; border-color: #e2e8f0; color: #0f172a;
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
      }
      html[data-qltc-theme="rose"] #qltc-hero-card {
        background: linear-gradient(145deg, #fff5f8, #ffffff);
        border-color: #fbcfe8; color: #4c0519;
        box-shadow: 0 4px 16px rgba(225, 29, 72, 0.08);
      }

      .qh-grid {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-areas:
          "net nw"
          "bar bar"
          "act act";
        gap: 10px 12px;
        align-items: center;
      }
      .qh-net-box { grid-area: net; min-width: 0; }
      .qh-nw-box  { grid-area: nw; text-align: right; flex-shrink: 0; }
      .qh-bar-wrap { grid-area: bar; min-width: 0; }
      .qh-actions {
        grid-area: act;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        padding-top: 4px;
      }

      /* Máy tính: dải ngang mảnh 1 hàng, ẩn 4 nút tròn trùng lặp */
      @media (min-width: 768px) {
        #qltc-hero-card { padding: 13px 20px; }
        .qh-grid {
          grid-template-columns: minmax(180px, auto) 1fr minmax(130px, auto);
          grid-template-areas: "net bar nw";
          gap: 24px;
        }
        .qh-actions { display: none !important; }
      }

      .qh-label {
        font-size: 11px; font-weight: 700; letter-spacing: 0.03em; text-transform: uppercase;
        opacity: 0.72;
      }
      .qh-balance {
        font-size: clamp(24px, 6.5vw, 30px);
        font-weight: 800; line-height: 1.15; margin-top: 2px;
        font-variant-numeric: tabular-nums;
      }
      .qh-nw-val {
        font-size: 15px; font-weight: 800; margin-top: 2px;
        font-variant-numeric: tabular-nums; opacity: 0.94;
      }

      /* Thu • Chi • % nằm liền nhau trên 1 dòng gọn */
      .qh-bar-meta {
        display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px;
        font-size: 12px; font-weight: 700; margin-bottom: 6px;
        font-variant-numeric: tabular-nums;
      }
      .qh-dot { opacity: 0.4; font-weight: 400; }
      .qh-pct { opacity: 0.78; font-weight: 700; font-size: 11.5px; }
      .qh-bar-track {
        height: 7px; border-radius: 999px; overflow: hidden;
        background: rgba(148, 163, 184, 0.2);
      }
      .qh-bar-fill {
        height: 100%; border-radius: 999px; width: 0%;
        background: linear-gradient(90deg, #10b981, #14b8a6);
        transition: width 0.35s ease;
      }
      .qh-bar-fill.warn { background: linear-gradient(90deg, #f59e0b, #fb7185); }
      .qh-bar-fill.over { background: linear-gradient(90deg, #f43f5e, #e11d48); }

      /* 4 nút tròn trên điện thoại — bỏ viền focus trắng thô */
      .qh-act {
        display: flex; flex-direction: column; align-items: center; gap: 5px;
        background: transparent; border: none; color: inherit; cursor: pointer;
        padding: 4px 2px; border-radius: 12px; touch-action: manipulation;
        outline: none !important; box-shadow: none !important;
        -webkit-tap-highlight-color: transparent;
        transition: transform 0.12s ease;
      }
      .qh-act:active { transform: scale(0.93); }
      .qh-act:focus-visible .qh-act-ico { box-shadow: 0 0 0 2px rgba(45, 212, 191, 0.7); }
      .qh-act-ico {
        width: 44px; height: 44px; border-radius: 999px;
        display: flex; align-items: center; justify-content: center;
        font-size: 18px; font-weight: 800;
        background: rgba(148, 163, 184, 0.15);
        border: 1px solid rgba(148, 163, 184, 0.25);
        transition: box-shadow 0.15s ease;
      }
      .qh-act.primary .qh-act-ico {
        background: linear-gradient(135deg, #10b981, #0d9488);
        color: #ffffff; border-color: transparent;
        box-shadow: 0 6px 16px rgba(16, 185, 129, 0.32);
      }
      html[data-qltc-theme="rose"] .qh-act.primary .qh-act-ico {
        background: linear-gradient(135deg, #f43f5e, #e11d48);
        box-shadow: 0 6px 16px rgba(225, 29, 72, 0.28);
      }
      html[data-qltc-theme="light"] .qh-act-ico {
        background: #f1f5f9; border-color: #e2e8f0;
      }
      html[data-qltc-theme="rose"] .qh-act-ico {
        background: #fce7f3; border-color: #fbcfe8; color: #9f1239;
      }
      .qh-act-lbl {
        font-size: 11px; font-weight: 700; opacity: 0.88; white-space: nowrap;
      }

      /* Hàng chip chọn nhanh số tiền (20k - 1tr) */
      #qltc-amt-chips {
        display: flex; flex-wrap: nowrap; overflow-x: auto; gap: 6px;
        margin-top: 7px; padding-bottom: 2px;
        -webkit-overflow-scrolling: touch; scrollbar-width: none;
      }
      #qltc-amt-chips::-webkit-scrollbar { display: none; }
      .qa-chip {
        flex-shrink: 0; padding: 5px 10px; border-radius: 999px;
        font-size: 11.5px; font-weight: 700; cursor: pointer;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(148, 163, 184, 0.12);
        color: inherit; touch-action: manipulation; outline: none;
        transition: transform 0.1s ease, background 0.12s ease;
      }
      .qa-chip:active { transform: scale(0.94); background: rgba(16, 185, 129, 0.25); }
      html[data-qltc-theme="rose"] .qa-chip:active { background: rgba(244, 63, 94, 0.2); }



      /* === PHẢN HỒI CHẠM / CLICK TOÀN CỤC (NHÚN NHẸ, KHÔNG VIỀN TRẮNG THÔ) === */
      button, [role="button"], .mbox-btn, .fold-chip, .qa-chip, .qe-tab, .qe-btn, .qrc-btn, .qrc-pay-btn, .qrm-btn, .stat-card[onclick] {
        -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
        transition: transform 0.1s ease, opacity 0.1s ease, background-color 0.15s ease, filter 0.15s ease !important;
      }
      button:active, [role="button"]:active, .mbox-btn:active, .fold-chip:active, .qa-chip:active, .qe-tab:active, .qe-btn:active, .qrc-btn:active, .qrc-pay-btn:active, .qrm-btn:active, .stat-card[onclick]:active {
        transform: scale(0.96) !important;
        opacity: 0.86 !important;
      }
      button:focus, [role="button"]:focus { outline: none !important; }
      button:focus-visible, [role="button"]:focus-visible {
        box-shadow: 0 0 0 2px rgba(45, 212, 191, 0.55) !important;
      }
      html[data-qltc-theme="rose"] button:focus-visible,
      html[data-qltc-theme="rose"] [role="button"]:focus-visible {
        box-shadow: 0 0 0 2px rgba(225, 29, 72, 0.45) !important;
      }
      @media (hover: hover) {
        button:hover:not(:disabled), [role="button"]:hover {
          filter: brightness(1.07);
        }
      }

      /* === CHỐNG LẶP LẠI NÚT CHỨC NĂNG (1 TÍNH NĂNG = 1 CHỖ BẤM RÕ RÀNG) === */
      /* Bỏ nút Quét Gmail cũ trên thanh tiêu đề (đã có trên Hero ở ĐT & trong Menu ☰ có ⚙️ ở MT) */
      #btn-scan-gmail-top { display: none !important; }
      /* Bỏ viền focus trắng thô trên toàn bộ nút nhanh */
      #qltc-hero-card button:focus, #ml-quick-bar button:focus, .fold-chip:focus, .mbox-btn:focus {
        outline: none !important;
      }
      /* Điện thoại: ẩn hàng nút nhanh cũ (trùng với 4 nút tròn trên Hero) */
      @media (max-width: 767px) {
        #ml-quick-bar { display: none !important; }
      }
      /* Máy tính: ẩn dòng trùng "Ghi nhanh" nếu cần, giữ thẻ Hero mảnh 1 dòng không lặp nút */

      /* Tăng khoảng thở, làm dịu mắt trên điện thoại */
      @media (max-width: 767px) {
        .stat-card { border-radius: 16px !important; box-shadow: none !important; }
        #dash-recent-list > div, #tx-mobile-list > div {
          padding-top: 11px !important; padding-bottom: 11px !important;
          border-radius: 14px !important;
        }
        /* Giấu hàng nút nhanh cũ trên mobile vì Hero card đã có 4 nút tròn siêu gọn */
        #ml-quick-bar { display: none !important; }
      }

      @keyframes qltc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes qltc-tap-pulse {
        0% { transform: scale(0.93); }
        50% { transform: scale(1.03); }
        100% { transform: scale(1); }
      }
      .qltc-spin { display: inline-block; animation: qltc-spin 0.9s linear infinite; }
      .qh-act.is-pulse { animation: qltc-tap-pulse 0.28s ease; }
      .qh-act.is-loading {
        background: rgba(245, 158, 11, 0.22) !important;
        border-color: #f59e0b !important;
        color: #fbbf24 !important;
      }
      .qh-act.is-loading .qh-act-ico {
        display: inline-block;
        animation: qltc-spin 0.9s linear infinite;
      }
      .qh-act.is-done {
        background: rgba(16, 185, 129, 0.24) !important;
        border-color: #10b981 !important;
        color: #34d399 !important;
      }
      .qltc-btn-busy {
        background: rgba(245, 158, 11, 0.22) !important;
        color: #fbbf24 !important;
      }
    `;
    document.head.appendChild(style);
  }

  function isPrivacyOn() {
    return Boolean(window.appState && window.appState.settings && window.appState.settings.privacyMode);
  }

  function getSelectedMonthYear() {
    const now = new Date();
    const sel = document.getElementById('select-month') || document.getElementById('global-month-filter') || document.getElementById('global-month-select');
    const m = sel && Number(sel.value) ? Number(sel.value) : (now.getMonth() + 1);
    const y = (window.appState && window.appState.settings && Number(window.appState.settings.year)) || now.getFullYear();
    return { m, y };
  }

  function calcCurrentMonth() {
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    const { m, y } = getSelectedMonthYear();
    const prefix = `${y}-${String(m).padStart(2, '0')}`;
    let inc = 0, exp = 0;
    const isRef = (t) => (typeof window.isRefundTx === 'function' ? window.isRefundTx(t) : /^\[HOÀN:/i.test(String(t.note || '')));
    const refCat = (t) => (typeof window.getRefundTargetCat === 'function' ? window.getRefundTargetCat(t) : '');
    const isAccum = (cat) => {
      const c = String(cat || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
      return c.includes('tiet kiem') || c.includes('dau tu');
    };
    txs.forEach((t) => {
      const d = String(t.date || '');
      if (!d.startsWith(prefix)) return;
      const a = Number(t.amount) || 0;
      if (t.type === 'income') {
        if (isRef(t)) {
          if (!isAccum(refCat(t))) exp -= a;
        } else {
          inc += a;
        }
      } else {
        if (!isAccum(t.category)) exp += a;
      }
    });
    return { m, y, inc, exp, net: inc - exp };
  }

  function mountHeroCard() {
    const dash = document.getElementById('view-dashboard');
    if (!dash || document.getElementById('qltc-hero-card')) return;
    const anchor = document.getElementById('mobile-box-switcher') || dash.firstElementChild;
    const card = document.createElement('div');
    card.id = 'qltc-hero-card';
    card.innerHTML = `
      <div class="qh-grid">
        <div class="qh-net-box">
          <div id="qh-month-lbl" class="qh-label">Còn lại tháng này</div>
          <div id="qh-net-val" class="qh-balance">0 ₫</div>
        </div>
        <div class="qh-bar-wrap">
          <div class="qh-bar-meta">
            <span id="qh-inc-lbl" style="color:#10b981;">Thu: 0đ</span>
            <span class="qh-dot">•</span>
            <span id="qh-exp-lbl" style="color:#fb7185;">Chi: 0đ</span>
            <span class="qh-dot">•</span>
            <span id="qh-pct-lbl" class="qh-pct">0%</span>
          </div>
          <div class="qh-bar-track"><div id="qh-bar-fill" class="qh-bar-fill"></div></div>
        </div>
        <div class="qh-nw-box">
          <div class="qh-label">Tổng tài sản</div>
          <div id="qh-nw-val" class="qh-nw-val">0 ₫</div>
        </div>
        <div class="qh-actions">
          <button id="qh-btn-add" type="button" class="qh-act primary">
            <span class="qh-act-ico">＋</span>
            <span class="qh-act-lbl">Ghi mới</span>
          </button>
          <button id="qh-btn-voice" type="button" class="qh-act">
            <span class="qh-act-ico">🎤</span>
            <span class="qh-act-lbl">Nói nhanh</span>
          </button>
          <button id="qh-btn-gmail" type="button" class="qh-act">
            <span class="qh-act-ico">🔄</span>
            <span class="qh-act-lbl">Quét Gmail</span>
          </button>
          <button id="qh-btn-transfer" type="button" class="qh-act">
            <span class="qh-act-ico">⇄</span>
            <span class="qh-act-lbl">Chuyển ví</span>
          </button>
        </div>
      </div>
    `;
    dash.insertBefore(card, anchor);

    document.getElementById('qh-btn-add').addEventListener('click', () => {
      const btn = document.getElementById('btn-quick-add-top');
      if (btn) btn.click();
    });
    document.getElementById('qh-btn-voice').addEventListener('click', () => {
      if (typeof window.openVoiceTxModal === 'function') window.openVoiceTxModal();
    });
    document.getElementById('qh-btn-gmail').addEventListener('click', () => {
      const hb = document.getElementById('qh-btn-gmail');
      if (hb) {
        hb.classList.remove('is-pulse');
        void hb.offsetWidth;
        hb.classList.add('is-pulse');
      }
      if (window.QLTC_AUTOSYNC && window.QLTC_AUTOSYNC.getMode() === 'notify') {
        window.QLTC_AUTOSYNC.openSettings();
        return;
      }
      if (window.QLTC_EDITOR && typeof window.QLTC_EDITOR.scanGmailNow === 'function') {
        window.QLTC_EDITOR.scanGmailNow();
      }
    });
    document.getElementById('qh-btn-transfer').addEventListener('click', () => {
      if (typeof window.openTransferModal === 'function') window.openTransferModal();
    });
  }

  function updateHero() {
    const netEl = document.getElementById('qh-net-val');
    if (!netEl) return;
    const { m, inc, exp, net } = calcCurrentMonth();
    const lbl = document.getElementById('qh-month-lbl');
    if (lbl) lbl.textContent = `Còn lại tháng ${m}`;

    const priv = isPrivacyOn();
    netEl.textContent = priv ? '•••••• ₫' : (net >= 0 ? '+' : '') + fmtVnd(net);
    netEl.style.color = priv ? 'inherit' : (net >= 0 ? '#10b981' : '#f43f5e');

    const nwSrc = document.getElementById('kpi-ts-hienco');
    const nwEl = document.getElementById('qh-nw-val');
    if (nwEl && nwSrc) nwEl.textContent = priv ? '•••••• ₫' : nwSrc.textContent;

    const pctRaw = inc > 0 ? Math.round((exp / inc) * 100) : (exp > 0 ? 100 : 0);
    const incEl = document.getElementById('qh-inc-lbl');
    const expEl = document.getElementById('qh-exp-lbl');
    const pctEl = document.getElementById('qh-pct-lbl');
    if (incEl) incEl.textContent = priv ? 'Thu: •••' : `Thu: ${fmtShort(inc)}`;
    if (expEl) expEl.textContent = priv ? 'Chi: •••' : `Chi: ${fmtShort(exp)}`;
    if (pctEl) pctEl.textContent = priv ? '••%' : `Đã chi ${pctRaw}%`;

    const fill = document.getElementById('qh-bar-fill');
    if (fill) {
      const pct = Math.min(100, pctRaw);
      fill.style.width = `${pct}%`;
      fill.classList.remove('warn', 'over');
      if (pct >= 90) fill.classList.add('over');
      else if (pct >= 65) fill.classList.add('warn');
    }
  }

  function mountAmountChips() {
    const inp = document.getElementById('tx-amount');
    if (!inp || document.getElementById('qltc-amt-chips')) return;
    const wrap = document.createElement('div');
    wrap.id = 'qltc-amt-chips';
    const presets = [
      { lbl: '20k', val: 20000 },
      { lbl: '50k', val: 50000 },
      { lbl: '100k', val: 100000 },
      { lbl: '200k', val: 200000 },
      { lbl: '500k', val: 500000 },
      { lbl: '1tr', val: 1000000 },
    ];
    wrap.innerHTML = presets.map((p) => `<button type="button" class="qa-chip" data-amt="${p.val}">${p.lbl}</button>`).join('');
    inp.insertAdjacentElement('afterend', wrap);
    wrap.querySelectorAll('.qa-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = Number(btn.getAttribute('data-amt')) || 0;
        inp.value = v.toLocaleString('vi-VN');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  }


  function bindGlobalHaptics() {
    if (window._qltcHapticsBound) return;
    window._qltcHapticsBound = true;
    document.addEventListener('click', (e) => {
      const target = e.target && e.target.closest && e.target.closest('button, [role="button"], .stat-card[onclick]');
      if (!target || target.disabled) return;
      try {
        if (navigator.vibrate) navigator.vibrate(10);
      } catch (_) {}
    }, { passive: true });
  }

  function init() {
    bindGlobalHaptics();
    injectStyles();
    mountHeroCard();
    mountAmountChips();
    updateHero();
    if (typeof window.renderAll === 'function' && !window._qltcUiProHooked) {
      window._qltcUiProHooked = true;
      const origRA = window.renderAll;
      window.renderAll = function () {
        const r = origRA.apply(this, arguments);
        setTimeout(() => { updateHero(); mountAmountChips(); }, 50);
        return r;
      };
    }
    setInterval(updateHero, 2500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
