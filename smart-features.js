(function () {
  const BRIDGE_KEY = 'qltc_gmail_bridge_cfg_v1';

  function loadBridgeCfg() {
    try { return JSON.parse(localStorage.getItem(BRIDGE_KEY) || '{}') || {}; } catch (_) { return {}; }
  }
  function saveBridgeCfg(cfg) {
    try { localStorage.setItem(BRIDGE_KEY, JSON.stringify(cfg)); } catch (_) {}
  }

  function isUnclassifiedTx(tx) {
    const c = String((tx && tx.category) || '').trim().toLowerCase();
    return !c || c === 'cpl' || c === 'chưa phân loại' || c === 'chua phan loai' || c === 'khác' || c === 'khac';
  }

  function getTxs() {
    return (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
  }

  function getCats(type) {
    const s = (window.appState && window.appState.settings) || {};
    if (type === 'income') {
      const list = Array.isArray(s.incomeCategories) && s.incomeCategories.length
        ? s.incomeCategories
        : ['Lương', 'Thưởng', 'Thu nhập phụ', 'Đầu tư', 'Thu khác'];
      return list.map((c) => typeof c === 'string' ? c : (c.name || c.label || String(c))).filter(Boolean);
    }
    const list = Array.isArray(s.expenseCategories) && s.expenseCategories.length
      ? s.expenseCategories
      : ['Ăn uống', 'Nhà ở', 'Di chuyển', 'Mua sắm', 'Hóa đơn', 'Sức khỏe', 'Giải trí', 'Gia đình', 'Chi khác'];
    return list.map((c) => typeof c === 'string' ? c : (c.name || c.label || String(c))).filter(Boolean);
  }

  function fmtVnd(n) {
    return (Number(n) || 0).toLocaleString('vi-VN') + ' ₫';
  }

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function injectStyles() {
    if (document.getElementById('qltc-smart-css')) return;
    const style = document.createElement('style');
    style.id = 'qltc-smart-css';
    style.textContent = `
      #toast-container, .toast-container, [id*="toast"] { margin-bottom: 44px !important; }

      .qltc-fab-bar {
        display: none !important; position: fixed; left: 54px; bottom: 78px; z-index: 9001;
        display: inline-flex; flex-wrap: nowrap; gap: 6px; align-items: center;
      }
      .qltc-fab-bar .qltc-lbl-desk { display: none; }
      @media (min-width: 768px) {
        .qltc-fab-bar { display: none !important; }
        .qltc-fab-bar .qltc-lbl-desk { display: inline; }
      }

      .qltc-pill-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 7px 11px; border-radius: 999px;
        background: rgba(6, 31, 43, 0.94); color: #fde68a;
        border: 1px solid rgba(251, 191, 36, 0.45);
        font-size: 11px; font-weight: 700; cursor: pointer;
        backdrop-filter: blur(8px);
        box-shadow: 0 8px 24px rgba(0,0,0,0.35);
      }
      .qltc-pill-btn.gmail { color: #93c5fd; border-color: rgba(96,165,250,0.45); }
      html[data-qltc-theme="light"] .qltc-pill-btn {
        background: #ffffff; color: #b45309; border-color: #fcd34d;
      }
      html[data-qltc-theme="light"] .qltc-pill-btn.gmail {
        color: #1d4ed8; border-color: #93c5fd;
      }
      html[data-qltc-theme="rose"] .qltc-pill-btn {
        background: #fff1f5; color: #be123c; border-color: #fb7185;
      }
      #qltc-tx-badge {
        background: #ef4444; color: #fff; font-size: 10px; font-weight: 800;
        padding: 1px 6px; border-radius: 999px; display: none;
      }

      #qltc-unclass-strip {
        position: fixed; top: 10px; left: 50%; transform: translateX(-50%);
        z-index: 9010; display: none; align-items: center; gap: 10px;
        padding: 8px 14px; border-radius: 999px;
        background: rgba(120, 53, 15, 0.95); color: #fef3c7;
        border: 1px solid rgba(251, 191, 36, 0.65);
        font-size: 12px; font-weight: 700; cursor: pointer;
        box-shadow: 0 12px 32px rgba(0,0,0,0.45);
        max-width: calc(100vw - 24px);
      }
      #qltc-unclass-strip button {
        background: #f59e0b; color: #1c1917; border: none; border-radius: 999px;
        padding: 3px 10px; font-size: 11px; font-weight: 800; cursor: pointer;
      }

      .qltc-modal-backdrop {
        position: fixed; inset: 0; z-index: 99990;
        background: rgba(2, 6, 23, 0.72); backdrop-filter: blur(5px);
        display: none; align-items: center; justify-content: center; padding: 12px;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .qltc-modal-card {
        width: 100%; max-width: 720px; max-height: 88vh;
        display: flex; flex-direction: column;
        background: #061f2b; color: #e6f6f9;
        border: 1px solid rgba(45,212,191,0.35); border-radius: 18px;
        box-shadow: 0 24px 64px rgba(0,0,0,0.65); overflow: hidden;
      }
      .qltc-modal-card.narrow { max-width: 440px; }
      html[data-qltc-theme="light"] .qltc-modal-card {
        background: #ffffff; color: #0f172a; border-color: #cbd5e1;
      }
      html[data-qltc-theme="rose"] .qltc-modal-card {
        background: #fff1f5; color: #4c0519; border-color: #f9a8d4;
      }
      .qe-head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 14px 16px; border-bottom: 1px solid rgba(148,163,184,0.22);
      }
      .qe-toolbar {
        display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 16px;
        border-bottom: 1px solid rgba(148,163,184,0.16);
      }
      .qe-tab {
        padding: 5px 10px; border-radius: 999px; font-size: 11px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent;
        color: inherit; cursor: pointer;
      }
      .qe-tab.active { background: #14b8a6; color: #fff; border-color: transparent; }
      html[data-qltc-theme="rose"] .qe-tab.active { background: #e11d48; }
      .qe-search {
        flex: 1; min-width: 140px; padding: 5px 10px; border-radius: 999px;
        border: 1px solid rgba(148,163,184,0.35); background: rgba(15,23,42,0.25);
        color: inherit; font-size: 12px; outline: none;
      }
      .qe-list { overflow-y: auto; padding: 10px 16px; flex: 1; }
      .qe-row {
        display: grid; grid-template-columns: 1fr auto; gap: 8px;
        padding: 10px 12px; border-radius: 12px; margin-bottom: 8px;
        background: rgba(148,163,184,0.08); border: 1px solid rgba(148,163,184,0.2);
      }
      .qe-edit-grid {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;
        padding: 14px 16px;
      }
      @media (max-width: 520px) { .qe-edit-grid { grid-template-columns: 1fr; } }
      .qe-field label { display: block; font-size: 11px; font-weight: 700; opacity: 0.78; margin-bottom: 3px; }
      .qe-field input, .qe-field select {
        width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 9px;
        border: 1px solid rgba(148,163,184,0.35); background: rgba(15,23,42,0.2);
        color: inherit; font-size: 13px;
      }
      html[data-qltc-theme="light"] .qe-field input,
      html[data-qltc-theme="light"] .qe-field select { background: #f8fafc; }
      html[data-qltc-theme="rose"] .qe-field input,
      html[data-qltc-theme="rose"] .qe-field select { background: #ffffff; }
      .qe-btn {
        padding: 6px 12px; border-radius: 9px; font-size: 12px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent;
        color: inherit; cursor: pointer;
      }
      .qe-btn-primary { background: #10b981; color: #fff; border-color: transparent; }
      .qe-btn-danger { background: rgba(244,63,94,0.18); color: #fb7185; border-color: rgba(244,63,94,0.45); }
    `;
    document.head.appendChild(style);
  }

  let activeFilter = 'unclassified';
  let searchQuery = '';
  let editingTxId = null;

  async function runInstantGmailScan() {
    const cfg = loadBridgeCfg();
    const url = (cfg.url || '').trim();
    const token = (cfg.token || '').trim();
    if (!url || !token) {
      openGmailConfigModal();
      return;
    }
    const btn = document.getElementById('qltc-gmail-btn');
    const oldHtml = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<span>⏳</span><span>Đang quét...</span>'; }
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token })
      });
      const json = JSON.parse(await res.text());
      if (json && json.ok) {
        notify(json.message || 'Đã quét Gmail xong!', 'success');
        if (typeof window.fetchGasSnapshot === 'function') {
          await window.fetchGasSnapshot(false, false);
        }
        updateUnclassifiedUI();
      } else {
        notify((json && json.error) || 'Không quét được Gmail.', 'error');
      }
    } catch (err) {
      notify('Lỗi kết nối cầu nối Gmail: ' + (err.message || err), 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = oldHtml; }
    }
  }

  function openGmailConfigModal() {
    const modal = document.getElementById('qltc-gmail-modal');
    if (!modal) return;
    const cfg = loadBridgeCfg();
    document.getElementById('qg-url').value = cfg.url || '';
    document.getElementById('qg-token').value = cfg.token || '';
    modal.style.display = 'flex';
  }

  function buildUI() {
    if (document.getElementById('qltc-tx-fab')) return;

    const strip = document.createElement('div');
    strip.id = 'qltc-unclass-strip';
    strip.innerHTML = `<span id="qltc-unclass-text"></span><button type="button">Phân loại ngay</button>`;
    document.body.appendChild(strip);

    const bar = document.createElement('div');
    bar.className = 'qltc-fab-bar';
    bar.innerHTML = `
      <button id="qltc-tx-fab" type="button" class="qltc-pill-btn"><span>✏️</span><span>Sửa</span><span class="qltc-lbl-desk">&nbsp;Thu/Chi</span><span id="qltc-tx-badge">0</span></button>
      <button id="qltc-gmail-btn" type="button" class="qltc-pill-btn gmail" title="Bấm để quét Gmail ngay • Giữ/chuột phải để cấu hình"><span>🔄</span><span class="qltc-lbl-desk">Quét&nbsp;</span><span>Gmail</span></button>
    `;
    document.body.appendChild(bar);

    const modal = document.createElement('div');
    modal.id = 'qltc-editor-modal';
    modal.className = 'qltc-modal-backdrop';
    modal.innerHTML = `
      <div class="qltc-modal-card">
        <div class="qe-head">
          <div style="font-size:15px;font-weight:800;">Sửa trực tiếp & Phân loại Thu / Chi</div>
          <button id="qe-close" type="button" class="qe-btn">Đóng ×</button>
        </div>
        <div id="qe-toolbar-wrap" class="qe-toolbar">
          <button type="button" class="qe-tab active" data-filter="unclassified">Chưa phân loại</button>
          <button type="button" class="qe-tab" data-filter="expense">Chi tiêu</button>
          <button type="button" class="qe-tab" data-filter="income">Thu nhập</button>
          <button type="button" class="qe-tab" data-filter="all">Tất cả</button>
          <input id="qe-search" class="qe-search" type="search" placeholder="Tìm ghi chú, ví, hạng mục..." />
        </div>
        <div id="qe-body" class="qe-list"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const gmailModal = document.createElement('div');
    gmailModal.id = 'qltc-gmail-modal';
    gmailModal.className = 'qltc-modal-backdrop';
    gmailModal.innerHTML = `
      <div class="qltc-modal-card narrow">
        <div class="qe-head">
          <div style="font-size:15px;font-weight:800;">Cấu hình nút Quét Gmail ngay</div>
          <button id="qg-close" type="button" class="qe-btn">Đóng ×</button>
        </div>
        <div style="padding:14px 16px;font-size:12px;line-height:1.5;opacity:0.86;">
          Dán URL <code>/exec</code> sau khi triển khai <strong>gmail-to-supabase.gs</strong> (dạng Ứng dụng web) và đúng <code>TRIGGER_TOKEN</code> bạn đã đặt trong Script Properties. Thông tin chỉ lưu trên trình duyệt này.
        </div>
        <div class="qe-edit-grid" style="grid-template-columns:1fr;padding-top:0;">
          <div class="qe-field">
            <label>Web App URL (.../exec)</label>
            <input id="qg-url" type="url" placeholder="https://script.google.com/macros/s/.../exec" />
          </div>
          <div class="qe-field">
            <label>TRIGGER_TOKEN (mã bảo mật tự đặt)</label>
            <input id="qg-token" type="password" placeholder="Nhập mã bí mật của riêng bạn" />
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;padding:6px 16px 16px;">
          <button id="qg-save" type="button" class="qe-btn qe-btn-primary">Lưu & Quét ngay</button>
        </div>
      </div>
    `;
    document.body.appendChild(gmailModal);

    const openEditor = (filter = 'unclassified') => {
      activeFilter = filter;
      editingTxId = null;
      modal.style.display = 'flex';
      syncTabs();
      renderBody();
    };

    document.getElementById('qltc-tx-fab').addEventListener('click', () => {
      const cnt = getUnclassifiedCounts().total;
      openEditor(cnt > 0 ? 'unclassified' : 'all');
    });
    const gBtn = document.getElementById('qltc-gmail-btn');
    gBtn.addEventListener('click', runInstantGmailScan);
    gBtn.addEventListener('contextmenu', (e) => { e.preventDefault(); openGmailConfigModal(); });

    strip.addEventListener('click', () => openEditor('unclassified'));
    modal.querySelector('#qe-close').addEventListener('click', () => { modal.style.display = 'none'; });
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    gmailModal.querySelector('#qg-close').addEventListener('click', () => { gmailModal.style.display = 'none'; });
    gmailModal.addEventListener('click', (e) => { if (e.target === gmailModal) gmailModal.style.display = 'none'; });
    document.getElementById('qg-save').addEventListener('click', () => {
      const url = document.getElementById('qg-url').value.trim();
      const token = document.getElementById('qg-token').value.trim();
      if (!url || !token) return notify('Vui lòng nhập đủ URL /exec và TRIGGER_TOKEN.', 'warn');
      saveBridgeCfg({ url, token });
      gmailModal.style.display = 'none';
      runInstantGmailScan();
    });

    modal.querySelectorAll('.qe-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-filter');
        editingTxId = null;
        syncTabs();
        renderBody();
      });
    });

    modal.querySelector('#qe-search').addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderBody();
    });

    function mountSmartMenuBtns() {
      const slot = document.getElementById('qltc-menu-extras');
      if (!slot || document.getElementById('qltc-menu-edit-btn')) return;

      const editBtn = document.createElement('button');
      editBtn.id = 'qltc-menu-edit-btn';
      editBtn.type = 'button';
      editBtn.className = 'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer';
      editBtn.innerHTML = '<span class="flex items-center gap-2.5"><span>✏️</span><span>Sửa &amp; Phân loại Thu/Chi</span></span><span id="qltc-menu-tx-badge" style="display:none;background:#ef4444;color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;">0</span>';
      editBtn.addEventListener('click', () => {
        const sb = document.getElementById('sidebar');
        if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
        const cnt = getUnclassifiedCounts().total;
        openEditor(cnt > 0 ? 'unclassified' : 'all');
      });
      slot.appendChild(editBtn);

      const gRow = document.createElement('div');
      gRow.className = 'flex items-center gap-1';
      gRow.innerHTML = `
        <button id="qltc-menu-gmail-btn" type="button" class="flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer">
          <span>🔄</span><span>Quét Gmail ngay</span>
        </button>
        <button id="qltc-menu-gmail-cfg" type="button" title="Cài đặt URL/Token Gmail" class="px-2.5 py-2 rounded-xl text-xs text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 cursor-pointer">⚙️</button>
      `;
      slot.appendChild(gRow);
      gRow.querySelector('#qltc-menu-gmail-btn').addEventListener('click', () => {
        const sb = document.getElementById('sidebar');
        if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
        runInstantGmailScan();
      });
      gRow.querySelector('#qltc-menu-gmail-cfg').addEventListener('click', () => {
        const sb = document.getElementById('sidebar');
        if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
        openGmailConfigModal();
      });
    }
    setTimeout(mountSmartMenuBtns, 650);
    window.QLTC_EDITOR = { open: openEditor, refreshBadges: updateUnclassifiedUI, scanGmailNow: runInstantGmailScan, configGmailBridge: openGmailConfigModal };
  }

  function syncTabs() {
    document.querySelectorAll('#qltc-editor-modal .qe-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === activeFilter);
    });
  }

  function getUnclassifiedCounts() {
    const txs = getTxs();
    let chi = 0, thu = 0;
    txs.forEach((tx) => {
      if (isUnclassifiedTx(tx)) {
        if (tx.type === 'income') thu++;
        else chi++;
      }
    });
    return { chi, thu, total: chi + thu };
  }

  function updateUnclassifiedUI() {
    const { chi, thu, total } = getUnclassifiedCounts();
    const badge = document.getElementById('qltc-tx-badge');
    const menuBadge = document.getElementById('qltc-menu-tx-badge');
    if (menuBadge) { menuBadge.textContent = String(total); menuBadge.style.display = total > 0 ? 'inline-block' : 'none'; }
    const strip = document.getElementById('qltc-unclass-strip');
    const text = document.getElementById('qltc-unclass-text');
    if (badge) {
      badge.textContent = String(total);
      badge.style.display = total > 0 ? 'inline-block' : 'none';
    }
    if (strip && text) {
      if (total > 0) {
        const parts = [];
        if (chi > 0) parts.push(`${chi} Chi`);
        if (thu > 0) parts.push(`${thu} Thu`);
        text.textContent = `Cần phân loại: ${parts.join(' • ')}`;
        strip.style.display = 'inline-flex';
      } else {
        strip.style.display = 'none';
      }
    }
  }

  function renderBody() {
    const body = document.getElementById('qe-body');
    const tb = document.getElementById('qe-toolbar-wrap');
    if (!body) return;

    if (editingTxId) {
      const tx = getTxs().find((t) => String(t.id) === String(editingTxId));
      if (!tx) { editingTxId = null; return renderBody(); }
      if (tb) tb.style.display = 'none';
      const cats = getCats(tx.type === 'income' ? 'income' : 'expense');
      body.innerHTML = `
        <div class="qe-edit-grid">
          <div class="qe-field">
            <label>Loại giao dịch</label>
            <select id="qe-f-type">
              <option value="expense" ${tx.type !== 'income' ? 'selected' : ''}>Chi tiêu</option>
              <option value="income" ${tx.type === 'income' ? 'selected' : ''}>Thu nhập</option>
            </select>
          </div>
          <div class="qe-field">
            <label>Ngày</label>
            <input id="qe-f-date" type="date" value="${esc(tx.date)}" />
          </div>
          <div class="qe-field">
            <label>Số tiền (VNĐ)</label>
            <input id="qe-f-amount" type="number" min="0" step="1000" value="${Number(tx.amount) || 0}" />
          </div>
          <div class="qe-field">
            <label>Ví / Tài khoản</label>
            <input id="qe-f-account" type="text" value="${esc(tx.account)}" placeholder="VD: Tiền mặt, BIDV, VCB" />
          </div>
          <div class="qe-field">
            <label>Hạng mục</label>
            <select id="qe-f-cat">
              ${cats.map((c) => `<option value="${esc(c)}" ${c === tx.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}
              ${!cats.includes(tx.category) && tx.category ? `<option value="${esc(tx.category)}" selected>${esc(tx.category)}</option>` : ''}
            </select>
          </div>
          <div class="qe-field">
            <label>Ghi chú</label>
            <input id="qe-f-note" type="text" value="${esc(tx.note)}" />
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:space-between;padding:8px 16px 14px;">
          <button id="qe-btn-del" type="button" class="qe-btn qe-btn-danger">Xóa khoản này</button>
          <div style="display:flex;gap:8px;">
            <button id="qe-btn-cancel" type="button" class="qe-btn">Quay lại</button>
            <button id="qe-btn-save" type="button" class="qe-btn qe-btn-primary">Lưu thay đổi</button>
          </div>
        </div>
      `;

      document.getElementById('qe-f-type').addEventListener('change', (e) => {
        const newCats = getCats(e.target.value);
        document.getElementById('qe-f-cat').innerHTML = newCats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      });

      document.getElementById('qe-btn-cancel').addEventListener('click', () => {
        editingTxId = null;
        if (tb) tb.style.display = 'flex';
        renderBody();
      });

      document.getElementById('qe-btn-save').addEventListener('click', async () => {
        const updated = {
          ...tx,
          type: document.getElementById('qe-f-type').value,
          date: document.getElementById('qe-f-date').value,
          amount: Math.max(0, Math.round(Number(document.getElementById('qe-f-amount').value) || 0)),
          account: document.getElementById('qe-f-account').value.trim(),
          category: document.getElementById('qe-f-cat').value,
          note: document.getElementById('qe-f-note').value.trim()
        };
        if (typeof window.postGasAction === 'function') {
          await window.postGasAction('updateTransaction', { transaction: updated }, true);
        }
        editingTxId = null;
        if (tb) tb.style.display = 'flex';
        updateUnclassifiedUI();
        renderBody();
      });

      document.getElementById('qe-btn-del').addEventListener('click', async () => {
        if (!confirm('Xóa giao dịch này?')) return;
        if (typeof window.postGasAction === 'function') {
          await window.postGasAction('deleteTransaction', { id: tx.id }, true);
        }
        editingTxId = null;
        if (tb) tb.style.display = 'flex';
        updateUnclassifiedUI();
        renderBody();
      });
      return;
    }

    if (tb) tb.style.display = 'flex';
    const list = getTxs()
      .filter((tx) => {
        if (activeFilter === 'unclassified') return isUnclassifiedTx(tx);
        if (activeFilter === 'income') return tx.type === 'income';
        if (activeFilter === 'expense') return tx.type !== 'income';
        return true;
      })
      .filter((tx) => {
        if (!searchQuery) return true;
        return `${tx.note} ${tx.category} ${tx.account} ${tx.date}`.toLowerCase().includes(searchQuery);
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!list.length) {
      body.innerHTML = `<div style="text-align:center;padding:32px 12px;opacity:0.75;font-size:13px;">${activeFilter === 'unclassified' ? 'Tuyệt vời! Không còn khoản Thu hay Chi nào chưa phân loại.' : 'Không có giao dịch phù hợp.'}</div>`;
      return;
    }

    body.innerHTML = list.slice(0, 120).map((tx) => {
      const isInc = tx.type === 'income';
      const unclass = isUnclassifiedTx(tx);
      return `
        <div class="qe-row">
          <div>
            <div style="font-size:13px;font-weight:700;">
              <span style="color:${isInc ? '#34d399' : '#fb7185'};">${isInc ? '+' : '-'}${fmtVnd(tx.amount)}</span>
              <span style="font-size:11px;margin-left:6px;padding:1px 6px;border-radius:999px;background:${unclass ? 'rgba(245,158,11,0.22)' : 'rgba(148,163,184,0.18)'};color:${unclass ? '#fbbf24' : 'inherit'};">${esc(tx.category || 'Chưa phân loại')}</span>
            </div>
            <div style="font-size:11px;opacity:0.78;margin-top:3px;">${esc(tx.date)} • ${esc(tx.account || 'Chưa rõ ví')} • ${esc(tx.note || '(không ghi chú)')}</div>
          </div>
          <div style="display:flex;align-items:center;">
            <button type="button" class="qe-btn" data-edit-id="${esc(tx.id)}">Sửa</button>
          </div>
        </div>
      `;
    }).join('');

    body.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingTxId = btn.getAttribute('data-edit-id');
        renderBody();
      });
    });
  }

  function init() {
    injectStyles();
    buildUI();
    updateUnclassifiedUI();
    setInterval(updateUnclassifiedUI, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
