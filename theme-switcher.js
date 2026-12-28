(function () {
  const PREFS_KEY = 'qltc_ui_prefs_v3';

  // Tách rõ 2 nhóm: Sáng (light/rose) & Tối (cyber/oled/emerald) — KHÔNG xung đột với nút sáng/tối gốc!
  const THEMES = [
    { id: 'cyber',   mode: 'dark',  label: 'Cyber-Teal',     desc: 'Xanh đại dương • Điểm nhấn cyan',  swatch: 'linear-gradient(135deg,#051120,#0c2038,#22d3ee)' },
    { id: 'oled',    mode: 'dark',  label: 'Midnight OLED',  desc: 'Đen tuyền • Điểm nhấn tím neon',   swatch: 'linear-gradient(135deg,#000000,#111118,#a78bfa)' },
    { id: 'emerald', mode: 'dark',  label: 'Emerald Wealth', desc: 'Xanh ngọc lục bảo • Điểm nhấn vàng', swatch: 'linear-gradient(135deg,#031f16,#093627,#fbbf24)' },
    { id: 'light',   mode: 'light', label: 'Sáng tối giản',  desc: 'Trắng sạch • Chữ đậm sắc nét',     swatch: 'linear-gradient(135deg,#eef2f6,#ffffff,#0f766e)' },
    { id: 'rose',    mode: 'light', label: 'Hồng phấn Rose', desc: 'Kem hồng dịu • Nhấn đỏ hồng đậm',  swatch: 'linear-gradient(135deg,#fff1f5,#fbcfe8,#be123c)' }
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
      /* ===== CHUNG: Độ nét cao, KHÔNG mờ chữ, sửa ô chọn ngày trên iOS ===== */
      html[data-qltc-theme="cyber"],
      html[data-qltc-theme="oled"],
      html[data-qltc-theme="emerald"] { color-scheme: dark; }
      html[data-qltc-theme="light"],
      html[data-qltc-theme="rose"] { color-scheme: light; }

      /* Tắt mờ chữ trên thẻ kính để số tiền luôn sắc nét */
      html[data-qltc-theme] .exec-cockpit-card,
      html[data-qltc-theme] .rounded-2xl {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      /* Ô input / select / date luôn rõ ràng */
      html[data-qltc-theme] input[type="date"] {
        min-height: 30px !important;
        min-width: 122px !important;
      }

      /* ===== 1. CYBER-TEAL (Xanh đại dương • Nhấn Cyan #22d3ee) ===== */
      html[data-qltc-theme="cyber"],
      html[data-qltc-theme="cyber"] body {
        background: #051120 !important;
        background-image: radial-gradient(circle at 85% 0%, rgba(34,211,238,0.14), transparent 45%) !important;
        color: #f0f9ff !important;
      }
      html[data-qltc-theme="cyber"] header,
      html[data-qltc-theme="cyber"] aside,
      html[data-qltc-theme="cyber"] nav#mobile-bottom-nav,
      html[data-qltc-theme="cyber"] .qltc-bottom-nav {
        background-color: #07192e !important;
        border-color: #1d4368 !important;
      }
      html[data-qltc-theme="cyber"] .exec-cockpit-card,
      html[data-qltc-theme="cyber"] .dark\:bg-slate-900,
      html[data-qltc-theme="cyber"] .dark\:bg-slate-900\/70,
      html[data-qltc-theme="cyber"] .dark\:bg-slate-900\/80,
      html[data-qltc-theme="cyber"] #qltc-simple-dash > div,
      html[data-qltc-theme="cyber"] #qltc-asset-sync-panel,
      html[data-qltc-theme="cyber"] #qltc-realized-pnl-panel {
        background-color: #0c2038 !important;
        border-color: #1e4b75 !important;
        color: #f0f9ff !important;
      }
      html[data-qltc-theme="cyber"] #qltc-theme-panel {
        background: #0c2038 !important; color: #f0f9ff !important; border-color: #22d3ee !important;
      }
      html[data-qltc-theme="cyber"] input[type="date"] {
        background: #07192e !important; color: #e0f2fe !important; border-color: #38bdf8 !important;
      }

      /* ===== 2. MIDNIGHT OLED (Đen tuyền • Nhấn Tím Neon #a78bfa) ===== */
      html[data-qltc-theme="oled"],
      html[data-qltc-theme="oled"] body {
        background: #000000 !important;
        background-image: none !important;
        color: #ffffff !important;
      }
      html[data-qltc-theme="oled"] header,
      html[data-qltc-theme="oled"] aside,
      html[data-qltc-theme="oled"] nav#mobile-bottom-nav,
      html[data-qltc-theme="oled"] .qltc-bottom-nav {
        background-color: #050508 !important;
        border-color: #2e2e3a !important;
      }
      html[data-qltc-theme="oled"] .exec-cockpit-card,
      html[data-qltc-theme="oled"] .dark\:bg-slate-900,
      html[data-qltc-theme="oled"] .dark\:bg-slate-900\/70,
      html[data-qltc-theme="oled"] .dark\:bg-slate-900\/80,
      html[data-qltc-theme="oled"] #qltc-simple-dash > div,
      html[data-qltc-theme="oled"] #qltc-asset-sync-panel,
      html[data-qltc-theme="oled"] #qltc-realized-pnl-panel {
        background-color: #0d0d14 !important;
        border-color: #312e4a !important;
        color: #ffffff !important;
      }
      html[data-qltc-theme="oled"] .bg-emerald-600,
      html[data-qltc-theme="oled"] .dark\:bg-emerald-600 {
        background-color: #7c3aed !important;
      }
      html[data-qltc-theme="oled"] .text-emerald-400,
      html[data-qltc-theme="oled"] .dark\:text-emerald-400 {
        color: #a78bfa !important;
      }
      html[data-qltc-theme="oled"] .qltc-theme-opt.active {
        border-color: #a78bfa !important;
        background: rgba(167,139,250,0.2) !important;
      }
      html[data-qltc-theme="oled"] .qltc-mini-chip.active {
        background: #7c3aed !important;
      }
      html[data-qltc-theme="oled"] #qltc-theme-panel {
        background: #0d0d14 !important; color: #ffffff !important; border-color: #7c3aed !important;
      }
      html[data-qltc-theme="oled"] input[type="date"] {
        background: #000000 !important; color: #f5f3ff !important; border-color: #7c3aed !important;
      }

      /* ===== 3. EMERALD WEALTH (Rừng xanh sâu • Nhấn Vàng Gold #fbbf24) ===== */
      html[data-qltc-theme="emerald"],
      html[data-qltc-theme="emerald"] body {
        background: #031f16 !important;
        background-image: radial-gradient(circle at 15% 0%, rgba(251,191,36,0.12), transparent 45%) !important;
        color: #ecfdf5 !important;
      }
      html[data-qltc-theme="emerald"] header,
      html[data-qltc-theme="emerald"] aside,
      html[data-qltc-theme="emerald"] nav#mobile-bottom-nav,
      html[data-qltc-theme="emerald"] .qltc-bottom-nav {
        background-color: #05291d !important;
        border-color: #166547 !important;
      }
      html[data-qltc-theme="emerald"] .exec-cockpit-card,
      html[data-qltc-theme="emerald"] .dark\:bg-slate-900,
      html[data-qltc-theme="emerald"] .dark\:bg-slate-900\/70,
      html[data-qltc-theme="emerald"] .dark\:bg-slate-900\/80,
      html[data-qltc-theme="emerald"] #qltc-simple-dash > div,
      html[data-qltc-theme="emerald"] #qltc-asset-sync-panel,
      html[data-qltc-theme="emerald"] #qltc-realized-pnl-panel {
        background-color: #093627 !important;
        border-color: #146b4b !important;
        color: #ecfdf5 !important;
      }
      html[data-qltc-theme="emerald"] .qltc-theme-opt.active {
        border-color: #fbbf24 !important;
        background: rgba(251,191,36,0.18) !important;
      }
      html[data-qltc-theme="emerald"] .qltc-mini-chip.active {
        background: #d97706 !important;
      }
      html[data-qltc-theme="emerald"] #qltc-theme-panel {
        background: #093627 !important; color: #ecfdf5 !important; border-color: #fbbf24 !important;
      }
      html[data-qltc-theme="emerald"] input[type="date"] {
        background: #05291d !important; color: #fef3c7 !important; border-color: #fbbf24 !important;
      }

      /* ===== 4. SÁNG TỐI GIẢN (Trắng sạch • Tương phản cao • KHÔNG còn nền tối) ===== */
      html[data-qltc-theme="light"],
      html[data-qltc-theme="light"] body {
        background: #eef2f6 !important;
        background-image: none !important;
        color: #0f172a !important;
      }
      html[data-qltc-theme="light"] header,
      html[data-qltc-theme="light"] aside,
      html[data-qltc-theme="light"] nav#mobile-bottom-nav,
      html[data-qltc-theme="light"] .qltc-bottom-nav {
        background-color: #ffffff !important;
        border-color: #cbd5e1 !important;
        color: #0f172a !important;
      }
      html[data-qltc-theme="light"] .exec-cockpit-card,
      html[data-qltc-theme="light"] #qltc-simple-dash > div,
      html[data-qltc-theme="light"] #qltc-asset-sync-panel,
      html[data-qltc-theme="light"] #qltc-realized-pnl-panel {
        background: #ffffff !important;
        border: 1px solid #cbd5e1 !important;
        color: #0f172a !important;
        box-shadow: 0 2px 10px rgba(15,23,42,0.06) !important;
      }
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="rgba(15,23,42"],
      html[data-qltc-theme="light"] #qltc-asset-sync-panel [style*="rgba(15,23,42"],
      html[data-qltc-theme="light"] #qltc-realized-pnl-panel [style*="rgba(15,23,42"],
      html[data-qltc-theme="light"] #qltc-tx-datebar [style*="rgba(30,41,59"] {
        background: #f8fafc !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="color:#fde047"],
      html[data-qltc-theme="light"] #qltc-asset-sync-panel [style*="color:#fde047"] {
        color: #b45309 !important;
      }
      html[data-qltc-theme="light"] input,
      html[data-qltc-theme="light"] select,
      html[data-qltc-theme="light"] textarea {
        background-color: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="light"] .text-slate-400,
      html[data-qltc-theme="light"] .text-slate-500 {
        color: #475569 !important;
      }
      html[data-qltc-theme="light"] #qltc-theme-panel {
        background: #ffffff !important; color: #0f172a !important; border-color: #94a3b8 !important;
      }

      /* ===== 5. HỒNG PHẤN ROSE (Kem hồng dịu • Nhấn Đỏ Hồng Đậm #be123c) ===== */
      html[data-qltc-theme="rose"],
      html[data-qltc-theme="rose"] body {
        background: #fff1f5 !important;
        background-image: radial-gradient(circle at 85% 0%, rgba(244,114,182,0.22), transparent 50%) !important;
        color: #4c0519 !important;
      }
      html[data-qltc-theme="rose"] header,
      html[data-qltc-theme="rose"] aside,
      html[data-qltc-theme="rose"] nav#mobile-bottom-nav,
      html[data-qltc-theme="rose"] .qltc-bottom-nav {
        background-color: #ffffff !important;
        border-color: #fda4af !important;
        color: #4c0519 !important;
      }
      html[data-qltc-theme="rose"] .exec-cockpit-card,
      html[data-qltc-theme="rose"] .bg-white,
      html[data-qltc-theme="rose"] #qltc-simple-dash > div,
      html[data-qltc-theme="rose"] #qltc-asset-sync-panel,
      html[data-qltc-theme="rose"] #qltc-realized-pnl-panel {
        background: #ffffff !important;
        border: 1px solid #fda4af !important;
        color: #4c0519 !important;
        box-shadow: 0 2px 10px rgba(190,18,60,0.08) !important;
      }
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="rgba(15,23,42"],
      html[data-qltc-theme="rose"] #qltc-asset-sync-panel [style*="rgba(15,23,42"],
      html[data-qltc-theme="rose"] #qltc-realized-pnl-panel [style*="rgba(15,23,42"],
      html[data-qltc-theme="rose"] #qltc-tx-datebar [style*="rgba(30,41,59"] {
        background: #fff1f5 !important;
        color: #4c0519 !important;
        border-color: #fda4af !important;
      }
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="color:#fde047"],
      html[data-qltc-theme="rose"] #qltc-asset-sync-panel [style*="color:#fde047"] {
        color: #be123c !important;
      }
      html[data-qltc-theme="rose"] .bg-emerald-600 {
        background-color: #be123c !important;
      }
      html[data-qltc-theme="rose"] .text-emerald-600,
      html[data-qltc-theme="rose"] .text-teal-600 {
        color: #be123c !important;
      }
      html[data-qltc-theme="rose"] .border-slate-200 {
        border-color: #fbcfe8 !important;
      }
      html[data-qltc-theme="rose"] input,
      html[data-qltc-theme="rose"] select,
      html[data-qltc-theme="rose"] textarea {
        background-color: #ffffff !important;
        color: #4c0519 !important;
        border-color: #fda4af !important;
      }
      html[data-qltc-theme="rose"] .text-slate-400,
      html[data-qltc-theme="rose"] .text-slate-500 {
        color: #881337 !important;
      }
      html[data-qltc-theme="rose"] #qltc-theme-panel {
        background: #ffffff !important; color: #4c0519 !important; border-color: #f43f5e !important;
      }


      /* ===== V70 AUDIT FIXES: Chống chữ mờ / trắng trên trắng ở MỌI khung inline & modal ===== */
      html[data-qltc-theme="light"] #qltc-simple-dash,
      html[data-qltc-theme="light"] #qltc-simple-dash .qltc-sd-card,
      html[data-qltc-theme="light"] #qltc-simple-dash .qltc-sd-kpi,
      html[data-qltc-theme="light"] #qltc-simple-dash .qltc-sd-box,
      html[data-qltc-theme="light"] #qltc-simple-dash .qltc-sd-row {
        background: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="color:#f8fafc"],
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="color: #f8fafc"],
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="color:#cbd5e1"] {
        color: #0f172a !important;
      }
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="background: rgba(30,41,59"],
      html[data-qltc-theme="light"] #qltc-simple-dash [style*="background:rgba(30,41,59"] {
        background: #f1f5f9 !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="light"] #qltc-reconcile-modal > div {
        background: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="light"] #qltc-reconcile-modal input,
      html[data-qltc-theme="light"] #qltc-reconcile-modal select {
        background: #f8fafc !important;
        color: #0f172a !important;
        border-color: #94a3b8 !important;
      }
      html[data-qltc-theme="light"] #qltc-reconcile-modal #qsm-preview,
      html[data-qltc-theme="light"] #qltc-reconcile-modal #qrm-diff-box {
        background: #f1f5f9 !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      html[data-qltc-theme="light"] #qltc-reconcile-modal button#qsm-cancel,
      html[data-qltc-theme="light"] #qltc-reconcile-modal button#qsm-close {
        color: #334155 !important;
      }

      html[data-qltc-theme="rose"] #qltc-simple-dash,
      html[data-qltc-theme="rose"] #qltc-simple-dash .qltc-sd-card,
      html[data-qltc-theme="rose"] #qltc-simple-dash .qltc-sd-kpi,
      html[data-qltc-theme="rose"] #qltc-simple-dash .qltc-sd-box,
      html[data-qltc-theme="rose"] #qltc-simple-dash .qltc-sd-row {
        background: #ffffff !important;
        color: #4c0519 !important;
        border-color: #fda4af !important;
      }
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="color:#f8fafc"],
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="color: #f8fafc"],
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="color:#cbd5e1"] {
        color: #4c0519 !important;
      }
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="background: rgba(30,41,59"],
      html[data-qltc-theme="rose"] #qltc-simple-dash [style*="background:rgba(30,41,59"] {
        background: #ffe4e6 !important;
        color: #4c0519 !important;
        border-color: #fda4af !important;
      }
      html[data-qltc-theme="rose"] #qltc-reconcile-modal > div {
        background: #ffffff !important;
        color: #4c0519 !important;
        border-color: #fda4af !important;
      }
      html[data-qltc-theme="rose"] #qltc-reconcile-modal input,
      html[data-qltc-theme="rose"] #qltc-reconcile-modal select {
        background: #fff1f5 !important;
        color: #4c0519 !important;
        border-color: #fb7185 !important;
      }
      html[data-qltc-theme="rose"] #qltc-reconcile-modal #qsm-preview,
      html[data-qltc-theme="rose"] #qltc-reconcile-modal #qrm-diff-box {
        background: #ffe4e6 !important;
        color: #4c0519 !important;
        border-color: #fda4af !important;
      }
      html[data-qltc-theme="rose"] #qltc-reconcile-modal button#qsm-cancel,
      html[data-qltc-theme="rose"] #qltc-reconcile-modal button#qsm-close {
        color: #881337 !important;
      }
      /* Giữ tương phản rõ cho nút Đầy đủ/Rút gọn trong header Thêm tiền vào / Bớt tiền ra */
      html[data-qltc-theme="light"] #qltc-sd-toggle-in,
      html[data-qltc-theme="light"] #qltc-sd-toggle-out,
      html[data-qltc-theme="rose"] #qltc-sd-toggle-in,
      html[data-qltc-theme="rose"] #qltc-sd-toggle-out {
        background: rgba(15,23,42,0.82) !important;
        color: #ffffff !important;
      }

      /* Ẩn/hiện module */
      html[data-hide-year-goal="1"] #dash-panel-year-goal { display: none !important; }
      html[data-hide-side-income="1"] #dash-panel-side-income { display: none !important; }
      html[data-hide-jar365="1"] #view-jar365,
      html[data-hide-jar365="1"] [onclick*="jar365"] { display: none !important; }

      /* Backdrop modal chọn giao diện */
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
        border: 1.5px solid #334155 !important;
        box-shadow: 0 24px 64px rgba(0,0,0,0.65);
      }
      .qltc-sec-lbl {
        font-size: 11px; font-weight: 800; text-transform: uppercase;
        letter-spacing: 0.05em; opacity: 0.85; margin: 14px 0 6px;
      }
      .qltc-theme-opt {
        display: flex; align-items: center; gap: 10px; width: 100%;
        padding: 9px 11px; border-radius: 12px;
        border: 1.5px solid rgba(148,163,184,0.35);
        background: rgba(148,163,184,0.08); color: inherit;
        cursor: pointer; text-align: left; margin-top: 6px;
      }
      .qltc-theme-opt.active {
        border-color: #22d3ee;
        background: rgba(34,211,238,0.18);
      }
      html[data-qltc-theme="rose"] .qltc-theme-opt.active {
        border-color: #be123c;
        background: rgba(244,114,182,0.22);
      }
      html[data-qltc-theme="light"] .qltc-theme-opt.active {
        border-color: #0f766e;
        background: rgba(15,118,110,0.14);
      }
      .qltc-swatch {
        width: 30px; height: 30px; border-radius: 9px; flex-shrink: 0;
        border: 1.5px solid rgba(255,255,255,0.35);
      }
      .qltc-chip-row { display: flex; gap: 6px; }
      .qltc-mini-chip {
        flex: 1; padding: 6px 10px; border-radius: 10px; font-size: 12px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.4); background: transparent;
        color: inherit; cursor: pointer;
      }
      .qltc-mini-chip.active { background: #0d9488; color: #fff; border-color: transparent; }
      html[data-qltc-theme="rose"] .qltc-mini-chip.active { background: #be123c; }
      .qltc-toggle-row {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 13px; padding: 6px 0; cursor: pointer;
      }

      /* Fix mobile transaction card contrast across all dark themes */
      html[data-qltc-theme="cyber"] #tx-mobile-list > div {
        background-color: #0c2038 !important;
        border-color: #1e4b75 !important;
        color: #f0f9ff !important;
      }
      html[data-qltc-theme="oled"] #tx-mobile-list > div {
        background-color: #111118 !important;
        border-color: #27273a !important;
        color: #f8fafc !important;
      }
      html[data-qltc-theme="emerald"] #tx-mobile-list > div {
        background-color: #093627 !important;
        border-color: #135d44 !important;
        color: #ecfdf5 !important;
      }
      html[data-qltc-theme="cyber"] #tx-mobile-list button[data-edit-tx],
      html[data-qltc-theme="oled"] #tx-mobile-list button[data-edit-tx],
      html[data-qltc-theme="emerald"] #tx-mobile-list button[data-edit-tx] {
        background-color: rgba(148, 163, 184, 0.2) !important;
        color: #e2e8f0 !important;
      }
      html[data-qltc-theme="light"] #tx-mobile-list > div {
        background-color: #f8fafc !important;
        border-color: #e2e8f0 !important;
        color: #0f172a !important;
      }
      html[data-qltc-theme="rose"] #tx-mobile-list > div {
        background-color: #fff1f5 !important;
        border-color: #fecdd3 !important;
        color: #4c0519 !important;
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

    // Đồng bộ màu thanh trạng thái trình duyệt / PWA theo đúng giao diện đang chọn
    const THEME_BAR_COLORS = { cyber: '#051120', oled: '#000000', emerald: '#031f16', light: '#eef2f6', rose: '#fff1f5' };
    let metaTc = document.querySelector('meta[name="theme-color"]');
    if (!metaTc) {
      metaTc = document.createElement('meta');
      metaTc.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTc);
    }
    metaTc.setAttribute('content', THEME_BAR_COLORS[tObj.id] || '#051120');

    syncActiveUI();
    // Vẽ lại toàn bộ biểu đồ ngay lập tức để màu chữ trục, chú thích & lưới khớp giao diện mới
    if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (_) {}
    }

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
