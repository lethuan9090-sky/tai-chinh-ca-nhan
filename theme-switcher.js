(function () {
  const THEME_STORAGE_KEY = 'qltc_selected_theme_v1';
  const THEMES = [
    { id: 'cyber', label: 'Cyber-Teal', desc: 'Xanh ngọc BI tối', swatch: 'linear-gradient(135deg,#04131c,#0ea5e9,#14b8a6)' },
    { id: 'light', label: 'Sáng tối giản', desc: 'Trắng sạch kiểu MISA', swatch: 'linear-gradient(135deg,#f8fafc,#e2e8f0,#0d9488)' },
    { id: 'oled', label: 'Midnight OLED', desc: 'Đen tuyền tiết kiệm pin', swatch: 'linear-gradient(135deg,#000000,#111827,#22d3ee)' },
    { id: 'emerald', label: 'Emerald Wealth', desc: 'Xanh tài chính cổ điển', swatch: 'linear-gradient(135deg,#022c22,#065f46,#34d399)' }
  ];

  function injectThemeStyles() {
    if (document.getElementById('qltc-theme-vars')) return;
    const style = document.createElement('style');
    style.id = 'qltc-theme-vars';
    style.textContent = `
      /* Cyber-Teal (default) */
      html[data-qltc-theme="cyber"], html[data-qltc-theme="cyber"] body {
        background-color: #04131c !important;
        color: #e6f6f9 !important;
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

      /* Theme Picker Floating Button & Popover */
      #qltc-theme-fab {
        position: fixed; left: 12px; bottom: 86px; z-index: 9001;
        display: inline-flex; align-items: center; gap: 6px;
        padding: 6px 11px; border-radius: 999px;
        background: rgba(6, 31, 43, 0.92); color: #5eead4;
        border: 1px solid rgba(45, 212, 191, 0.35);
        font-size: 11px; font-weight: 700; cursor: pointer;
        backdrop-filter: blur(8px);
        box-shadow: 0 8px 24px rgba(0,0,0,0.35);
      }
      @media (min-width: 768px) { #qltc-theme-fab { bottom: 16px; left: 16px; } }
      html[data-qltc-theme="light"] #qltc-theme-fab {
        background: rgba(255,255,255,0.96); color: #0f766e; border-color: #99f6e4;
      }

      #qltc-theme-panel {
        position: fixed; left: 12px; bottom: 126px; z-index: 9002;
        width: 268px; padding: 14px; border-radius: 16px;
        background: rgba(6, 31, 43, 0.97); color: #e6f6f9;
        border: 1px solid rgba(45, 212, 191, 0.32);
        box-shadow: 0 18px 48px rgba(0,0,0,0.5);
        display: none; backdrop-filter: blur(12px);
        font-family: system-ui, -apple-system, sans-serif;
      }
      @media (min-width: 768px) { #qltc-theme-panel { bottom: 56px; left: 16px; } }
      html[data-qltc-theme="light"] #qltc-theme-panel {
        background: #ffffff; color: #0f172a; border-color: #cbd5e1;
      }
      .qltc-theme-opt {
        display: flex; align-items: center; gap: 10px; width: 100%;
        padding: 8px 10px; border-radius: 12px; border: 1px solid transparent;
        background: rgba(148,163,184,0.08); color: inherit; cursor: pointer;
        text-align: left; margin-top: 6px; transition: border-color 0.12s, background 0.12s;
      }
      .qltc-theme-opt:hover { border-color: rgba(45,212,191,0.55); }
      .qltc-theme-opt.active {
        border-color: #2dd4bf;
        background: rgba(20,184,166,0.18);
      }
      .qltc-theme-swatch {
        width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
        border: 1px solid rgba(255,255,255,0.22);
      }
    `;
    document.head.appendChild(style);
  }

  function applyTheme(themeId, persistRemote = false) {
    const valid = THEMES.some((t) => t.id === themeId) ? themeId : 'cyber';
    const root = document.documentElement;
    root.setAttribute('data-qltc-theme', valid);

    if (valid === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }

    try { localStorage.setItem(THEME_STORAGE_KEY, valid); } catch (_) {}

    if (window.appState && window.appState.settings) {
      window.appState.settings.theme = valid === 'light' ? 'light' : 'dark';
      window.appState.settings.uiTheme = valid;
    }

    document.querySelectorAll('.qltc-theme-opt').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-theme-id') === valid);
    });

    if (persistRemote && window.SUPABASE_ADAPTER && window.SUPABASE_ADAPTER.enabled && window.SUPABASE_ADAPTER.getUser()) {
      window.SUPABASE_ADAPTER.handleAction('updateSettings', {
        settings: { theme: valid === 'light' ? 'light' : 'dark', uiTheme: valid }
      }).catch(() => {});
    }
  }

  function buildUI() {
    if (document.getElementById('qltc-theme-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'qltc-theme-fab';
    fab.type = 'button';
    fab.innerHTML = '<span>🎨</span><span>Giao diện</span>';

    const panel = document.createElement('div');
    panel.id = 'qltc-theme-panel';
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
        <div style="font-size:13px;font-weight:800;">Chọn giao diện</div>
        <button id="qltc-theme-close" type="button" style="background:transparent;border:none;color:inherit;font-size:16px;cursor:pointer;opacity:0.7;">×</button>
      </div>
      ${THEMES.map((t) => `
        <button type="button" class="qltc-theme-opt" data-theme-id="${t.id}">
          <span class="qltc-theme-swatch" style="background:${t.swatch};"></span>
          <span>
            <span style="display:block;font-size:12px;font-weight:700;">${t.label}</span>
            <span style="display:block;font-size:11px;opacity:0.72;">${t.desc}</span>
          </span>
        </button>
      `).join('')}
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
        applyTheme(btn.getAttribute('data-theme-id'), true);
      });
    });

    document.addEventListener('click', (e) => {
      if (panel.style.display === 'block' && !panel.contains(e.target) && !fab.contains(e.target)) {
        panel.style.display = 'none';
      }
    });
  }

  function init() {
    injectThemeStyles();
    let saved = 'cyber';
    try { saved = localStorage.getItem(THEME_STORAGE_KEY) || 'cyber'; } catch (_) {}
    applyTheme(saved, false);
    buildUI();

    // Sync theme from Supabase user settings once loaded
    setTimeout(() => {
      if (window.appState && window.appState.settings && window.appState.settings.uiTheme) {
        applyTheme(window.appState.settings.uiTheme, false);
      }
    }, 1500);
  }

  window.QLTC_THEME = { applyTheme, THEMES };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
