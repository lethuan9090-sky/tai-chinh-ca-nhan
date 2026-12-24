(function () {
  const MODE_KEY = 'qltc_auto_sync_method_v1'; // 'gmail' | 'notify'
  const RPC_URL = 'https://ervqeejnzufxosvtecwe.supabase.co/rest/v1/rpc/ingest_bank_notification';

  const INCOME_SOURCES = [
    'Vietcombank', 'MB Bank', 'Techcombank', 'BIDV', 'VietinBank',
    'ACB', 'VPBank', 'Timo', 'MoMo', 'Tiền mặt', 'Khác'
  ];

  function normVi(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  }

  function isUnclassifiedTx(tx) {
    const c = normVi(tx && tx.category);
    return !c || c === 'cpl' || c.includes('chua phan loai') || c.includes('(cpl)') || c === 'khac' || c.startsWith('khac ') || c === 'thu khac' || c === 'chi khac' || c.includes('chua ro');
  }

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function getAutoSyncMode() {
    const s = (window.appState && window.appState.settings) || {};
    if (s.autoSyncMethod === 'gmail' || s.autoSyncMethod === 'notify') return s.autoSyncMethod;
    try {
      const m = localStorage.getItem(MODE_KEY);
      if (m === 'gmail' || m === 'notify') return m;
    } catch (_) {}
    return 'gmail';
  }

  async function setAutoSyncMode(mode) {
    if (mode !== 'gmail' && mode !== 'notify') return;
    try { localStorage.setItem(MODE_KEY, mode); } catch (_) {}
    if (window.appState) {
      window.appState.settings = window.appState.settings || {};
      window.appState.settings.autoSyncMethod = mode;
    }
    syncModeUI();
    try {
      if (typeof window.postGasAction === 'function') {
        await window.postGasAction('saveSettings', { autoSyncMethod: mode }, true);
      }
    } catch (_) {}
    notify(
      mode === 'notify'
        ? 'Đã bật Tự động qua Thông báo ĐT / SMS (đã tự tắt Gmail để chống quét trùng).'
        : 'Đã bật Tự động qua Email ngân hàng Gmail (đã tự tắt Thông báo ĐT để chống trùng).',
      'success'
    );
  }

  function openAutoSyncSettings() {
    if (typeof window.switchView === 'function') window.switchView('settings');
    setTimeout(() => {
      const card = document.getElementById('qltc-autosync-card');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.remove('qltc-jump-highlight');
        void card.offsetWidth;
        card.classList.add('qltc-jump-highlight');
        setTimeout(() => card.classList.remove('qltc-jump-highlight'), 2000);
      }
    }, 120);
  }

  // ---------- JUMP STRAIGHT TO UNCLASSIFIED ROWS ----------
  function jumpToUnclassified() {
    const modal = document.getElementById('qltc-editor-modal');
    if (modal) modal.style.display = 'none';
    if (typeof window.switchView === 'function') window.switchView('transactions');
    const sel = document.getElementById('tx-filter-type');
    if (sel) sel.value = 'UNCLASS';
    const search = document.getElementById('tx-filter-search');
    if (search) search.value = '';
    const month = document.getElementById('tx-filter-month');
    if (month) month.value = 'ALL';
    if (typeof window.renderTransactionsView === 'function') window.renderTransactionsView();
    setTimeout(() => {
      const target = document.getElementById('tx-table-body') || document.getElementById('tx-filter-type');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const card = target.closest('.rounded-2xl') || target;
        card.classList.remove('qltc-jump-highlight');
        void card.offsetWidth;
        card.classList.add('qltc-jump-highlight');
        setTimeout(() => card.classList.remove('qltc-jump-highlight'), 2200);
      }
      const list = (window.appState && window.appState.transactions) ? window.appState.transactions.filter(isUnclassifiedTx) : [];
      if (list.length) notify(`Đang lọc ${list.length} khoản Thu / Chi chưa phân loại.`, 'info');
      else notify('Không còn khoản Thu / Chi nào chưa phân loại!', 'success');
    }, 120);
  }

  // ---------- STYLES ----------
  function injectStyles() {
    if (document.getElementById('qltc-autosync-css')) return;
    const st = document.createElement('style');
    st.id = 'qltc-autosync-css';
    st.textContent = `
      @keyframes qltc-jump-glow {
        0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.75); border-color: #f59e0b; }
        50% { box-shadow: 0 0 0 6px rgba(245, 158, 11, 0.25); border-color: #fbbf24; }
        100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
      }
      .qltc-jump-highlight {
        animation: qltc-jump-glow 1.1s ease 2;
        border-radius: 16px;
      }
      .qltc-as-card {
        border: 1px solid rgba(148,163,184,0.28);
        border-radius: 18px;
        padding: 16px;
        background: rgba(15,23,42,0.72);
        color: #f1f5f9;
        margin-top: 14px;
      }
      html[data-qltc-theme="light"] .qltc-as-card,
      html[data-qltc-theme="rose"] .qltc-as-card {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
      }
      .qltc-mode-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
        margin-top: 10px;
      }
      @media (max-width: 640px) {
        .qltc-mode-grid { grid-template-columns: 1fr; }
      }
      .qltc-mode-opt {
        position: relative;
        text-align: left;
        border-radius: 14px;
        padding: 12px 14px;
        border: 2px solid rgba(148,163,184,0.28);
        background: rgba(30,41,59,0.45);
        color: inherit;
        cursor: pointer;
        transition: all .18s ease;
      }
      html[data-qltc-theme="light"] .qltc-mode-opt,
      html[data-qltc-theme="rose"] .qltc-mode-opt {
        background: #f8fafc;
      }
      .qltc-mode-opt.active {
        border-color: #10b981;
        background: rgba(16,185,129,0.14);
        box-shadow: 0 0 0 2px rgba(16,185,129,0.2);
      }
      .qltc-mode-pill {
        display: inline-block;
        font-size: 10px;
        font-weight: 800;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(148,163,184,0.24);
        margin-left: 6px;
      }
      .qltc-mode-opt.active .qltc-mode-pill {
        background: #10b981;
        color: #ffffff;
      }
      .qltc-src-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 6px;
      }
      .qltc-src-chip {
        font-size: 10.5px;
        font-weight: 700;
        padding: 3px 8px;
        border-radius: 999px;
        border: 1px solid rgba(16,185,129,0.4);
        background: rgba(16,185,129,0.1);
        color: #10b981;
        cursor: pointer;
        transition: transform .12s ease, background .15s ease;
      }
      .qltc-src-chip:active { transform: scale(0.94); }
      .qltc-src-chip.selected {
        background: #10b981;
        color: #fff;
        border-color: #10b981;
      }
      .qltc-ep-box {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
        margin: 8px 0;
        padding: 8px 10px;
        border-radius: 10px;
        background: rgba(15,23,42,0.55);
        border: 1px solid rgba(148,163,184,0.28);
        font-family: monospace;
        font-size: 11px;
        word-break: break-all;
      }
      html[data-qltc-theme="light"] .qltc-ep-box,
      html[data-qltc-theme="rose"] .qltc-ep-box {
        background: #f1f5f9;
      }
    `;
    document.head.appendChild(st);
  }

  // ---------- ENHANCE INCOME SOURCE FIELD IN #tx-form ----------
  function enhanceIncomeSourceField() {
    const typeEl = document.getElementById('tx-type');
    const accEl = document.getElementById('tx-account');
    if (!typeEl || !accEl || document.getElementById('qltc-src-chips-wrap')) return;
    const lbl = document.querySelector('label[for="tx-account"]');

    const wrap = document.createElement('div');
    wrap.id = 'qltc-src-chips-wrap';
    wrap.className = 'qltc-src-chips';
    wrap.innerHTML = INCOME_SOURCES.map((s) =>
      `<button type="button" class="qltc-src-chip" data-src-val="${esc(s)}">${esc(s)}</button>`
    ).join('');
    accEl.parentNode.appendChild(wrap);

    function syncLabel() {
      const isInc = typeEl.value === 'income';
      if (lbl) {
        lbl.innerHTML = isInc
          ? 'Nguồn thu / Ngân hàng / Tài sản <span style="color:#10b981;font-weight:700;">*</span>'
          : 'Tài khoản / Kênh chi';
      }
      accEl.placeholder = isInc ? 'VD: Vietcombank, MB Bank, Tiền mặt...' : 'VD: Ngân hàng, Tiền mặt...';
      if (isInc && (!accEl.value || accEl.value === 'Ngân hàng (Gmail)')) {
        accEl.value = '';
      }
      wrap.querySelectorAll('.qltc-src-chip').forEach((b) => {
        b.classList.toggle('selected', b.getAttribute('data-src-val') === accEl.value);
      });
    }

    wrap.querySelectorAll('.qltc-src-chip').forEach((b) => {
      b.addEventListener('click', () => {
        accEl.value = b.getAttribute('data-src-val');
        wrap.querySelectorAll('.qltc-src-chip').forEach((x) => x.classList.toggle('selected', x === b));
        accEl.focus();
      });
    });
    accEl.addEventListener('input', () => {
      wrap.querySelectorAll('.qltc-src-chip').forEach((x) => {
        x.classList.toggle('selected', x.getAttribute('data-src-val') === accEl.value.trim());
      });
    });
    typeEl.addEventListener('change', syncLabel);
    syncLabel();
  }

  // ---------- BUILD PURE AUTOMATION PANEL IN SETTINGS ----------
  function mountSettingsPanel() {
    const viewSettings = document.getElementById('view-settings');
    if (!viewSettings || document.getElementById('qltc-autosync-card')) return;

    const card = document.createElement('div');
    card.id = 'qltc-autosync-card';
    card.className = 'qltc-as-card';
    card.innerHTML = `
      <div>
        <div style="font-size:15px;font-weight:800;">⚡ Phương pháp tự động ghi Thu / Chi (24/7)</div>
        <div style="font-size:12px;opacity:0.8;margin-top:2px;">Chỉ bật <strong>1 trong 2 phương pháp</strong> — hệ thống tự tắt cách còn lại để tránh quét trùng lặp.</div>
      </div>

      <div class="qltc-mode-grid">
        <button type="button" class="qltc-mode-opt" id="qltc-mode-gmail" data-mode="gmail">
          <div style="font-size:13px;font-weight:800;">📧 Email ngân hàng (Gmail) <span class="qltc-mode-pill" id="qltc-pill-gmail">TẮT</span></div>
          <div style="font-size:11.5px;opacity:0.82;margin-top:4px;line-height:1.4;">Tự động đọc email biến động số dư qua Gmail (miễn phí, phù hợp Timo và các NH gửi email).</div>
        </button>

        <button type="button" class="qltc-mode-opt" id="qltc-mode-notify" data-mode="notify">
          <div style="font-size:13px;font-weight:800;">📱 Tự động Thông báo ĐT / SMS <span class="qltc-mode-pill" id="qltc-pill-notify">TẮT</span></div>
          <div style="font-size:11.5px;opacity:0.82;margin-top:4px;line-height:1.4;">Tự động 24/7 cho mọi ngân hàng (VCB, MB, TCB, BIDV, VietinBank, ACB, MoMo...). Không cần Timo.</div>
        </button>
      </div>

      <div id="qltc-gmail-guide-box" style="margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.3);font-size:12px;line-height:1.55;display:none;">
        <div style="font-weight:800;margin-bottom:6px;color:#818cf8;">🏦 Cách bật trong app ngân hàng (cho phương pháp Gmail)</div>
        <details open style="margin-bottom:4px;">
          <summary style="cursor:pointer;font-weight:700;">Xem hướng dẫn từng ngân hàng hỗ trợ Email</summary>
          <div style="padding:6px 0 0 10px;opacity:0.92;">
            • <strong>Timo (khuyên dùng cho Gmail):</strong> Mở app → <em>Hồ sơ / Cài đặt</em> → <em>Thông báo</em> → bật <strong>Email biến động số dư</strong> (miễn phí).<br>
            • <strong>TPBank / ACB / VPBank / Techcombank / MB Bank:</strong> Vào <em>Cài đặt → Thông báo / Dịch vụ khách hàng</em> → bật gửi <strong>Email thông báo giao dịch</strong> (nếu gói tài khoản có hỗ trợ) và điền đúng Gmail đã nối <code>gmail-to-supabase.gs</code>.<br>
            • <strong>Mẹo gọn sạch:</strong> Chỉ dùng <strong>1 Gmail duy nhất</strong> cho bộ quét và tắt bớt email quảng cáo ngân hàng để đọc nhanh, chính xác.
          </div>
        </details>
      </div>

      <div id="qltc-notify-guide-box" style="margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.3);font-size:12px;line-height:1.55;display:none;">
        <div style="padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.38);margin-bottom:10px;">
          <strong>Khuyên dùng:</strong> Hãy đăng ký <strong>SMS thông báo biến động số dư (SMS Banking)</strong> tại ngân hàng của bạn để hệ thống tự động bắt giao dịch <strong>nhanh chóng và chính xác nhất</strong> trên cả iPhone lẫn Android (mức phí tham khảo ~10.000đ–16.500đ/tháng tùy ngân hàng).
        </div>
        <details open style="margin-bottom:8px;">
          <summary style="cursor:pointer;font-weight:700;color:#10b981;">🏦 Bước 1: Cách bật trong app từng ngân hàng &amp; ví</summary>
          <div style="padding:6px 0 0 10px;opacity:0.92;">
            • <strong>Vietcombank (VCB Digibank):</strong> <em>Cài đặt → Cài đặt thông báo</em> → bật <strong>SMS Banking</strong> + <strong>Thông báo OTT</strong>.<br>
            • <strong>MB Bank:</strong> <em>Tiện ích / Cài đặt → Thông báo</em> → bật <strong>SMS biến động số dư</strong> + <strong>Thông báo đẩy (Push)</strong>.<br>
            • <strong>Techcombank Mobile:</strong> <em>Hồ sơ / Cài đặt → Thông báo</em> → bật <strong>Biến động số dư</strong> (iPhone nên đăng ký thêm SMS Banking).<br>
            • <strong>BIDV SmartBanking:</strong> <em>Cài đặt → Dịch vụ SMS / Thông báo</em> → bật <strong>BSMS</strong> + <strong>OTT</strong>.<br>
            • <strong>VietinBank iPay:</strong> <em>Cài đặt → Thông báo</em> → bật <strong>Biến động số dư SMS</strong> + <strong>OTT</strong>.<br>
            • <strong>ACB ONE / VPBank NEO / TPBank / Sacombank:</strong> <em>Cài đặt → Thông báo / Biến động số dư</em> → bật <strong>SMS Banking</strong> (hoặc Push cho Android).<br>
            • <strong>MoMo / ZaloPay:</strong> <em>Cá nhân → Cài đặt thông báo</em> → bật <strong>Biến động số dư ví</strong>.<br>
            • <strong>Lưu ý Android:</strong> Bật <em>Hiển thị nội dung thông báo</em> (không ẩn chi tiết số tiền) để MacroDroid đọc chuẩn 100%.
          </div>
        </details>
        <div style="font-weight:800;margin-bottom:4px;">Bước 2: Đường dẫn nhận tự động (Endpoint Webhook):</div>
        <div class="qltc-ep-box">
          <span style="flex:1;" id="qltc-ep-url">${esc(RPC_URL)}</span>
          <button id="qltc-copy-ep" type="button" style="padding:4px 10px;border-radius:8px;border:none;background:#10b981;color:#fff;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">Copy URL</button>
        </div>
        <details style="margin-top:8px;">
          <summary style="cursor:pointer;font-weight:700;color:#38bdf8;">🤖 Android tự động 24/7 (MacroDroid miễn phí)</summary>
          <div style="padding:6px 0 0 12px;opacity:0.92;">
            1. Cài <strong>MacroDroid</strong> (CH Play) và cấp quyền Đọc thông báo / SMS.<br>
            2. Trigger: <strong>SMS Received</strong> (từ ngân hàng) hoặc <strong>Notification Received</strong> (VCB, MB, TCB, BIDV, MoMo...).<br>
            3. Action: <strong>HTTP Request (POST)</strong> gửi JSON kèm <code>p_token</code>, <code>p_type</code>, <code>p_amount</code>, <code>p_bank</code>, <code>p_note</code> lên Endpoint ở trên.<br>
            4. Chủ app chạy file <code>schema-notify-webhook.sql</code> (1 lần) trên Supabase để cấp <code>p_token</code> riêng.
          </div>
        </details>
        <details style="margin-top:6px;">
          <summary style="cursor:pointer;font-weight:700;color:#f59e0b;">🍎 iPhone tự động 24/7 (Phím tắt / Shortcuts có sẵn)</summary>
          <div style="padding:6px 0 0 12px;opacity:0.92;">
            1. Mở app <strong>Phím tắt (Shortcuts) → Tự động hóa → dấu +</strong>.<br>
            2. Chọn <strong>Tin nhắn (Message)</strong> → chứa <strong>"VND"</strong> hoặc tên ngân hàng → bật <strong>Chạy ngay lập tức</strong>.<br>
            3. Action: <strong>Lấy nội dung của URL (POST)</strong> gửi JSON lên Endpoint ở trên với <code>p_token</code> riêng của bạn.<br>
            <em>Lưu ý: Apple chặn đọc thông báo app ngoài trên iOS nên dùng <strong>SMS Banking</strong> là cách tự động duy nhất và chuẩn xác nhất trên iPhone.</em>
          </div>
        </details>
      </div>
    `;

    const firstGrid = viewSettings.querySelector('.grid');
    if (firstGrid && firstGrid.parentNode) firstGrid.parentNode.insertBefore(card, firstGrid);
    else viewSettings.appendChild(card);

    card.querySelector('#qltc-mode-gmail').addEventListener('click', () => setAutoSyncMode('gmail'));
    card.querySelector('#qltc-mode-notify').addEventListener('click', () => setAutoSyncMode('notify'));
    card.querySelector('#qltc-copy-ep').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(RPC_URL);
        notify('Đã copy URL Endpoint!', 'success');
      } catch (_) {
        notify('Hãy bôi đen và copy URL thủ công.', 'warn');
      }
    });
    syncModeUI();
  }

  function syncModeUI() {
    const mode = getAutoSyncMode();
    const gBtn = document.getElementById('qltc-mode-gmail');
    const nBtn = document.getElementById('qltc-mode-notify');
    const gPill = document.getElementById('qltc-pill-gmail');
    const nPill = document.getElementById('qltc-pill-notify');
    const gGuide = document.getElementById('qltc-gmail-guide-box');
    const guide = document.getElementById('qltc-notify-guide-box');
    if (gGuide) gGuide.style.display = mode === 'gmail' ? 'block' : 'none';
    if (gBtn) gBtn.classList.toggle('active', mode === 'gmail');
    if (nBtn) nBtn.classList.toggle('active', mode === 'notify');
    if (gPill) gPill.textContent = mode === 'gmail' ? 'ĐANG BẬT' : 'TẮT';
    if (nPill) nPill.textContent = mode === 'notify' ? 'ĐANG BẬT' : 'TẮT';
    if (guide) guide.style.display = mode === 'notify' ? 'block' : 'none';

    const hBtn = document.getElementById('qh-btn-gmail');
    if (hBtn && !hBtn.classList.contains('is-loading') && !hBtn.classList.contains('is-done')) {
      const ico = hBtn.querySelector('.qh-act-ico');
      const lbl = hBtn.querySelector('.qh-act-lbl');
      if (mode === 'notify') {
        if (ico) ico.textContent = '⚡';
        if (lbl) lbl.textContent = 'Tự động ĐT';
      } else {
        if (ico) ico.textContent = '🔄';
        if (lbl) lbl.textContent = 'Quét Gmail';
      }
    }
  }

  function init() {
    injectStyles();
    mountSettingsPanel();
    enhanceIncomeSourceField();
    setTimeout(() => { mountSettingsPanel(); enhanceIncomeSourceField(); syncModeUI(); }, 900);
    setTimeout(syncModeUI, 1800);
  }

  window.QLTC_AUTOSYNC = {
    getMode: getAutoSyncMode,
    setMode: setAutoSyncMode,
    openSettings: openAutoSyncSettings,
    syncUI: syncModeUI,
    jumpUnclassified: jumpToUnclassified,
    endpointUrl: RPC_URL,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
