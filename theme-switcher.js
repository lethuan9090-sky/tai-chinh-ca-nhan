(function () {
  const PREFS_KEY = 'qltc_ui_prefs_v2';
  const THEMES = [
    { id: 'cyber', label: 'Cyber-Teal', desc: 'Xanh ngọc BI tối', swatch: 'linear-gradient(135deg,#04131c,#0ea5e9,#14b8a6)' },
    { id: 'rose', label: 'Hồng phấn (Rose)', desc: 'Dịu mắt, tươi sáng', swatch: 'linear-gradient(135deg,#fff1f5,#f9a8d4,#e11d48)' },
    { id: 'light', label: 'Sáng tối giản', desc: 'Trắng sạch hiện đại', swatch: 'linear-gradient(135deg,#f8fafc,#e2e8f0,#0d9488)' },
    { id: 'oled', label: 'Midnight OLED', desc: 'Đen tuyền tiết kiệm pin', swatch: 'linear-gradient(135deg,#000000,#111827,#22d3ee)' },
    { id: 'emerald', label: 'Emerald Wealth', desc: 'Xanh tài chính cổ điển', swatch: 'linear-gradient(135deg,#022c22,#065f46,#34d399)' }
  ];

  const DEFAULT_PREFS = { theme: 'cyber' };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const valid = THEMES.some(t => t.id === parsed.theme) ? parsed.theme : 'cyber';
      return { theme: valid };
    } catch (_e) {
      return { ...DEFAULT_PREFS };
    }
  }

  let prefs = loadPrefs();

  function injectStyles() {
    if (document.getElementById('qltc-theme-styles')) return;
    const style = document.createElement('style');
    style.id = 'qltc-theme-styles';
    style.textContent = `
      html[data-qltc-theme="cyber"] { filter: none; }
      html[data-qltc-theme="rose"] body { filter: hue-rotate(-18deg) saturate(1.05); }
      html[data-qltc-theme="light"] body { filter: invert(0.92) hue-rotate(180deg); }
      html[data-qltc-theme="light"] img, html[data-qltc-theme="light"] svg { filter: invert(1) hue-rotate(180deg); }
      html[data-qltc-theme="oled"] body { background-color: #000000 !important; }
      html[data-qltc-theme="emerald"] body { filter: hue-rotate(12deg) saturate(1.08); }

      #qltc-theme-panel {
        display: none;
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 340px;
        max-width: calc(100vw - 24px);
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.3);
        border-radius: 16px;
        padding: 16px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
        z-index: 99999;
      }
      .qltc-sec-lbl {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        opacity: 0.7;
        margin: 12px 0 8px;
      }
      .qltc-theme-opt {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 9px 10px;
        margin-bottom: 6px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.25);
        background: rgba(30, 41, 59, 0.75);
        color: #f8fafc;
        cursor: pointer;
        text-align: left;
      }
      .qltc-theme-opt.active {
        border-color: #14b8a6;
        box-shadow: 0 0 0 1px #14b8a6;
      }
      .qltc-theme-swatch {
        width: 24px;
        height: 24px;
        border-radius: 999px;
        flex: 0 0 auto;
        border: 1px solid rgba(255, 255, 255, 0.25);
      }
    `;
    document.head.appendChild(style);
  }

  function applyPrefs(persist) {
    const valid = THEMES.some(t => t.id === prefs.theme) ? prefs.theme : 'cyber';
    prefs.theme = valid;
    document.documentElement.setAttribute('data-qltc-theme', valid);
    document.documentElement.setAttribute('data-theme', valid);
    if (persist) {
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_e) {}
    }
    document.querySelectorAll('#qltc-theme-panel .qltc-theme-opt').forEach((el) => {
      el.classList.toggle('active', el.dataset.themeId === valid);
    });
  }

  function buildUI() {
    if (document.getElementById('qltc-theme-panel')) return;
    const panel = document.createElement('div');
    panel.id = 'qltc-theme-panel';
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div style="font-size:14px;font-weight:800;">Chọn giao diện (5 mẫu)</div>
        <button id="qltc-theme-close" type="button" style="background:transparent;border:none;color:inherit;font-size:20px;cursor:pointer;opacity:0.8;">×</button>
      </div>
      <div class="qltc-sec-lbl">5 giao diện khả dụng</div>
      ${THEMES.map((t) => `
        <button type="button" class="qltc-theme-opt ${t.id === prefs.theme ? 'active' : ''}" data-theme-id="${t.id}">
          <span class="qltc-theme-swatch" style="background:${t.swatch};"></span>
          <span>
            <span style="display:block;font-size:12px;font-weight:700;">${t.label}</span>
            <span style="display:block;font-size:11px;opacity:0.75;">${t.desc}</span>
          </span>
        </button>
      `).join('')}
    `;
    document.body.appendChild(panel);

    panel.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('#qltc-theme-close');
      if (closeBtn) {
        panel.style.display = 'none';
        return;
      }
      const opt = e.target.closest('.qltc-theme-opt');
      if (opt) {
        prefs.theme = opt.dataset.themeId || 'cyber';
        applyPrefs(true);
        panel.style.display = 'none';
      }
    });
  }

  function openThemePanel() {
    injectStyles();
    buildUI();
    applyPrefs(false);
    const panel = document.getElementById('qltc-theme-panel');
    if (panel) {
      panel.style.display = 'block';
      panel.style.zIndex = '99999';
    }
  }

  function mountThemeMenuBtn() {
    const slot = document.getElementById('qltc-menu-extras');
    if (!slot || document.getElementById('qltc-menu-theme-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'qltc-menu-theme-btn';
    btn.type = 'button';
    btn.className = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer';
    btn.innerHTML = '<span>🎨</span><span>Giao diện &amp; Tùy biến</span>';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof window.closeMobileSidebar === 'function') window.closeMobileSidebar();
      const sb = document.getElementById('sidebar');
      if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
      openThemePanel();
    });
    btn.style.order = '1';
    slot.style.display = 'flex';
    slot.style.flexDirection = 'column';
    slot.appendChild(btn);
  }

  function init() {
    injectStyles();
    applyPrefs(false);
    buildUI();
    mountThemeMenuBtn();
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
