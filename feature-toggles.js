(function () {
  const FT_KEY = 'qltc_full_features_v1';

  const FEATURES = [
    // Thực đơn chính (4) — Tổng quan & Cài đặt luôn giữ để không bị khóa mất nút bật lại
    { id: 'tab_transactions', group: 'nav', icon: '📒', name: 'Sổ Thu / Chi', desc: 'Tab sổ giao dịch chi tiết' },
    { id: 'tab_budget', group: 'nav', icon: '🎯', name: 'Ngân sách & Hoàn', desc: 'Tab Ngân sách & hoàn tiền' },
    { id: 'tab_gmail', group: 'nav', icon: '📧', name: 'Tự động Email', desc: 'Đồng bộ giao dịch từ Gmail' },
    { id: 'tab_jar365', group: 'nav', icon: '🏺', name: 'Hũ 365 ngày', desc: 'Thử thách tiết kiệm mỗi ngày' },

    // Khối trên Tổng quan (6)
    { id: 'dash_coach', group: 'dash', icon: '💡', name: 'Trợ lý gợi ý', desc: 'Nhắc nhở thông minh đầu trang' },
    { id: 'dash_kpi', group: 'dash', icon: '🔢', name: 'Thanh chỉ số KPI', desc: 'Dải số tổng quan đầu trang' },
    { id: 'dash_kpi_extra', group: 'dash', icon: '📌', name: 'Thẻ KPI phụ', desc: 'Tài sản gốc, Mục tiêu, Thu phụ' },
    { id: 'dash_smart', group: 'dash', icon: '📊', name: 'Chỉ số nhanh', desc: 'Hạn mức/ngày, điểm sức khỏe' },
    { id: 'dash_year_goal', group: 'dash', icon: '🏆', name: 'Mục tiêu năm', desc: 'Bảng tiến độ T1–T12 TK+ĐT' },
    { id: 'dash_side_income', group: 'dash', icon: '✨', name: 'Thu nhập phụ', desc: 'Khối theo dõi thu tay trái' },

    // Chi tiết từng bảng & tab con (6)
    { id: 'sub_exp_card', group: 'sub', icon: '💸', name: 'Bảng Chi tiêu', desc: 'Bảng & biểu đồ chi hạng mục' },
    { id: 'sub_inc_card', group: 'sub', icon: '💰', name: 'Bảng Thu nhập', desc: 'Bảng & biểu đồ thu hạng mục' },
    { id: 'sub_recent', group: 'sub', icon: '🕒', name: 'Gần đây (5)', desc: 'Tab 5 giao dịch mới nhất' },
    { id: 'sub_calendar', group: 'sub', icon: '📅', name: 'Lịch tháng', desc: 'Tab lịch chi tiêu theo ngày' },
    { id: 'sub_charts', group: 'sub', icon: '📈', name: 'Xu hướng 12T', desc: 'Tab 4 biểu đồ cả năm' },
    { id: 'sub_assets', group: 'sub', icon: '🏦', name: 'Bảng Tài sản', desc: 'Tab Tài sản trên Tổng quan' }
  ];

  const PRESET_COMPACT = {
    tab_transactions: true, tab_budget: true, tab_gmail: false, tab_jar365: false,
    dash_coach: false, dash_kpi: true, dash_kpi_extra: false, dash_smart: false,
    dash_year_goal: false, dash_side_income: false,
    sub_exp_card: true, sub_inc_card: true, sub_recent: true,
    sub_calendar: false, sub_charts: true, sub_assets: false
  };

  const PRESET_MINIMAL = {
    tab_transactions: true, tab_budget: false, tab_gmail: false, tab_jar365: false,
    dash_coach: false, dash_kpi: true, dash_kpi_extra: false, dash_smart: false,
    dash_year_goal: false, dash_side_income: false,
    sub_exp_card: true, sub_inc_card: true, sub_recent: false,
    sub_calendar: false, sub_charts: false, sub_assets: false
  };

  function getDefaultCfg() {
    const cfg = {};
    FEATURES.forEach((f) => { cfg[f.id] = true; });
    return cfg;
  }

  function loadState() {
    const cfg = getDefaultCfg();
    let locked = false;
    try {
      const raw = localStorage.getItem(FT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.dash_goals === 'boolean') {
            if (typeof parsed.dash_year_goal !== 'boolean') parsed.dash_year_goal = parsed.dash_goals;
            if (typeof parsed.dash_side_income !== 'boolean') parsed.dash_side_income = parsed.dash_goals;
          }
          if (typeof parsed.dash_recent_assets === 'boolean') {
            if (typeof parsed.sub_calendar !== 'boolean') parsed.sub_calendar = parsed.dash_recent_assets;
            if (typeof parsed.sub_assets !== 'boolean') parsed.sub_assets = parsed.dash_recent_assets;
          }
          FEATURES.forEach((f) => {
            if (typeof parsed[f.id] === 'boolean') cfg[f.id] = parsed[f.id];
          });
          locked = parsed._locked === true;
        }
      }
    } catch (_) {}
    return { cfg, locked };
  }

  function saveState(cfg, locked) {
    try {
      localStorage.setItem(FT_KEY, JSON.stringify({ ...cfg, _locked: !!locked }));
    } catch (_) {}
  }

  let draftCfg = null;
  let isEditing = false;
  let lastInnerWidth = window.innerWidth || 0;
  let resizeTimer = null;

  function injectStyles() {
    if (document.getElementById('qltc-ft-style')) return;
    const st = document.createElement('style');
    st.id = 'qltc-ft-style';
    st.textContent = `
      html.qltc-simple-mode #qltc-ft-card { display: none !important; }

      html:not(.qltc-simple-mode).qltc-hide-tab_transactions .side-nav-item[data-nav="transactions"],
      html:not(.qltc-simple-mode).qltc-hide-tab_transactions .mob-nav-item[data-nav="transactions"],
      html:not(.qltc-simple-mode).qltc-hide-tab_budget .side-nav-item[data-nav="budget"],
      html:not(.qltc-simple-mode).qltc-hide-tab_budget .mob-nav-item[data-nav="budget"],
      html:not(.qltc-simple-mode).qltc-hide-tab_gmail .side-nav-item[data-nav="gmail"],
      html:not(.qltc-simple-mode).qltc-hide-tab_jar365 .side-nav-item[data-nav="jar365"],

      html:not(.qltc-simple-mode).qltc-hide-dash_coach #daily-coach-banner,
      html:not(.qltc-simple-mode).qltc-hide-dash_kpi #dash-kpi-ribbon,
      html:not(.qltc-simple-mode).qltc-hide-dash_smart #dash-smart-strip,
      html:not(.qltc-simple-mode).qltc-hide-dash_year_goal #dash-panel-year-goal,
      html:not(.qltc-simple-mode).qltc-hide-dash_side_income #dash-panel-side-income,
      html:not(.qltc-simple-mode).qltc-hide-dash_year_goal.qltc-hide-dash_side_income #dash-tram-grid,
      html:not(.qltc-simple-mode).qltc-hide-dash_kpi #mobile-box-switcher [data-mbox="kpi"],
      html:not(.qltc-simple-mode).qltc-hide-dash_kpi [data-fold-target="kpi"],
      html:not(.qltc-simple-mode).qltc-hide-dash_smart #mobile-box-switcher [data-mbox="smart"],
      html:not(.qltc-simple-mode).qltc-hide-dash_smart [data-fold-target="smart"],
      html:not(.qltc-simple-mode).qltc-hide-dash_year_goal.qltc-hide-dash_side_income #mobile-box-switcher [data-mbox="tram"],
      html:not(.qltc-simple-mode).qltc-hide-dash_year_goal.qltc-hide-dash_side_income [data-fold-target="tram"],
      html:not(.qltc-simple-mode).qltc-hide-dash_kpi.qltc-hide-dash_smart.qltc-hide-dash_year_goal.qltc-hide-dash_side_income #mobile-box-switcher,

      html:not(.qltc-simple-mode).qltc-hide-sub_exp_card #dash-card-expenses,
      html:not(.qltc-simple-mode).qltc-hide-sub_inc_card #dash-card-income,
      html:not(.qltc-simple-mode).qltc-hide-sub_exp_card.qltc-hide-sub_inc_card #dash-pane-summary,
      html:not(.qltc-simple-mode).qltc-hide-sub_exp_card.qltc-hide-sub_inc_card [data-dash-subtab="summary"],

      html:not(.qltc-simple-mode).qltc-hide-sub_recent #dash-pane-recent,
      html:not(.qltc-simple-mode).qltc-hide-sub_recent [data-dash-subtab="recent"],
      html:not(.qltc-simple-mode).qltc-hide-sub_calendar #dash-pane-calendar,
      html:not(.qltc-simple-mode).qltc-hide-sub_calendar [data-dash-subtab="calendar"],
      html:not(.qltc-simple-mode).qltc-hide-sub_charts #dash-pane-charts,
      html:not(.qltc-simple-mode).qltc-hide-sub_charts [data-dash-subtab="charts"],
      html:not(.qltc-simple-mode).qltc-hide-sub_assets #dash-pane-assets,
      html:not(.qltc-simple-mode).qltc-hide-sub_assets [data-dash-subtab="assets"] {
        display: none !important;
      }

      html:not(.qltc-simple-mode).qltc-hide-dash_year_goal:not(.qltc-hide-dash_side_income) #dash-panel-side-income,
      html:not(.qltc-simple-mode).qltc-hide-dash_side_income:not(.qltc-hide-dash_year_goal) #dash-panel-year-goal,
      html:not(.qltc-simple-mode).qltc-hide-sub_exp_card:not(.qltc-hide-sub_inc_card) #dash-card-income,
      html:not(.qltc-simple-mode).qltc-hide-sub_inc_card:not(.qltc-hide-sub_exp_card) #dash-card-expenses {
        grid-column: 1 / -1 !important;
      }

      html:not(.qltc-simple-mode).qltc-hide-dash_kpi_extra #dash-kpi-ribbon > :nth-child(2),
      html:not(.qltc-simple-mode).qltc-hide-dash_kpi_extra #dash-kpi-ribbon > :nth-child(6),
      html:not(.qltc-simple-mode).qltc-hide-dash_kpi_extra #dash-kpi-ribbon > :nth-child(7) {
        display: none !important;
      }
      @media (min-width: 1280px) {
        html:not(.qltc-simple-mode).qltc-hide-dash_kpi_extra #dash-kpi-ribbon {
          grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
        }
      }
      @media (max-width: 639px) {
        html:not(.qltc-simple-mode).qltc-hide-dash_kpi_extra #dash-kpi-ribbon {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        }
        html:not(.qltc-simple-mode).qltc-hide-dash_kpi_extra #dash-kpi-ribbon > :nth-child(1) {
          grid-column: span 1 !important;
          display: block !important;
        }
      }

      /* Prevent iOS rubber-band / scroll jump stability */
      html, body { overscroll-behavior-y: contain; }

      #qltc-ft-card {
        border-radius: 16px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: rgba(255, 255, 255, 0.94);
        color: #0f172a;
        padding: 16px;
      }
      html.dark #qltc-ft-card {
        background: rgba(15, 23, 42, 0.92);
        border-color: rgba(51, 65, 85, 0.85);
        color: #e2e8f0;
      }
      html[data-qltc-theme="cyber"] #qltc-ft-card {
        background: rgba(7, 25, 42, 0.92);
        border-color: rgba(34, 211, 238, 0.25);
      }
      html[data-qltc-theme="oled"] #qltc-ft-card {
        background: rgba(12, 12, 18, 0.95);
        border-color: rgba(167, 139, 250, 0.28);
      }
      html[data-qltc-theme="emerald"] #qltc-ft-card {
        background: rgba(6, 36, 26, 0.92);
        border-color: rgba(251, 191, 36, 0.25);
      }
      html[data-qltc-theme="rose"] #qltc-ft-card {
        background: rgba(255, 241, 245, 0.95);
        border-color: rgba(190, 18, 60, 0.22);
        color: #4c0519;
      }
      html[data-qltc-theme="rose"] .qltc-ft-dish.is-on {
        border-color: #be123c;
        background: rgba(190, 18, 60, 0.09);
        color: #881337;
      }
      html[data-qltc-theme="rose"] .qltc-ft-dish.is-on .qltc-ft-dish-badge {
        background: #be123c;
      }
      .qltc-ft-sec-title {
        font-size: 11px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        opacity: 0.65;
        margin: 12px 0 6px;
      }
      .qltc-ft-menu-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      @media (min-width: 768px) {
        .qltc-ft-menu-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      }
      @media (min-width: 1280px) {
        .qltc-ft-menu-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      }
      .qltc-ft-dish {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 3px;
        width: 100%;
        text-align: left;
        padding: 10px 11px;
        border-radius: 14px;
        border: 1.5px solid rgba(148, 163, 184, 0.28);
        background: rgba(248, 250, 252, 0.85);
        color: #334155;
        cursor: pointer;
        transition: border-color 0.14s ease, background 0.14s ease;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      html.dark .qltc-ft-dish {
        background: rgba(30, 41, 59, 0.45);
        border-color: rgba(71, 85, 105, 0.55);
        color: #cbd5e1;
      }
      .qltc-ft-dish:disabled { opacity: 0.7; cursor: default; }
      .qltc-ft-dish.is-on {
        border-color: #10b981;
        background: rgba(16, 185, 129, 0.1);
        color: #064e3b;
      }
      html.dark .qltc-ft-dish.is-on {
        background: rgba(16, 185, 129, 0.16);
        border-color: #34d399;
        color: #ecfdf5;
      }
      .qltc-ft-dish-top {
        display: flex;
        width: 100%;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
      }
      .qltc-ft-dish-icon { font-size: 19px; line-height: 1; }
      .qltc-ft-dish-badge {
        font-size: 10px;
        font-weight: 800;
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.22);
        color: #64748b;
        white-space: nowrap;
      }
      html.dark .qltc-ft-dish-badge { color: #94a3b8; }
      .qltc-ft-dish.is-on .qltc-ft-dish-badge {
        background: #10b981;
        color: #fff;
      }
      .qltc-ft-dish-name { font-size: 12px; font-weight: 800; line-height: 1.25; margin-top: 2px; }
      .qltc-ft-dish-desc { font-size: 10.5px; opacity: 0.72; line-height: 1.3; }
      .qltc-ft-btn {
        padding: 6px 10px;
        border-radius: 10px;
        font-size: 11px;
        font-weight: 700;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(241, 245, 249, 0.9);
        color: #0f172a;
        cursor: pointer;
        white-space: nowrap;
      }
      html.dark .qltc-ft-btn {
        background: rgba(30, 41, 59, 0.9);
        border-color: rgba(71, 85, 105, 0.8);
        color: #e2e8f0;
      }
      .qltc-ft-btn-lock {
        background: #10b981;
        border-color: #10b981;
        color: #fff;
        padding: 7px 14px;
        font-size: 12px;
      }
      .qltc-ft-btn-amber {
        background: rgba(245, 158, 11, 0.14);
        border-color: rgba(245, 158, 11, 0.45);
        color: #b45309;
      }
      html.dark .qltc-ft-btn-amber { color: #fbbf24; }
    `;
    document.head.appendChild(st);
  }

  function syncDynamicLayouts(opts = {}) {
    if (document.documentElement.classList.contains('qltc-simple-mode')) return;
    const allowTabSwitch = opts.allowTabSwitch === true;

    // 1. Mobile bottom nav: only write if value actually changes (zero flicker)
    const nav = document.querySelector('nav.glassy-mob-nav');
    if (nav) {
      const visibleCount = Array.from(nav.children).filter((el) => window.getComputedStyle(el).display !== 'none').length;
      if (visibleCount >= 2 && visibleCount <= 6) {
        const nextCols = `repeat(${visibleCount}, minmax(0, 1fr))`;
        if (nav.style.gridTemplateColumns !== nextCols) nav.style.gridTemplateColumns = nextCols;
      }
    }

    // 2. Dashboard subtab bar: only auto-switch when user explicitly applies/loads, NEVER while scrolling
    const subBtns = Array.from(document.querySelectorAll('[data-dash-subtab]'));
    if (subBtns.length > 0) {
      const visibleSubBtns = subBtns.filter((b) => window.getComputedStyle(b).display !== 'none');
      const bar = subBtns[0].closest('div');
      if (bar) {
        const nextDisp = visibleSubBtns.length <= 1 ? 'none' : '';
        if (bar.style.display !== nextDisp) bar.style.display = nextDisp;
      }
      if (allowTabSwitch) {
        const panes = Array.from(document.querySelectorAll('.dash-pane'));
        const activePane = panes.find((p) => !p.classList.contains('hidden'));
        const activeHidden = activePane && window.getComputedStyle(activePane).display === 'none';
        if ((activeHidden || !activePane) && visibleSubBtns.length > 0) {
          visibleSubBtns[0].click();
        }
      }
    }

    // 3. Mobile top box switcher (#mobile-box-switcher)
    const mbox = document.getElementById('mobile-box-switcher');
    if (mbox) {
      const visMbox = Array.from(mbox.querySelectorAll('[data-mbox]')).filter((b) => window.getComputedStyle(b).display !== 'none');
      if (visMbox.length === 0) {
        if (mbox.style.display !== 'none') mbox.style.display = 'none';
      } else if (visMbox.length === 1) {
        if (mbox.style.display !== 'none') mbox.style.display = 'none';
        if (allowTabSwitch && typeof window.switchMobileTopBox === 'function') {
          window.switchMobileTopBox(visMbox[0].dataset.mbox);
        }
      } else {
        if (mbox.style.display !== '') mbox.style.display = '';
        const nextCols = `repeat(${visMbox.length}, minmax(0, 1fr))`;
        if (mbox.style.gridTemplateColumns !== nextCols) mbox.style.gridTemplateColumns = nextCols;
      }
    }
  }

  function applyFeatures(cfg, allowTabSwitch = false) {
    const root = document.documentElement;
    FEATURES.forEach((f) => {
      root.classList.toggle(`qltc-hide-${f.id}`, !cfg[f.id]);
    });
    syncDynamicLayouts({ allowTabSwitch });
  }

  function isSameCfg(a, b) {
    return FEATURES.every((f) => !!a[f.id] === !!b[f.id]);
  }

  function dishHtml(f, isOn, disabled) {
    return `
      <button type="button" class="qltc-ft-dish ${isOn ? 'is-on' : ''}" data-ft-id="${f.id}" aria-pressed="${isOn ? 'true' : 'false'}" ${disabled ? 'disabled' : ''}>
        <div class="qltc-ft-dish-top">
          <span class="qltc-ft-dish-icon">${f.icon}</span>
          <span class="qltc-ft-dish-badge">${isOn ? '✓ Hiện' : '+ Ẩn'}</span>
        </div>
        <div class="qltc-ft-dish-name">${f.name}</div>
        <div class="qltc-ft-dish-desc">${f.desc}</div>
      </button>
    `;
  }

  async function confirmAndLock(nextCfg) {
    const count = FEATURES.filter((f) => nextCfg[f.id]).length;
    const msg = `Chốt cứng bố cục đã chọn (${count}/${FEATURES.length} mục)?\n\nGiao diện sẽ được giữ cố định, không tự nhảy khi bạn lướt màn hình hoặc chuyển tab.`;
    const ok = typeof window.tcConfirm === 'function'
      ? await window.tcConfirm(msg, { title: 'Chốt bố cục Chế độ đầy đủ', confirmText: '🔒 Chốt cứng', cancelText: 'Xem lại' })
      : window.confirm(msg);
    if (!ok) return;
    saveState(nextCfg, true);
    draftCfg = { ...nextCfg };
    isEditing = false;
    applyFeatures(nextCfg, true);
    renderPanel();
    if (typeof window.tcToast === 'function') window.tcToast(`Đã chốt cứng bố cục (${count}/${FEATURES.length} mục).`, 'success');
  }

  function renderPanel() {
    const viewAssets = document.getElementById('view-assets');
    if (!viewAssets) return;
    let card = document.getElementById('qltc-ft-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'qltc-ft-card';
      card.className = 'space-y-1.5';
      const vaultBtn = document.getElementById('qltc-vault-entry-btn');
      if (vaultBtn && vaultBtn.parentNode === viewAssets) {
        viewAssets.insertBefore(card, vaultBtn);
      } else {
        viewAssets.appendChild(card);
      }
    }

    const { cfg: savedCfg, locked } = loadState();
    if (!draftCfg) draftCfg = { ...savedCfg };
    const showLocked = locked && !isEditing;
    const currentView = showLocked ? savedCfg : draftCfg;
    const visibleCount = FEATURES.filter((f) => currentView[f.id]).length;
    const hasChanges = !isSameCfg(draftCfg, savedCfg);

    const navItems = FEATURES.filter((f) => f.group === 'nav');
    const dashItems = FEATURES.filter((f) => f.group === 'dash');
    const subItems = FEATURES.filter((f) => f.group === 'sub');

    card.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div style="font-size:13.5px;font-weight:800;display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
            <span>🍽️ Bố cục Chế độ đầy đủ</span>
            ${showLocked
              ? `<span style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;background:rgba(16,185,129,0.16);color:#10b981;">🔒 Đã chốt cứng</span>`
              : hasChanges
                ? `<span style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;background:rgba(245,158,11,0.18);color:#d97706;">● Chưa chốt thay đổi</span>`
                : `<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:rgba(148,163,184,0.2);opacity:0.85;">Đang chọn</span>`}
          </div>
          <div style="font-size:11.5px;opacity:0.74;margin-top:2px;">Đang chọn <b style="color:#10b981;">${visibleCount}/${FEATURES.length}</b> mục. ${showLocked ? 'Bố cục đang cố định để tránh nhảy màn hình khi lướt.' : 'Chọn xong bấm <b>Áp dụng &amp; chốt cứng</b> để cố định giao diện.'}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${showLocked
            ? `<button type="button" id="qltc-ft-unlock" class="qltc-ft-btn qltc-ft-btn-amber">🔓 Mở chỉnh lại</button>`
            : `
              <button type="button" id="qltc-ft-minimal" class="qltc-ft-btn qltc-ft-btn-amber">⚡ Siêu tối giản</button>
              <button type="button" id="qltc-ft-compact" class="qltc-ft-btn">🥗 Gọn nhẹ</button>
              <button type="button" id="qltc-ft-all" class="qltc-ft-btn">🍱 Hiện tất cả</button>
            `}
        </div>
      </div>

      <div class="qltc-ft-sec-title">Thực đơn chính (Menu &amp; Tab)</div>
      <div class="qltc-ft-menu-grid">
        ${navItems.map((f) => dishHtml(f, !!currentView[f.id], showLocked)).join('')}
      </div>

      <div class="qltc-ft-sec-title">Món kèm (Khối trên Tổng quan)</div>
      <div class="qltc-ft-menu-grid">
        ${dashItems.map((f) => dishHtml(f, !!currentView[f.id], showLocked)).join('')}
      </div>

      <div class="qltc-ft-sec-title">Chi tiết từng bảng &amp; Tab con</div>
      <div class="qltc-ft-menu-grid">
        ${subItems.map((f) => dishHtml(f, !!currentView[f.id], showLocked)).join('')}
      </div>

      ${showLocked ? '' : `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;padding-top:10px;">
          ${locked ? `<button type="button" id="qltc-ft-cancel" class="qltc-ft-btn">Hủy</button>` : ''}
          <button type="button" id="qltc-ft-lock" class="qltc-ft-btn qltc-ft-btn-lock">💾 Áp dụng &amp; chốt cứng (${visibleCount}/${FEATURES.length})</button>
        </div>
      `}
    `;

    if (showLocked) {
      const btnUnlock = document.getElementById('qltc-ft-unlock');
      if (btnUnlock) {
        btnUnlock.addEventListener('click', () => {
          draftCfg = { ...savedCfg };
          isEditing = true;
          renderPanel();
        });
      }
      return;
    }

    card.querySelectorAll('.qltc-ft-dish').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.ftId;
        draftCfg[id] = !draftCfg[id];
        renderPanel();
      });
    });

    const btnMin = document.getElementById('qltc-ft-minimal');
    if (btnMin) btnMin.addEventListener('click', () => { draftCfg = { ...getDefaultCfg(), ...PRESET_MINIMAL }; renderPanel(); });
    const btnCompact = document.getElementById('qltc-ft-compact');
    if (btnCompact) btnCompact.addEventListener('click', () => { draftCfg = { ...getDefaultCfg(), ...PRESET_COMPACT }; renderPanel(); });
    const btnAll = document.getElementById('qltc-ft-all');
    if (btnAll) btnAll.addEventListener('click', () => { draftCfg = getDefaultCfg(); renderPanel(); });
    const btnCancel = document.getElementById('qltc-ft-cancel');
    if (btnCancel) btnCancel.addEventListener('click', () => { draftCfg = { ...savedCfg }; isEditing = false; renderPanel(); });
    const btnLock = document.getElementById('qltc-ft-lock');
    if (btnLock) btnLock.addEventListener('click', () => confirmAndLock(draftCfg));
  }

  function init() {
    injectStyles();
    const { cfg } = loadState();
    draftCfg = { ...cfg };
    applyFeatures(cfg, true);
    renderPanel();

    // ONLY re-sync when horizontal WIDTH actually changes (ignores iOS Safari vertical URL-bar scroll resize!)
    window.addEventListener('resize', () => {
      const w = window.innerWidth || 0;
      if (Math.abs(w - lastInnerWidth) < 40) return;
      lastInnerWidth = w;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => syncDynamicLayouts({ allowTabSwitch: false }), 220);
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.qltcFeatureToggles = {
    load: () => loadState().cfg,
    apply: () => applyFeatures(loadState().cfg, false),
    render: renderPanel
  };
})();
