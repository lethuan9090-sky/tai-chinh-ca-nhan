(function () {
  const PREFS_KEY = 'qltc_ui_prefs_v2';
  const THEMES = [
    { id: 'cyber', label: 'Cyber-Teal', desc: 'Xanh ngọc BI tối', swatch: 'linear-gradient(135deg,#04131c,#0ea5e9,#14b8a6)' },
    { id: 'rose', label: 'Hồng phấn (Rose)', desc: 'Dịu mắt, tươi sáng cho nữ', swatch: 'linear-gradient(135deg,#fff1f5,#f9a8d4,#e11d48)' },
    { id: 'light', label: 'Sáng tối giản', desc: 'Trắng sạch kiểu MISA', swatch: 'linear-gradient(135deg,#f8fafc,#e2e8f0,#0d9488)' },
    { id: 'oled', label: 'Midnight OLED', desc: 'Đen tuyền tiết kiệm pin', swatch: 'linear-gradient(135deg,#000000,#111827,#22d3ee)' },
    { id: 'emerald', label: 'Emerald Wealth', desc: 'Xanh tài chính cổ điển', swatch: 'linear-gradient(135deg,#022c22,#065f46,#34d399)' }
  ];

  const ACCENTS = [
    { id: 'auto', label: 'Mặc định', color: '#14b8a6' },
    { id: 'pink', label: 'Hồng', color: '#ec4899' },
    { id: 'purple', label: 'Tím', color: '#a855f7' },
    { id: 'blue', label: 'Xanh dương', color: '#3b82f6' },
    { id: 'amber', label: 'Hổ phách', color: '#f59e0b' }
  ];

  const DEFAULT_PREFS = {
    theme: 'cyber',
    accent: 'auto',
    fontScale: '100',
    privacyDefault: false,
    hideYearGoal: false,
    hideSideIncome: false,
    hideJar365: false
  };

  let prefs = { ...DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) prefs = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch (_) {}

  function injectStyles() {
    if (document.getElementById('qltc-theme-vars')) return;
    const style = document.createElement('style');
    style.id = 'qltc-theme-vars';
    style.textContent = `
      /* Cyber-Teal (default) */
      html[data-qltc-theme="cyber"], html[data-qltc-theme="cyber"] body {
        background-color: #04131c !important;
        color: #e6f6f9 !important;
      }

      /* Rose Pastel (Hồng phấn cho con gái) */
      html[data-qltc-theme="rose"], html[data-qltc-theme="rose"] body {
        background-color: #fff1f5 !important;
        background-image: radial-gradient(circle at top right, rgba(244,114,182,0.22), transparent 55%),
                          radial-gradient(circle at bottom left, rgba(251,113,133,0.14), transparent 50%) !important;
        color: #4c0519 !important;
      }
      html[data-qltc-theme="rose"] header,
      html[data-qltc-theme="rose"] nav,
      html[data-qltc-theme="rose"] .card,
      html[data-qltc-theme="rose"] section > div,
      html[data-qltc-theme="rose"] .bg-slate-900,
      html[data-qltc-theme="rose"] .dark\\:bg-slate-900,
      html[data-qltc-theme="rose"] .dark\\:bg-slate-900\\/90,
      html[data-qltc-theme="rose"] .dark\\:bg-slate-900\\/80,
      html[data-qltc-theme="rose"] .dark\\:bg-slate-800\\/80,
      html[data-qltc-theme="rose"] .dark\\:bg-slate-800\\/60 {
        background-color: #ffffff !important;
        color: #4c0519 !important;
        border-color: #fbcfe8 !important;
      }
      html[data-qltc-theme="rose"] .text-white,
      html[data-qltc-theme="rose"] .dark\\:text-white,
      html[data-qltc-theme="rose"] .dark\\:text-slate-100,
      html[data-qltc-theme="rose"] .dark\\:text-slate-200 {
        color: #4c0519 !important;
      }
      html[data-qltc-theme="rose"] .dark\\:text-slate-300,
      html[data-qltc-theme="rose"] .dark\\:text-slate-400 {
        color: #881337 !important;
      }
      html[data-qltc-theme="rose"] .bg-emerald-500,
      html[data-qltc-theme="rose"] .bg-teal-500,
      html[data-qltc-theme="rose"] .bg-cyan-500 {
        background-color: #e11d48 !important;
        color: #ffffff !important;
      }
      html[data-qltc-theme="rose"] input,
      html[data-qltc-theme="rose"] select,
      html[data-qltc-theme="rose"] textarea {
        background-color: #fff5f7 !important;
        color: #4c0519 !important;
        border-color: #f9a8d4 !important;
      }

      /* Midnight OLED */
      html[data-qltc-theme="oled"], html[data-qltc-theme="oled"] body {
        background-color: #000000 !important;
        background-image: none !important;
        color: #f3f4f6 !important;
      }
      html[data-qltc-theme="oled"] .bg-slate-900,
      html[data-qltc-theme="oled"] .dark\\:bg-slate-900,
      html[data-qltc-theme="oled"] .dark\\:bg-slate-900\\/90,
      html[data-qltc-theme="oled"] .dark\\:bg-slate-900\\/80,
      html[data-qltc-theme="oled"] .dark\\:bg-slate-800\\/60,
      html[data-qltc-theme="oled"] header,
      html[data-qltc-theme="oled"] nav {
        background-color: #07090d !important;
        border-color: rgba(56, 189, 248, 0.16) !important;
      }

      /* Emerald Wealth */
      html[data-qltc-theme="emerald"], html[data-qltc-theme="emerald"] body {
        background-color: #02221a !important;
        background-image: radial-gradient(circle at top right, rgba(16,185,129,0.16), transparent 55%) !important;
        color: #ecfdf5 !important;
      }
      html[data-qltc-theme="emerald"] .bg-slate-900,
      html[data-qltc-theme="emerald"] .dark\\:bg-slate-900,
      html[data-qltc-theme="emerald"] .dark\\:bg-slate-900\\/90,
      html[data-qltc-theme="emerald"] .dark\\:bg-slate-900\\/80,
      html[data-qltc-theme="emerald"] header,
      html[data-qltc-theme="emerald"] nav {
        background-color: #052e23 !important;
        border-color: rgba(52, 211, 153, 0.22) !important;
      }

      /* Light Minimal */
      html[data-qltc-theme="light"], html[data-qltc-theme="light"] body {
        background-color: #f1f5f9 !important;
        background-image: none !important;
        color: #0f172a !important;
      }
      html[data-qltc-theme="light"] header,
      html[data-qltc-theme="light"] nav,
      html[data-qltc-theme="light"] .card,
      html[data-qltc-theme="light"] .dark\\:bg-slate-900,
      html[data-qltc-theme="light"] .dark\\:bg-slate-900\\/90,
      html[data-qltc-theme="light"] .dark\\:bg-slate-900\\/80,
      html[data-qltc-theme="light"] .dark\\:bg-slate-800\\/80 {
        background-color: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }

      /* Accent override */
      html[data-qltc-accent="pink"] { --qltc-accent: #ec4899; }
      html[data-qltc-accent="purple"] { --qltc-accent: #a855f7; }
      html[data-qltc-accent="blue"] { --qltc-accent: #3b82f6; }
      html[data-qltc-accent="amber"] { --qltc-accent: #f59e0b; }
      html[data-qltc-accent="auto"] { --qltc-accent: #14b8a6; }

      /* Module visibility toggles */
      html[data-hide-year-goal="1"] #dash-panel-year-goal { display: none !important; }
      html[data-hide-side-income="1"] #dash-panel-side-income { display: none !important; }
      html[data-hide-jar365="1"] #view-jar365,
      html[data-hide-jar365="1"] [onclick*="jar365"] { display: none !important; }

      /* Theme & Customization FAB */
      #qltc-theme-fab {
        display: none !important; position: fixed; left: 10px; bottom: 78px; z-index: 9001;
        display: inline-flex; align-items: center; gap: 5px;
        padding: 6px 10px; border-radius: 999px;
        background: rgba(6, 31, 43, 0.94); color: #5eead4;
        border: 1px solid rgba(45, 212, 191, 0.4);
        font-size: 11px; font-weight: 700; cursor: pointer;
        backdrop-filter: blur(8px);
        box-shadow: 0 6px 18px rgba(0,0,0,0.35);
      }
      #qltc-theme-fab .qltc-lbl-desk { display: none; }
      @media (min-width: 768px) {
        #qltc-theme-fab { display: none !important; }
        #qltc-theme-fab .qltc-lbl-desk { display: inline; }
      }
      html[data-qltc-theme="light"] #qltc-theme-fab {
        background: rgba(255,255,255,0.96); color: #0f766e; border-color: #99f6e4;
      }
      html[data-qltc-theme="rose"] #qltc-theme-fab {
        background: rgba(255,241,245,0.96); color: #be123c; border-color: #f9a8d4;
      }

      /* Panel */
      #qltc-theme-panel {
        position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 99992;
        width: 300px; max-height: 76vh; overflow-y: auto;
        padding: 15px; border-radius: 18px;
        background: rgba(6, 31, 43, 0.98); color: #e6f6f9;
        border: 1px solid rgba(45, 212, 191, 0.35);
        box-shadow: 0 18px 48px rgba(0,0,0,0.55);
        display: none; backdrop-filter: blur(12px);
        font-family: system-ui, -apple-system, sans-serif;
      }
      @media (min-width: 768px) { #qltc-theme-panel { left: 50%; top: 50%; transform: translate(-50%, -50%); } }
      html[data-qltc-theme="light"] #qltc-theme-panel {
        background: #ffffff; color: #0f172a; border-color: #cbd5e1;
      }
      html[data-qltc-theme="rose"] #qltc-theme-panel {
        background: #fff1f5; color: #4c0519; border-color: #f9a8d4;
      }
      .qltc-sec-lbl {
        font-size: 10px; font-weight: 800; text-transform: uppercase;
        letter-spacing: 0.06em; opacity: 0.72; margin: 12px 0 6px;
      }
      .qltc-theme-opt {
        display: flex; align-items: center; gap: 10px; width: 100%;
        padding: 7px 9px; border-radius: 11px; border: 1px solid transparent;
        background: rgba(148,163,184,0.1); color: inherit; cursor: pointer;
        text-align: left; margin-top: 5px;
      }
      .qltc-theme-opt:hover { border-color: var(--qltc-accent, #2dd4bf); }
      .qltc-theme-opt.active {
        border-color: var(--qltc-accent, #2dd4bf);
        background: rgba(20,184,166,0.16);
      }
      html[data-qltc-theme="rose"] .qltc-theme-opt.active {
        border-color: #e11d48;
        background: rgba(244,114,182,0.2);
      }
      .qltc-theme-swatch {
        width: 26px; height: 26px; border-radius: 8px; flex-shrink: 0;
        border: 1px solid rgba(255,255,255,0.3);
      }
      .qltc-chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
      .qltc-mini-chip {
        padding: 4px 9px; border-radius: 999px; font-size: 11px; font-weight: 600;
        border: 1px solid rgba(148,163,184,0.35); background: transparent;
        color: inherit; cursor: pointer;
      }
      .qltc-mini-chip.active {
        background: var(--qltc-accent, #14b8a6); border-color: transparent; color: #fff;
      }
      .qltc-toggle-row {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 12px; padding: 5px 0; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function applyPrefs(persistRemote = false) {
    const root = document.documentElement;
    const validTheme = THEMES.some((t) => t.id === prefs.theme) ? prefs.theme : 'cyber';
    prefs.theme = validTheme;

    root.setAttribute('data-qltc-theme', validTheme);
    root.setAttribute('data-qltc-accent', prefs.accent || 'auto');
    root.setAttribute('data-hide-year-goal', prefs.hideYearGoal ? '1' : '0');
    root.setAttribute('data-hide-side-income', prefs.hideSideIncome ? '1' : '0');
    root.setAttribute('data-hide-jar365', prefs.hideJar365 ? '1' : '0');
    root.style.fontSize = (Number(prefs.fontScale) || 100) + '%';

    if (validTheme === 'light' || validTheme === 'rose') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }

    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}

    if (window.appState && window.appState.settings) {
      window.appState.settings.theme = (validTheme === 'light' || validTheme === 'rose') ? 'light' : 'dark';
      window.appState.settings.uiTheme = validTheme;
      window.appState.settings.uiPrefs = { ...prefs };
      if (prefs.privacyDefault) {
        window.appState.settings.privacyMode = true;
      }
    }

    syncPanelActive();

    if (persistRemote && window.SUPABASE_ADAPTER && window.SUPABASE_ADAPTER.enabled && window.SUPABASE_ADAPTER.getUser()) {
      window.SUPABASE_ADAPTER.handleAction('updateSettings', {
        settings: {
          theme: (validTheme === 'light' || validTheme === 'rose') ? 'light' : 'dark',
          uiTheme: validTheme,
          uiPrefs: { ...prefs }
        }
      }).catch(() => {});
    }
  }

  function syncPanelActive() {
    document.querySelectorAll('.qltc-theme-opt').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-theme-id') === prefs.theme);
    });
    document.querySelectorAll('[data-accent-id]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-accent-id') === prefs.accent);
    });
    document.querySelectorAll('[data-scale-id]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-scale-id') === String(prefs.fontScale));
    });
    ['privacyDefault', 'hideYearGoal', 'hideSideIncome', 'hideJar365'].forEach((k) => {
      const cb = document.getElementById('qltc-cb-' + k);
      if (cb) cb.checked = !!prefs[k];
    });
  }

  function buildUI() {
    if (document.getElementById('qltc-theme-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'qltc-theme-fab';
    fab.type = 'button';
    fab.innerHTML = '<span>🎨</span><span class="qltc-lbl-desk">Giao diện</span>';

    const panel = document.createElement('div');
    panel.id = 'qltc-theme-panel';
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div style="font-size:13px;font-weight:800;">Tùy biến & Giao diện</div>
        <button id="qltc-theme-close" type="button" style="background:transparent;border:none;color:inherit;font-size:18px;cursor:pointer;opacity:0.75;">×</button>
      </div>

      <div class="qltc-sec-lbl">Chọn chủ đề màu</div>
      ${THEMES.map((t) => `
        <button type="button" class="qltc-theme-opt" data-theme-id="${t.id}">
          <span class="qltc-theme-swatch" style="background:${t.swatch};"></span>
          <span>
            <span style="display:block;font-size:12px;font-weight:700;">${t.label}</span>
            <span style="display:block;font-size:11px;opacity:0.72;">${t.desc}</span>
          </span>
        </button>
      `).join('')}

      <div class="qltc-sec-lbl">Màu nhấn</div>
      <div class="qltc-chip-row">
        ${ACCENTS.map((a) => `<button type="button" class="qltc-mini-chip" data-accent-id="${a.id}"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${a.color};margin-right:4px;"></span>${a.label}</button>`).join('')}
      </div>

      <div class="qltc-sec-lbl">Cỡ chữ</div>
      <div class="qltc-chip-row">
        <button type="button" class="qltc-mini-chip" data-scale-id="93">Nhỏ</button>
        <button type="button" class="qltc-mini-chip" data-scale-id="100">Vừa</button>
        <button type="button" class="qltc-mini-chip" data-scale-id="109">Lớn</button>
      </div>

      <div class="qltc-sec-lbl">Bật / tắt module</div>
      <label class="qltc-toggle-row"><span>Mặc định ẩn số dư khi mở</span><input id="qltc-cb-privacyDefault" type="checkbox"></label>
      <label class="qltc-toggle-row"><span>Ẩn khung Mục tiêu năm</span><input id="qltc-cb-hideYearGoal" type="checkbox"></label>
      <label class="qltc-toggle-row"><span>Ẩn khung Thu nhập tay trái</span><input id="qltc-cb-hideSideIncome" type="checkbox"></label>
      <label class="qltc-toggle-row"><span>Ẩn Hũ tiết kiệm 365</span><input id="qltc-cb-hideJar365" type="checkbox"></label>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    fab.addEventListener('click', () => {
      panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    });
    panel.querySelector('#qltc-theme-close').addEventListener('click', () => {
      panel.style.display = 'none';
    });
    panel.querySelectorAll('.qltc-theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.theme = btn.getAttribute('data-theme-id');
        applyPrefs(true);
      });
    });
    panel.querySelectorAll('[data-accent-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.accent = btn.getAttribute('data-accent-id');
        applyPrefs(true);
      });
    });
    panel.querySelectorAll('[data-scale-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.fontScale = btn.getAttribute('data-scale-id');
        applyPrefs(true);
      });
    });
    ['privacyDefault', 'hideYearGoal', 'hideSideIncome', 'hideJar365'].forEach((k) => {
      const cb = document.getElementById('qltc-cb-' + k);
      if (cb) {
        cb.addEventListener('change', () => {
          prefs[k] = !!cb.checked;
          applyPrefs(true);
        });
      }
    });

    document.addEventListener('click', (e) => {
      if (panel.style.display === 'block' && !panel.contains(e.target) && !fab.contains(e.target)) {
        panel.style.display = 'none';
      }
    });

    syncPanelActive();
  }

  function init() {
    injectStyles();
    applyPrefs(false);
    buildUI();

    setTimeout(() => {
      if (window.appState && window.appState.settings && window.appState.settings.uiPrefs) {
        prefs = { ...DEFAULT_PREFS, ...window.appState.settings.uiPrefs };
        applyPrefs(false);
      } else if (window.appState && window.appState.settings && window.appState.settings.uiTheme) {
        prefs.theme = window.appState.settings.uiTheme;
        applyPrefs(false);
      }
    }, 1800);
  }

  function openThemePanel() {
      const panel = document.getElementById('qltc-theme-panel');
      if (panel) panel.style.display = 'block';
    }
    function mountThemeMenuBtn() {
      const slot = document.getElementById('qltc-menu-extras');
      if (!slot || document.getElementById('qltc-menu-theme-btn')) return;
      const btn = document.createElement('button');
      btn.id = 'qltc-menu-theme-btn';
      btn.type = 'button';
      btn.className = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer';
      btn.innerHTML = '<span>🎨</span><span>Giao diện &amp; Tùy biến</span>';
      btn.addEventListener('click', () => {
        if (typeof window.closeMobileSidebar === 'function') window.closeMobileSidebar();
        const sb = document.getElementById('sidebar');
        if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
        openThemePanel();
      });
      slot.appendChild(btn);
    }
    document.addEventListener('DOMContentLoaded', mountThemeMenuBtn);
    setTimeout(mountThemeMenuBtn, 600);
    window.QLTC_THEME = { applyTheme: (id) => { prefs.theme = id; applyPrefs(true); }, openPanel: openThemePanel, THEMES };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
