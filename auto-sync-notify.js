(function () {
  if (!document.getElementById('qltc-auto-guide-collapse-style')) {
    const _st = document.createElement('style');
    _st.id = 'qltc-auto-guide-collapse-style';
    _st.textContent = `
      details.qltc-guide-fold > summary {
        list-style: none;
        display: flex !important;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 4px 2px;
        cursor: pointer;
      }
      details.qltc-guide-fold > summary::-webkit-details-marker { display: none; }
      details.qltc-guide-fold > summary::after {
        content: 'Mở rộng ▾';
        flex-shrink: 0;
        font-size: 10.5px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.16);
        color: #38bdf8;
        border: 1px solid rgba(56, 189, 248, 0.35);
        white-space: nowrap;
      }
      html:not(.dark) details.qltc-guide-fold > summary::after {
        background: #e0f2fe;
        color: #0369a1;
        border-color: #7dd3fc;
      }
      details.qltc-guide-fold[open] > summary::after {
        content: 'Thu gọn ▴';
        background: rgba(148, 163, 184, 0.18);
        color: #cbd5e1;
        border-color: rgba(148, 163, 184, 0.35);
      }
      html:not(.dark) details.qltc-guide-fold[open] > summary::after {
        background: #f1f5f9;
        color: #334155;
        border-color: #cbd5e1;
      }
    `;
    document.head.appendChild(_st);
  }

  const MODE_KEY = 'qltc_auto_sync_method_v1'; // 'gmail' | 'notify'
  const RPC_URL = 'https://ervqeejnzufxosvtecwe.supabase.co/rest/v1/rpc/ingest_raw_sms';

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

  async function setAutoSyncMode(mode, skipConfirm = false) {
    if (mode !== 'gmail' && mode !== 'notify') return;
    const current = getAutoSyncMode();
    if (mode === current) return;
    if (!skipConfirm) {
      const msg = mode === 'notify'
        ? 'Bạn có chắc muốn chuyển sang "Android: Thông báo OTT miễn phí"?\n\nHệ thống sẽ TẮT chế độ Gmail để tránh quét trùng giao dịch.'
        : 'Bạn có chắc muốn chuyển sang "Gmail — Tối ưu nhất"?\n\nHệ thống sẽ TẮT chế độ Android OTT để tránh quét trùng giao dịch.';
      if (!confirm(msg)) return;
    }
    try { localStorage.setItem(MODE_KEY, mode); } catch (_) {}
    if (window.appState) {
      window.appState.settings = window.appState.settings || {};
      window.appState.settings.autoSyncMethod = mode;
    }
    syncModeUI();
    try {
      if (typeof window.postGasAction === 'function') {
        await window.postGasAction('updateSettings', { autoSyncMethod: mode }, true);
      }
    } catch (_) {}
    notify(
      mode === 'notify'
        ? 'Đã bật Android Thông báo OTT miễn phí (đã tự tắt Gmail để chống quét trùng).'
        : 'Đã bật Gmail tối ưu nhất (đã tự tắt Android OTT để chống quét trùng).',
      'success'
    );
  }

  function openAutoSyncSettings() {
    if (typeof window.switchView === 'function') window.switchView('assets');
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
    const search = document.getElementById('tx-search');
    if (search) search.value = '';
    const month = document.getElementById('select-month');
    if (month) month.value = 'ALL';
    if (typeof window.renderTransactionsView === 'function') window.renderTransactionsView();
    setTimeout(() => {
      const isMob = window.innerWidth < 768;
      const target = (isMob ? document.getElementById('tx-mobile-list') : document.getElementById('tx-tbody')) || document.getElementById('tx-tbody') || document.getElementById('tx-mobile-list') || document.getElementById('tx-filter-type');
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


  function getSb() {
    return (window.SUPABASE_ADAPTER && typeof window.SUPABASE_ADAPTER.getClient === 'function')
      ? window.SUPABASE_ADAPTER.getClient()
      : null;
  }

  function genRandomToken() {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let out = 'tok_';
    for (let i = 0; i < 16; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  async function copyText(txt, okMsg) {
    try {
      await navigator.clipboard.writeText(txt);
      notify(okMsg || 'Đã copy!', 'success');
    } catch (_) {
      prompt('Copy nội dung bên dưới:', txt);
    }
  }

  async function loadMyToken() {
    const sb = getSb();
    const out = document.getElementById('qltc-my-token');
    const jsonEl = document.getElementById('qltc-sample-json');
    if (!sb || !out) return null;
    try {
      const { data: uData } = await sb.auth.getUser();
      const user = uData && uData.user;
      if (!user) { out.textContent = '(Đăng nhập để xem mã)'; return null; }
      const { data, error } = await sb
        .from('notify_tokens')
        .select('token, active')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('created_at', { ascending: false })
        .limit(1);
      if (error) {
        out.textContent = 'Chưa chạy schema-ingest-raw-sms.sql';
        return null;
      }
      const tok = data && data[0] ? data[0].token : '';
      out.textContent = tok || 'Chưa tạo mã — bấm "Tạo mã tự động"';
      if (jsonEl) {
        jsonEl.textContent = JSON.stringify({
          p_token: tok || 'MA_CUA_BAN',
          p_raw_text: '[not_text]'
        }, null, 2);
      }
      return tok;
    } catch (_) {
      return null;
    }
  }

  async function createMyToken(rotate = false) {
    const sb = getSb();
    if (!sb) return notify('Chưa kết nối Supabase.', 'warn');
    if (rotate && !confirm('Đổi mã mới sẽ làm mã cũ ngừng hoạt động. Bạn cần dán lại mã mới vào MacroDroid. Tiếp tục?')) return;
    const btn = document.getElementById('qltc-btn-gen-tok');
    if (btn) { btn.disabled = true; btn.textContent = 'Đang tạo...'; }
    try {
      const { data: uData } = await sb.auth.getUser();
      const user = uData && uData.user;
      if (!user) return notify('Vui lòng đăng nhập trước.', 'warn');
      if (rotate) {
        await sb.from('notify_tokens').update({ active: false }).eq('user_id', user.id);
      }
      // Attach household_id automatically if user is approved in Couple Mode
      let hid = null;
      let lbl = '';
      try {
        const { data: ap } = await sb
          .from('approved_users')
          .select('household_id, display_label')
          .eq('email', (user.email || '').toLowerCase())
          .maybeSingle();
        if (ap) { hid = ap.household_id || null; lbl = ap.display_label || ''; }
      } catch (_) {}
      const newTok = genRandomToken();
      const { error } = await sb.from('notify_tokens').insert({
        token: newTok,
        user_id: user.id,
        household_id: hid,
        owner_label: lbl,
        active: true
      });
      if (error) return notify('Không tạo được mã: ' + error.message, 'error');
      notify('Đã tạo mã tự động riêng của bạn!', 'success');
      await loadMyToken();
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔑 Tạo / Đổi mã'; }
    }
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
    const viewSettings = document.getElementById('view-assets');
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
          <div style="font-size:13px;font-weight:800;">📧 Gmail — Tối ưu nhất (iPhone &amp; Android) <span class="qltc-mode-pill" id="qltc-pill-gmail">TẮT</span></div>
          <div style="font-size:11.5px;opacity:0.82;margin-top:4px;line-height:1.4;">Miễn phí 100%, không mất 700đ/tin SMS. Tự động 24/7 cho Timo và các ngân hàng gửi email biến động số dư.</div>
        </button>

        <button type="button" class="qltc-mode-opt" id="qltc-mode-notify" data-mode="notify">
          <div style="font-size:13px;font-weight:800;">🤖 Android: Thông báo OTT miễn phí <span class="qltc-mode-pill" id="qltc-pill-notify">TẮT</span></div>
          <div style="font-size:11.5px;opacity:0.82;margin-top:4px;line-height:1.4;">Miễn phí 100% (tắt SMS Banking). Bắt trực tiếp thông báo OTT từ VCB, MB, TCB, BIDV, MoMo... qua MacroDroid.</div>
        </button>
      </div>

      <div id="qltc-gmail-guide-box" style="margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.3);font-size:12px;line-height:1.55;display:none;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div style="font-weight:800;color:#818cf8;">📧 Hướng dẫn cài Gmail tự động (cho người mới — làm 1 lần)</div>
          <a href="./gmail-to-supabase.gs" download="gmail-to-supabase.gs" style="display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:10px;background:#6366f1;color:#fff;font-size:11.5px;font-weight:700;text-decoration:none;cursor:pointer;">⬇️ Tải code gmail-to-supabase.gs</a>
        </div>
        <details class="qltc-guide-fold" id="qltc-supported-banks-list" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.55);border:1px solid rgba(99,102,241,0.32);font-size:11.5px;">
          <summary style="cursor:pointer;font-weight:800;color:#a5b4fc;">🏦 Danh sách 17 ngân hàng tự động quét (không cần điền BANK_EMAILS)</summary>
          <div style="margin-top:6px;line-height:1.55;opacity:0.9;">
            <strong>1. Timo:</strong> support@timo.vn, care@timo.vn, no-reply@timo.vn<br>
            <strong>2. Vietcombank:</strong> vcbdigibank@info.vietcombank.com.vn, info@vietcombank.com.vn, digibank@info.vietcombank.com.vn<br>
            <strong>3. Techcombank:</strong> no-reply@techcombank.com.vn, hotrodoanhnghiep@techcombank.com.vn<br>
            <strong>4. BIDV:</strong> bidvsmartbanking@bidv.com.vn, info@bidv.com.vn<br>
            <strong>5. MB Bank:</strong> mbebanking@mbbank.com.vn, no-reply@mbbank.com.vn<br>
            <strong>6. VietinBank:</strong> ebanking@vietinbank.vn, no-reply@vietinbank.vn<br>
            <strong>7. ACB:</strong> mailalert@acb.com.vn<br>
            <strong>8. VPBank:</strong> no-reply@vpbank.com.vn, vpbankonline@vpbank.com.vn, customercare@vpbank.com.vn, customercare@care.vpb.com.vn<br>
            <strong>9. TPBank:</strong> noreply@tpb.com.vn, dichvu_khachhang@tpb.com.vn<br>
            <strong>10. Sacombank:</strong> no-reply@sacombank.com, ask@sacombank.com<br>
            <strong>11. Cake:</strong> no-reply@cake.vn, noreply@cake.vn, chat@cake.vn<br>
            <strong>12. Agribank:</strong> no-reply@agribank.com.vn, agribankemobilebanking@agribank.com.vn<br>
            <strong>13. SHB:</strong> no-reply@shb.com.vn, cskh@shb.com.vn<br>
            <strong>14. MSB:</strong> no-reply@msb.com.vn, noreply@msb.com.vn<br>
            <strong>15. HDBank:</strong> no-reply@hdbank.com.vn, info@hdbank.com.vn<br>
            <strong>16. OCB:</strong> no-reply@ocb.com.vn, noreply@ocb.com.vn<br>
            <strong>17. VIB:</strong> no-reply@vib.com.vn, dvkh247@vib.com.vn<br>
            <div style="margin-top:4px;font-size:10.5px;opacity:0.75;">* Chỉ cần điền thêm vào <code>BANK_EMAILS</code> nếu ngân hàng của bạn dùng địa chỉ người gửi khác danh sách trên.</div>
          </div>
        </details>

        <details class="qltc-guide-fold" style="margin-bottom:8px;">
          <summary style="cursor:pointer;font-weight:700;color:#a5b4fc;">🚀 4 bước cài nhanh (chỉ mất ~2 phút)</summary>
          <div style="padding:6px 0 0 10px;opacity:0.94;line-height:1.65;">
            <strong>Bước 1 — Bật email biến động số dư trong app NH:</strong><br>
            &nbsp;&nbsp;• <strong>Timo (khuyên dùng):</strong> <em>Hồ sơ / Cài đặt → Thông báo</em> → bật <strong>Email biến động số dư</strong> (miễn phí).<br>
            &nbsp;&nbsp;• <strong>TPBank / ACB / VPBank / Techcombank / MB Bank:</strong> <em>Cài đặt → Thông báo</em> → bật gửi <strong>Email thông báo giao dịch</strong> (nếu gói tài khoản có hỗ trợ).<br>
            <strong>Bước 2 — Dán code vào Google Apps Script:</strong> Bấm nút <strong>⬇️ Tải code gmail-to-supabase.gs</strong> ở trên → mở <a href="https://script.google.com" target="_blank" rel="noopener" style="color:#818cf8;text-decoration:underline;">script.google.com</a> → <strong>Dự án mới (New project)</strong> → xóa code cũ, dán toàn bộ file vừa tải → nhấn <strong>Ctrl + S</strong> lưu.<br>
            <strong>Bước 3 — Điền đúng 3 dòng trong <em>Project Settings → Script Properties</em> (dùng cho mọi tài khoản, KHÔNG cần mật khẩu):</strong><br>
            &nbsp;&nbsp;• <code>SUPABASE_URL</code> → bấm nút <em>Copy SUPABASE_URL</em> bên dưới<br>
            &nbsp;&nbsp;• <code>SUPABASE_ANON_KEY</code> → bấm nút <em>Copy SUPABASE_ANON_KEY</em> bên dưới<br>
            &nbsp;&nbsp;• <code>INGEST_TOKEN</code> → bấm nút <em>Copy INGEST_TOKEN</em> bên dưới (nếu chưa có mã, app tự tạo luôn 1 lần dùng chung cho cả Gmail lẫn Android OTT).<br>
            &nbsp;&nbsp;• <em>Tùy chọn</em> <code>BANK_EMAILS</code> → đã có sẵn 17 ngân hàng VN; chỉ điền thêm nếu cần quét ngân hàng khác.<br>
            <strong>Bước 4 — Bật lịch chạy tự động:</strong> Chọn hàm <strong><code>setupTrigger15Phut</code></strong> → bấm <strong>Run</strong> đúng 1 lần (chọn <em>Review Permissions → Advanced → Allow</em>).<br>
            &nbsp;&nbsp;• <em>Tùy chọn giữ Gmail sạch:</em> Chọn thêm hàm <strong><code>setupTriggerDonDepHangThang</code></strong> → bấm <strong>Run</strong> để tự đưa email đã quét (&gt;30 ngày) vào Thùng rác vào mùng 1 hàng tháng.
          </div>
        </details>

        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;">
          <button id="qltc-gm-copy-url" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(99,102,241,0.45);background:rgba(99,102,241,0.16);color:#a5b4fc;font-size:11px;font-weight:700;cursor:pointer;">Copy SUPABASE_URL</button>
          <button id="qltc-gm-copy-anon" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(99,102,241,0.45);background:rgba(99,102,241,0.16);color:#a5b4fc;font-size:11px;font-weight:700;cursor:pointer;">Copy SUPABASE_ANON_KEY</button>
          <button id="qltc-gm-copy-token" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(16,185,129,0.5);background:rgba(16,185,129,0.18);color:#6ee7b7;font-size:11px;font-weight:700;cursor:pointer;">Copy INGEST_TOKEN</button>
          <button id="qltc-gm-copy-banks" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(30,41,59,0.5);color:inherit;font-size:11px;font-weight:700;cursor:pointer;">Copy mẫu BANK_EMAILS</button>
        </div>
        <div style="font-size:11px;opacity:0.78;margin-top:6px;">💡 Mẹo gọn sạch: Chỉ dùng <strong>1 Gmail duy nhất</strong> cho bộ quét và tắt bớt email quảng cáo ngân hàng để đọc nhanh, chính xác.</div>
      </div>

      <div id="qltc-notify-guide-box" style="margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.3);font-size:12px;line-height:1.55;display:none;">
        <div style="padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.38);margin-bottom:10px;">
          <strong>Tiết kiệm 100% phí SMS:</strong> Trên <strong>Android</strong>, bạn cứ <strong>tắt SMS Banking</strong> (đỡ mất 700đ/tin) và chỉ bật <strong>Thông báo OTT / Push miễn phí</strong> trên app ngân hàng. <em>(Khách dùng iPhone: hãy chọn mục <strong>Gmail</strong> ở bên trái vì Apple khóa quyền đọc thông báo app ngoài.)</em>
        </div>
        <details class="qltc-guide-fold" style="margin-bottom:8px;">
          <summary style="cursor:pointer;font-weight:700;color:#10b981;">🏦 Bước 1: Cách bật trong app từng ngân hàng &amp; ví</summary>
          <div style="padding:6px 0 0 10px;opacity:0.92;">
            • <strong>Vietcombank (VCB Digibank):</strong> <em>Cài đặt → Cài đặt thông báo</em> → bật <strong>Thông báo OTT</strong> (miễn phí).<br>
            • <strong>MB Bank:</strong> <em>Tiện ích / Cài đặt → Thông báo</em> → bật <strong>Thông báo đẩy (Push / OTT)</strong> (miễn phí).<br>
            • <strong>Techcombank Mobile:</strong> <em>Hồ sơ / Cài đặt → Thông báo</em> → bật <strong>Biến động số dư (Push)</strong> (miễn phí).<br>
            • <strong>BIDV SmartBanking:</strong> <em>Cài đặt → Thông báo</em> → bật <strong>Thông báo OTT</strong> (miễn phí).<br>
            • <strong>VietinBank iPay:</strong> <em>Cài đặt → Thông báo</em> → bật <strong>Thông báo OTT</strong> (miễn phí).<br>
            • <strong>ACB ONE / VPBank NEO / TPBank / Sacombank:</strong> <em>Cài đặt → Thông báo / Biến động số dư</em> → bật <strong>Thông báo OTT / Push</strong> (miễn phí).<br>
            • <strong>MoMo / ZaloPay:</strong> <em>Cá nhân → Cài đặt thông báo</em> → bật <strong>Biến động số dư ví</strong>.<br>
            • <strong>Lưu ý Android:</strong> Bật <em>Hiển thị nội dung thông báo</em> (không ẩn chi tiết số tiền) để MacroDroid đọc chuẩn 100%.
          </div>
        </details>
        <div style="padding:7px 10px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.32);margin-bottom:8px;font-size:11.5px;">
          🔒 <strong>Cam kết an toàn:</strong> Không hỏi mật khẩu ngân hàng • Không thu thập OTP • Tự tách số tiền &amp; ngân hàng ngay trên Supabase (mỗi máy chỉ cần gửi <strong>2 dòng</strong>: <code>p_token</code> + nguyên văn tin nhắn).
        </div>
        <details class="qltc-guide-fold" style="margin-top:4px;">
          <summary style="cursor:pointer;font-weight:800;color:#34d399;">⚙️ Bước 2: Mở thông tin kết nối 2 dòng (chỉ copy 1 lần)</summary>
          <div style="padding-top:8px;">
        <div style="font-size:11px;opacity:0.8;margin-bottom:4px;">1) URL Endpoint:</div>
        <div class="qltc-ep-box">
          <span style="flex:1;" id="qltc-ep-url">${esc(RPC_URL)}</span>
          <button id="qltc-copy-ep" type="button" style="padding:4px 10px;border-radius:8px;border:none;background:#10b981;color:#fff;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">Copy URL</button>
        </div>
        <div style="font-size:11px;opacity:0.8;margin:6px 0 4px;">2) Mã <code>p_token</code> riêng của tài khoản này (tự tạo 1 chạm, không cần chủ app cấp tay):</div>
        <div class="qltc-ep-box">
          <span style="flex:1;color:#34d399;font-weight:700;" id="qltc-my-token">Đang kiểm tra...</span>
          <button id="qltc-btn-gen-tok" type="button" style="padding:4px 10px;border-radius:8px;border:none;background:#0ea5e9;color:#fff;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">🔑 Tạo / Đổi mã</button>
          <button id="qltc-copy-tok" type="button" style="padding:4px 10px;border-radius:8px;border:none;background:#10b981;color:#fff;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">Copy mã</button>
        </div>
        <div style="font-size:11px;opacity:0.8;margin:6px 0 4px;">3) Khóa kết nối công khai (<code>apikey</code>) &amp; JSON mẫu điền sẵn:</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <button id="qltc-copy-anon" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(30,41,59,0.5);color:inherit;font-size:11px;font-weight:700;cursor:pointer;">Copy apikey (anon)</button>
          <button id="qltc-copy-json" type="button" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.16);color:#10b981;font-size:11px;font-weight:700;cursor:pointer;">Copy JSON mẫu</button>
          <a href="./TaiChinh2026-OTT-Mau.macro" download="TaiChinh2026-OTT-Mau.macro" style="display:inline-flex;align-items:center;padding:5px 10px;border-radius:8px;border:1px solid rgba(56,189,248,0.45);background:rgba(56,189,248,0.16);color:#38bdf8;font-size:11px;font-weight:700;text-decoration:none;cursor:pointer;">⬇️ Tải file mẫu .macro</a>
        </div>
        <pre id="qltc-sample-json" style="margin:0;padding:8px 10px;border-radius:10px;background:rgba(2,6,23,0.55);color:#cbd5e1;font-size:10.5px;overflow-x:auto;">{}</pre>
          </div>
        </details>
        <details class="qltc-guide-fold" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.32);">
          <summary style="cursor:pointer;font-weight:800;color:#38bdf8;">⚡ Cách nhanh nhất: Import file mẫu .macro vào MacroDroid</summary>
          <div style="padding:6px 0 0 10px;opacity:0.95;line-height:1.65;">
            1. Cài <strong>MacroDroid</strong> (miễn phí trên CH Play) và bấm nút <strong>⬇️ Tải file mẫu .macro</strong> ở mục <em>Bước 2</em> phía trên.<br>
            2. Mở <strong>MacroDroid</strong> → chọn <strong>Import / Export</strong> (hoặc bấm trực tiếp vào file <code>TaiChinh2026-OTT-Mau.macro</code> vừa tải về trên máy) → chọn <strong>Import</strong>.<br>
            3. Vào Macro vừa nhập, chỉnh đúng <strong>2 chỗ</strong> rồi bấm lưu <strong>✓</strong>:<br>
            &nbsp;&nbsp;• <strong>Trigger → Notification Received:</strong> tích lại đúng 1–3 app ngân hàng/ví đang cài trên máy bạn.<br>
            &nbsp;&nbsp;• <strong>Action → HTTP Request:</strong> đổi <code>DAN_ANON_KEY_CUA_BAN_VAO_DAY</code> ở dòng <code>apikey</code> thành mã từ nút <em>Copy apikey (anon)</em>, và đổi <code>DAN_MA_CUA_BAN_VAO_DAY</code> trong <em>Content Body</em> thành mã <code>p_token</code> riêng (nút <em>🔑 Tạo / Đổi mã</em>).
          </div>
        </details>
        <details class="qltc-guide-fold" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.32);">
          <summary style="cursor:pointer;font-weight:800;color:#fbbf24;">✅ Checklist bắt buộc để Android quét được thông báo ngân hàng</summary>
          <div style="padding:6px 0 0 10px;opacity:0.95;line-height:1.65;">
            • <strong>Cấp quyền đọc thông báo:</strong> <em>Cài đặt ĐT → Quyền truy cập thông báo (Notification Access)</em> → bật cho <strong>MacroDroid</strong>.<br>
            • <strong>Hiện đầy đủ nội dung thông báo:</strong> Bật <em>Hiển thị nội dung số tiền</em> trên thanh thông báo (không để chế độ ẩn nội dung).<br>
            • <strong>Tắt tối ưu pin &amp; cho chạy nền:</strong> Vào <em>Cài đặt → Ứng dụng → MacroDroid → Pin</em> → chọn <strong>Không hạn chế (Unrestricted)</strong> và khóa app trong màn hình đa nhiệm (quan trọng với Xiaomi, Oppo, Realme, Vivo, Samsung).<br>
            • <strong>Bật OTT trong app ngân hàng:</strong> Không cần SMS Banking — chỉ cần bật <em>Thông báo OTT / Push</em> miễn phí và kết nối mạng ổn định (4G/Wi‑Fi).<br>
            • <strong>Kiểm tra nhanh 1 lần:</strong> Chuyển thử 1.000đ giữa 2 tài khoản → mở tab <em>Sổ Thu &amp; Chi</em> xem giao dịch có tự nhảy vào chưa.
          </div>
        </details>
        <details class="qltc-guide-fold" style="margin-top:8px;">
          <summary style="cursor:pointer;font-weight:800;color:#94a3b8;">🛠️ Cách tự tạo thủ công (chỉ dùng nếu máy báo lỗi khi Import .macro)</summary>
          <div style="padding:6px 0 0 12px;opacity:0.95;line-height:1.65;">
            <strong>Bước A — Tải app:</strong> Cài <strong>MacroDroid</strong> (miễn phí trên CH Play) → bấm <em>Cấp quyền truy cập thông báo (Notification Access)</em>.<br>
            <strong>Bước B — Tạo Macro mới:</strong> Bấm <strong>+ Add Macro</strong>:<br>
            &nbsp;&nbsp;• <strong>Trigger (màu đỏ):</strong> <em>Device Events → Notification → Notification Received → Select Application(s)</em> → tích các app ngân hàng bạn dùng (VCB, MB, TCB, BIDV, VietinBank, ACB, MoMo, ZaloPay...).<br>
            &nbsp;&nbsp;• <strong>Action (màu xanh dương):</strong> <em>Applications → HTTP Request</em>:<br>
            &nbsp;&nbsp;&nbsp;&nbsp;1. <strong>URL:</strong> dán nút <em>Copy URL</em><br>
            &nbsp;&nbsp;&nbsp;&nbsp;2. <strong>Request Method:</strong> chọn <strong>POST</strong><br>
            &nbsp;&nbsp;&nbsp;&nbsp;3. <strong>Header Params (2 dòng):</strong> <code>Content-Type</code> = <code>application/json</code> và <code>apikey</code> = dán <em>Copy apikey (anon)</em><br>
            &nbsp;&nbsp;&nbsp;&nbsp;4. <strong>Content Body:</strong> chọn <code>application/json</code> → dán nút <em>Copy JSON mẫu</em> (có sẵn <code>p_token</code> + <code>[not_text]</code> — trong MacroDroid có thể bấm nút <code>...</code> → <em>Notification text</em> để chọn)<br>
            <strong>Bước C — Đặt tên &amp; Lưu:</strong> Gõ <em>"Tài Chính 2026 OTT"</em> → bấm nút lưu ✓. Từ giờ tiền về là tự nhảy vào sổ 0đ phí!
          </div>
        </details>
      </div>
    `;

    const firstChild = viewSettings.firstElementChild;
    if (firstChild) viewSettings.insertBefore(card, firstChild);
    else viewSettings.appendChild(card);

    card.querySelector('#qltc-mode-gmail').addEventListener('click', () => setAutoSyncMode('gmail'));
    card.querySelector('#qltc-mode-notify').addEventListener('click', () => setAutoSyncMode('notify'));
    card.querySelector('#qltc-copy-ep').addEventListener('click', () => copyText(RPC_URL, 'Đã copy URL Endpoint!'));
    card.querySelector('#qltc-btn-gen-tok').addEventListener('click', async () => {
      const cur = (document.getElementById('qltc-my-token').textContent || '').trim();
      const hasTok = cur.startsWith('tok_') || (cur && !cur.includes(' ') && !cur.includes('Chưa'));
      await createMyToken(hasTok);
    });
    card.querySelector('#qltc-copy-tok').addEventListener('click', () => {
      const cur = (document.getElementById('qltc-my-token').textContent || '').trim();
      if (!cur || cur.includes(' ')) return notify('Hãy bấm "🔑 Tạo / Đổi mã" trước.', 'warn');
      copyText(cur, 'Đã copy mã p_token riêng!');
    });
    card.querySelector('#qltc-copy-anon').addEventListener('click', () => {
      const key = (window.SUPABASE_CONFIG && (window.SUPABASE_CONFIG.anonKey || window.SUPABASE_CONFIG.SUPABASE_ANON_KEY)) || '';
      if (!key) return notify('Không tìm thấy anon key trong supabase-config.js.', 'warn');
      copyText(key, 'Đã copy apikey (anon) công khai!');
    });
    card.querySelector('#qltc-copy-json').addEventListener('click', () => {
      const txt = (document.getElementById('qltc-sample-json').textContent || '').trim();
      copyText(txt, 'Đã copy JSON mẫu điền sẵn mã!');
    });
    const gmUrlBtn = card.querySelector('#qltc-gm-copy-url');
    if (gmUrlBtn) {
      gmUrlBtn.addEventListener('click', () => {
        const u = (window.SUPABASE_CONFIG && (window.SUPABASE_CONFIG.url || window.SUPABASE_CONFIG.SUPABASE_URL)) || RPC_URL.split('/rest/')[0];
        copyText(u, 'Đã copy SUPABASE_URL!');
      });
    }
    const gmAnonBtn = card.querySelector('#qltc-gm-copy-anon');
    if (gmAnonBtn) {
      gmAnonBtn.addEventListener('click', () => {
        const key = (window.SUPABASE_CONFIG && (window.SUPABASE_CONFIG.anonKey || window.SUPABASE_CONFIG.SUPABASE_ANON_KEY)) || '';
        if (!key) return notify('Không tìm thấy SUPABASE_ANON_KEY trong supabase-config.js.', 'warn');
        copyText(key, 'Đã copy SUPABASE_ANON_KEY!');
      });
    }
    const gmTokBtn = card.querySelector('#qltc-gm-copy-token');
    if (gmTokBtn) {
      gmTokBtn.addEventListener('click', async () => {
        const prev = gmTokBtn.textContent;
        gmTokBtn.disabled = true;
        gmTokBtn.textContent = 'Đang lấy mã...';
        try {
          let tok = await loadMyToken();
          if (!tok) {
            await createMyToken(false);
            tok = await loadMyToken();
          }
          if (!tok) {
            notify('Chưa lấy được INGEST_TOKEN. Hãy đảm bảo đã đăng nhập và chạy schema-ingest-raw-sms.sql trên Supabase.', 'warn');
            return;
          }
          copyText(tok, 'Đã copy INGEST_TOKEN! Dán vào Script Properties nhé.');
        } finally {
          gmTokBtn.disabled = false;
          gmTokBtn.textContent = prev;
        }
      });
    }
    const gmBanksBtn = card.querySelector('#qltc-gm-copy-banks');
    if (gmBanksBtn) {
      gmBanksBtn.addEventListener('click', () => {
        copyText('support@timo.vn', 'Đã copy mẫu BANK_EMAILS (support@timo.vn)!');
      });
    }
    setTimeout(loadMyToken, 500);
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
    if (guide) { guide.style.display = mode === 'notify' ? 'block' : 'none'; if (mode === 'notify') loadMyToken(); }

    const hBtn = document.getElementById('qh-btn-gmail');
    if (hBtn && !hBtn.classList.contains('is-loading') && !hBtn.classList.contains('is-done')) {
      const ico = hBtn.querySelector('.qh-act-ico');
      const lbl = hBtn.querySelector('.qh-act-lbl');
      if (mode === 'notify') {
        if (ico) ico.textContent = '⚡';
        if (lbl) lbl.textContent = 'Android OTT';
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
