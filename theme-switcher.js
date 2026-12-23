(function () {
  const PREFS_KEY = 'qltc_ui_prefs_v3';

  // Tách rõ 2 nhóm: Sáng (light/rose) & Tối (cyber/oled/emerald) — KHÔNG xung đột với nút sáng/tối gốc!
  const THEMES = [
    { id: 'cyber',   mode: 'dark',  label: 'Cyber-Teal',     desc: 'Xanh ngọc BI tối rõ nét',   swatch: 'linear-gradient(135deg,#04131c,#0ea5e9,#14b8a6)' },
    { id: 'oled',    mode: 'dark',  label: 'Midnight OLED',  desc: 'Đen tuyền tiết kiệm pin',   swatch: 'linear-gradient(135deg,#000000,#111827,#22d3ee)' },
    { id: 'emerald', mode: 'dark',  label: 'Emerald Wealth', desc: 'Xanh tài chính cổ điển',    swatch: 'linear-gradient(135deg,#022c22,#065f46,#34d399)' },
    { id: 'light',   mode: 'light', label: 'Sáng tối giản',  desc: 'Nền trắng chữ đậm dễ đọc',  swatch: 'linear-gradient(135deg,#f8fafc,#e2e8f0,#0d9488)' },
    { id: 'rose',    mode: 'light', label: 'Hồng phấn Rose', desc: 'Nhẹ nhàng, tương phản cao', swatch: 'linear-gradient(135deg,#fff1f5,#f9a8d4,#be123c)' }
  ];

  const DEFAULT_PREFS = {
    theme: 'cyber',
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
      /* ===== CHẾ ĐỘ TỐI (DARK): Chữ trắng rõ, nền đậm đặc ===== */
      html[data-qltc-theme="cyber"], html[data-qltc-theme="cyber"] body {
        background-color: #04131c !important;
        color: #f1f5f9 !important;
      }
      html[data-qltc-theme="oled"], html[data-qltc-theme="oled"] body {
        background-color: #000000 !important;
        background-image: none !important;
        color: #f8fafc !important;
      }
      html[data-qltc-theme="oled"] header,
      html[data-qltc-theme="oled"] nav,
      html[data-qltc-theme="oled"] aside {
        background-color: #07090d !important;
        border-color: #1f2937 !important;
      }
      html[data-qltc-theme="emerald"], html[data-qltc-theme="emerald"] body {
        background-color: #031e17 !important;
        background-image: none !important;
        color: #ecfdf5 !important;
      }
      html[data-qltc-theme="emerald"] header,
      html[data-qltc-theme="emerald"] nav,
      html[data-qltc-theme="emerald"] aside {
        background-color: #062c22 !important;
        border-color: #065f46 !important;
      }

      /* ===== CHẾ ĐỘ SÁNG (LIGHT): Tương phản cao, KHÔNG làm mờ chữ/số liệu ===== */
      html[data-qltc-theme="light"], html[data-qltc-theme="light"] body {
        background-color: #f1f5f9 !important;
        background-image: none !important;
        color: #0f172a !important;
      }
      html[data-qltc-theme="rose"], html[data-qltc-theme="rose"] body {
        background-color: #fff1f5 !important;
        background-image: none !important;
        color: #4c0519 !important;
      }
      html[data-qltc-theme="rose"] header,
      html[data-qltc-theme="rose"] aside,
      html[data-qltc-theme="rose"] .bg-white {
        background-color: #ffffff !important;
        border-color: #f9a8d4 !important;
      }
      html[data-qltc-theme="rose"] .border-slate-200 {
        border-color: #fbcfe8 !important;
      }
      html[data-qltc-theme="rose"] .text-emerald-600,
      html[data-qltc-theme="rose"] .text-teal-600 {
        color: #be123c !important;
      }

      /* Ẩn/hiện module */
      html[data-hide-year-goal="1"] #dash-panel-year-goal { display: none !important; }
      html[data-hide-side-income="1"] #dash-panel-side-income { display: none !important; }
      html[data-hide-jar365="1"] #view-jar365,
      html[data-hide-jar365="1"] [onclick*="jar365"] { display: none !important; }

      /* Backdrop mờ sạch phía sau hộp chọn giao diện */
      #qltc-theme-backdrop {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        width: 100vw; height: 100vh; height: 100dvh;
        z-index: 99999;
        background: rgba(2, 6, 23, 0.78);
        display: none; align-items: center; justify-content: center;
        padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
        box-sizing: border-box;
        overflow: hidden;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #qltc-theme-panel {
        width: 100%; max-width: min(360px, calc(100vw - 24px));
        max-height: 84vh; max-height: 84dvh;
        margin: auto;
        overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior-y: contain;
        padding: 18px; padding-bottom: max(18px, env(safe-area-inset-bottom));
        border-radius: 18px; box-sizing: border-box;
        background: #0b1622 !important; color: #f8fafc !important;
        border: 1px solid #334155 !important;
        box-shadow: 0 24px 64px rgba(0,0,0,0.65);
      }
      html[data-qltc-theme="light"] #qltc-theme-panel {
        background: #ffffff !important; color: #0f172a !important; border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="rose"] #qltc-theme-panel {
        background: #ffffff !important; color: #4c0519 !important; border-color: #f9a8d4 !important;
      }
      .qltc-sec-lbl {
        font-size: 11px; font-weight: 800; text-transform: uppercase;
        letter-spacing: 0.05em; opacity: 0.75; margin: 14px 0 6px;
      }
      .qltc-theme-opt {
        display: flex; align-items: center; gap: 10px; width: 100%;
        padding: 9px 11px; border-radius: 12px;
        border: 1.5px solid rgba(148,163,184,0.3);
        background: rgba(148,163,184,0.08); color: inherit;
        cursor: pointer; text-align: left; margin-top: 6px;
      }
      .qltc-theme-opt.active {
        border-color: #14b8a6;
        background: rgba(20,184,166,0.18);
      }
      html[data-qltc-theme="rose"] .qltc-theme-opt.active {
        border-color: #e11d48;
        background: rgba(244,114,182,0.18);
      }
      .qltc-swatch {
        width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
        border: 1px solid rgba(148,163,184,0.4);
      }
      .qltc-chip-row { display: flex; gap: 6px; }
      .qltc-mini-chip {
        flex: 1; padding: 6px 10px; border-radius: 10px; font-size: 12px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent;
        color: inherit; cursor: pointer;
      }
      .qltc-mini-chip.active { background: #0d9488; color: #fff; border-color: transparent; }
      html[data-qltc-theme="rose"] .qltc-mini-chip.active { background: #e11d48; }
      .qltc-toggle-row {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 13px; padding: 6px 0; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function applyPrefs(persistRemote = false) {
    const tObj = THEMES.find((t) => t.id === prefs.theme) || THEMES[0];
    prefs.theme = tObj.id;
    const isLight = tObj.mode === 'light';

    const root = document.documentElement;
    root.setAttribute('data-qltc-theme', tObj.id);
    root.setAttribute('data-hide-year-goal', prefs.hideYearGoal ? '1' : '0');
    root.setAttribute('data-hide-side-income', prefs.hideSideIncome ? '1' : '0');
    root.setAttribute('data-hide-jar365', prefs.hideJar365 ? '1' : '0');
    root.style.fontSize = (Number(prefs.fontScale) || 100) + '%';

    // Đồng bộ trực tiếp với class .dark của app gốc (1 nguồn sự thật duy nhất!)
    if (isLight) root.classList.remove('dark');
    else root.classList.add('dark');

    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}

    if (window.appState && window.appState.settings) {
      window.appState.settings.theme = isLight ? 'light' : 'dark';
      window.appState.settings.uiTheme = tObj.id;
      window.appState.settings.uiPrefs = { ...prefs };
      if (prefs.privacyDefault) window.appState.settings.privacyMode = true;
    }

    syncActiveUI();

    if (persistRemote && window.SUPABASE_ADAPTER && window.SUPABASE_ADAPTER.enabled && window.SUPABASE_ADAPTER.getUser()) {
      window.SUPABASE_ADAPTER.handleAction('updateSettings', {
        settings: { theme: isLight ? 'light' : 'dark', uiTheme: tObj.id, uiPrefs: { ...prefs } }
      }).catch(() => {});
    }
  }

  function syncActiveUI() {
    document.querySelectorAll('.qltc-theme-opt').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-theme-id') === prefs.theme);
    });
    document.querySelectorAll('[data-scale-id]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-scale-id') === String(prefs.fontScale));
    });
    ['privacyDefault', 'hideYearGoal', 'hideSideIncome', 'hideJar365'].forEach((k) => {
      const cb = document.getElementById('qltc-cb-' + k);
      if (cb) cb.checked = !!prefs[k];
    });
  }

  function buildModal() {
    if (document.getElementById('qltc-theme-backdrop')) return;
    const darkThemes = THEMES.filter((t) => t.mode === 'dark');
    const lightThemes = THEMES.filter((t) => t.mode === 'light');

    const backdrop = document.createElement('div');
    backdrop.id = 'qltc-theme-backdrop';
    backdrop.innerHTML = `
      <div id="qltc-theme-panel">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="font-size:16px;font-weight:800;">Giao diện &amp; Tùy biến</div>
          <button id="qltc-theme-close" type="button" style="background:transparent;border:none;color:inherit;font-size:22px;cursor:pointer;line-height:1;">×</button>
        </div>

        <div class="qltc-sec-lbl">Chế độ Tối (Dark)</div>
        ${darkThemes.map((t) => `
          <button type="button" class="qltc-theme-opt" data-theme-id="${t.id}">
            <span class="qltc-swatch" style="background:${t.swatch};"></span>
            <span>
              <span style="display:block;font-size:13px;font-weight:700;">${t.label}</span>
              <span style="display:block;font-size:11px;opacity:0.78;">${t.desc}</span>
            </span>
          </button>
        `).join('')}

        <div class="qltc-sec-lbl">Chế độ Sáng (Light)</div>
        ${lightThemes.map((t) => `
          <button type="button" class="qltc-theme-opt" data-theme-id="${t.id}">
            <span class="qltc-swatch" style="background:${t.swatch};"></span>
            <span>
              <span style="display:block;font-size:13px;font-weight:700;">${t.label}</span>
              <span style="display:block;font-size:11px;opacity:0.78;">${t.desc}</span>
            </span>
          </button>
        `).join('')}

        <div class="qltc-sec-lbl">Cỡ chữ</div>
        <div class="qltc-chip-row">
          <button type="button" class="qltc-mini-chip" data-scale-id="93">Nhỏ</button>
          <button type="button" class="qltc-mini-chip" data-scale-id="100">Vừa</button>
          <button type="button" class="qltc-mini-chip" data-scale-id="109">Lớn</button>
        </div>

        <div class="qltc-sec-lbl">Hiển thị module</div>
        <label class="qltc-toggle-row"><span>Mặc định ẩn số dư khi mở</span><input id="qltc-cb-privacyDefault" type="checkbox"></label>
        <label class="qltc-toggle-row"><span>Ẩn khung Mục tiêu năm</span><input id="qltc-cb-hideYearGoal" type="checkbox"></label>
        <label class="qltc-toggle-row"><span>Ẩn khung Thu nhập tay trái</span><input id="qltc-cb-hideSideIncome" type="checkbox"></label>
        <label class="qltc-toggle-row"><span>Ẩn Hũ tiết kiệm 365</span><input id="qltc-cb-hideJar365" type="checkbox"></label>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.querySelector('#qltc-theme-close').addEventListener('click', () => { backdrop.style.display = 'none'; });
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.style.display = 'none'; });

    backdrop.querySelectorAll('.qltc-theme-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.theme = btn.getAttribute('data-theme-id');
        applyPrefs(true);
      });
    });
    backdrop.querySelectorAll('[data-scale-id]').forEach((btn) => {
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

    syncActiveUI();
  }

  function openPanel() {
    buildModal();
    const bd = document.getElementById('qltc-theme-backdrop');
    if (bd) bd.style.display = 'flex'; document.body.style.overflow = 'hidden';
  }

  function mountMenuBtn() {
    const slot = document.getElementById('qltc-menu-extras');
    if (!slot || document.getElementById('qltc-menu-theme-btn')) return;
    slot.style.display = 'flex';
    slot.style.flexDirection = 'column';
    const btn = document.createElement('button');
    btn.id = 'qltc-menu-theme-btn';
    btn.type = 'button';
    btn.style.order = '1';
    btn.className = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer';
    btn.innerHTML = '<span>🎨</span><span>Giao diện &amp; Tùy biến</span>';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sb = document.getElementById('sidebar');
      if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
      openPanel();
    });
    slot.appendChild(btn);
  }

  // Đồng bộ nếu người dùng bấm nút Mặt trời / Mặt trăng gốc của app
  function hookNativeThemeBtn() {
    document.querySelectorAll('[onclick*="toggleTheme"], #theme-toggle, #btn-theme-toggle').forEach((el) => {
      if (el._qltcHooked) return;
      el._qltcHooked = true;
      el.addEventListener('click', () => {
        setTimeout(() => {
          const isDark = document.documentElement.classList.contains('dark');
          const curObj = THEMES.find((t) => t.id === prefs.theme) || THEMES[0];
          if (isDark && curObj.mode === 'light') { prefs.theme = 'cyber'; applyPrefs(true); }
          if (!isDark && curObj.mode === 'dark') { prefs.theme = 'light'; applyPrefs(true); }
        }, 60);
      });
    });
  }

  function init() {
    injectStyles();
    applyPrefs(false);
    buildModal();
    mountMenuBtn();
    hookNativeThemeBtn();
    setTimeout(mountMenuBtn, 700);
    setTimeout(hookNativeThemeBtn, 900);
    setTimeout(() => {
      if (window.appState && window.appState.settings && window.appState.settings.uiPrefs) {
        prefs = { ...DEFAULT_PREFS, ...window.appState.settings.uiPrefs };
        applyPrefs(false);
      }
    }, 1800);
  }

  window.QLTC_THEME = { applyTheme: (id) => { prefs.theme = id; applyPrefs(true); }, openPanel, THEMES };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
