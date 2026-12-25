(function () {
  const BRIDGE_KEY = 'qltc_gmail_bridge_cfg_v1';

  function loadBridgeCfg() {
    try { return JSON.parse(localStorage.getItem(BRIDGE_KEY) || '{}') || {}; } catch (_) { return {}; }
  }
  function saveBridgeCfg(cfg) {
    try { localStorage.setItem(BRIDGE_KEY, JSON.stringify(cfg)); } catch (_) {}
  }

  function normVi(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  }

  function isUnclassifiedTx(tx) {
    const c = normVi(tx && tx.category);
    return !c || c === 'cpl' || c.includes('chua phan loai') || c.includes('(cpl)') || c === 'khac' || c.startsWith('khac ') || c === 'thu khac' || c === 'chi khac' || c.includes('chua ro');
  }

  function getTxs() {
    return (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
  }

  function getCats(type) {
    const s = (window.appState && window.appState.settings) || {};
    if (type === 'income') {
      const list = Array.isArray(s.incomeCategories) && s.incomeCategories.length
        ? s.incomeCategories
        : ['Lương', 'Thưởng', 'Thu nhập phụ', 'Đầu tư', 'Hoàn tiền', 'Thu khác'];
      return list.map((c) => typeof c === 'string' ? c : (c.name || c.label || String(c))).filter(Boolean);
    }
    const list = Array.isArray(s.expenseCategories) && s.expenseCategories.length
      ? s.expenseCategories
      : ['Ăn uống', 'Nhà ở', 'Di chuyển', 'Mua sắm', 'Hóa đơn', 'Sức khỏe', 'Giải trí', 'Gia đình', 'Biếu bố mẹ', 'Chi khác'];
    return list.map((c) => typeof c === 'string' ? c : (c.name || c.label || String(c))).filter(Boolean);
  }

  function fmtVnd(n) { return (Number(n) || 0).toLocaleString('vi-VN') + ' ₫'; }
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
      #qltc-unclass-strip {
        position: fixed; top: max(64px, calc(env(safe-area-inset-top) + 56px)); left: 50%; transform: translateX(-50%);
        z-index: 9010; display: none; align-items: center; gap: 10px;
        padding: 8px 14px; border-radius: 999px;
        background: rgba(120, 53, 15, 0.96); color: #fef3c7;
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
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        width: 100vw; height: 100vh; height: 100dvh; z-index: 99999;
        background: rgba(2, 6, 23, 0.78);
        display: none; align-items: center; justify-content: center;
        padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
        box-sizing: border-box;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .qltc-modal-card {
        width: 100%; max-width: 700px; max-height: 85vh; max-height: 85dvh; padding-bottom: env(safe-area-inset-bottom);
        display: flex; flex-direction: column;
        background: #0b1622; color: #f1f5f9;
        border: 1px solid #334155; border-radius: 18px;
        box-shadow: 0 24px 64px rgba(0,0,0,0.65); overflow: hidden;
      }
      .qltc-modal-card.narrow { max-width: 440px; }
      html[data-qltc-theme="light"] .qltc-modal-card {
        background: #ffffff; color: #0f172a; border-color: #cbd5e1;
      }
      html[data-qltc-theme="rose"] .qltc-modal-card {
        background: #ffffff; color: #4c0519; border-color: #f9a8d4;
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
      .qe-tab.active { background: #0d9488; color: #fff; border-color: transparent; }
      html[data-qltc-theme="rose"] .qe-tab.active { background: #e11d48; }
      .qe-search {
        flex: 1; min-width: 140px; padding: 5px 10px; border-radius: 999px;
        border: 1px solid rgba(148,163,184,0.35); background: rgba(15,23,42,0.16);
        color: inherit; font-size: 12px; outline: none;
      }
      .qe-list { overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior-y: contain; padding: 10px 14px; flex: 1; }
      .qe-row {
        display: grid; grid-template-columns: 1fr auto; gap: 8px;
        padding: 10px 12px; border-radius: 12px; margin-bottom: 8px;
        background: rgba(148,163,184,0.1); border: 1px solid rgba(148,163,184,0.2);
      }
      .qe-edit-grid {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;
        padding: 14px 16px; overflow-y: auto; -webkit-overflow-scrolling: touch;
      }
      @media (max-width: 520px) { .qe-edit-grid { grid-template-columns: 1fr; } .qe-field input, .qe-field select, .qe-search { font-size: 16px !important; } }
      .qe-field label { display: block; font-size: 11px; font-weight: 700; opacity: 0.8; margin-bottom: 3px; }
      .qe-field input, .qe-field select {
        width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 9px;
        border: 1px solid rgba(148,163,184,0.35); background: rgba(15,23,42,0.16);
        color: inherit; font-size: 13px;
      }
      html[data-qltc-theme="light"] .qe-field input,
      html[data-qltc-theme="light"] .qe-field select { background: #f8fafc; }
      html[data-qltc-theme="rose"] .qe-field input,
      html[data-qltc-theme="rose"] .qe-field select { background: #fff5f7; }
      .qe-btn {
        padding: 6px 12px; border-radius: 9px; font-size: 12px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent;
        color: inherit; cursor: pointer;
      }
      .qe-btn-primary { background: #0d9488; color: #fff; border-color: transparent; }
      .qe-btn-danger { background: rgba(244,63,94,0.18); color: #fb7185; border-color: rgba(244,63,94,0.45); }
    `;
    document.head.appendChild(style);
  }

  let activeFilter = 'unclassified';
  let searchQuery = '';
  let editingTxId = null;

  async function runInstantGmailScan() {
    if (window.QLTC_AUTOSYNC && window.QLTC_AUTOSYNC.getMode() === 'notify') {
      notify('Đang bật Tự động Thông báo ĐT / SMS (đã tắt Gmail để chống quét trùng).', 'info');
      window.QLTC_AUTOSYNC.openSettings();
      return;
    }
    const cfg = loadBridgeCfg();
    const url = (cfg.url || '').trim();
    const token = (cfg.token || '').trim();
    if (!url || !token) {
      openGmailConfigModal();
      return;
    }
    const btn = document.getElementById('qltc-menu-gmail-btn');
    const hBtn = document.getElementById('qh-btn-gmail');
    const topBtn = document.getElementById('btn-scan-gmail-top');
    const oldHtml = btn ? btn.innerHTML : '';
    const oldTop = topBtn ? topBtn.innerHTML : '';
    const setBusy = (on, ok) => {
      if (btn) {
        btn.disabled = on;
        btn.classList.toggle('qltc-btn-busy', on);
        btn.innerHTML = on ? '<span class="qltc-spin">🔄</span><span>Đang quét Gmail...</span>' : (ok ? '<span>✓</span><span>Quét xong!</span>' : oldHtml);
      }
      if (hBtn) {
        hBtn.disabled = on;
        hBtn.classList.toggle('is-loading', on);
        hBtn.classList.toggle('is-done', !on && !!ok);
        const ico = hBtn.querySelector('.qh-act-ico');
        const lbl = hBtn.querySelector('.qh-act-lbl');
        if (ico) ico.textContent = on ? '🔄' : (ok ? '✓' : '🔄');
        if (lbl) lbl.textContent = on ? 'Đang quét...' : (ok ? 'Xong!' : 'Quét Gmail');
      }
      if (topBtn) {
        topBtn.disabled = on;
        topBtn.classList.toggle('qltc-btn-busy', on);
        if (on) topBtn.textContent = 'Đang quét...';
        else if (ok) topBtn.textContent = '✓ Xong!';
        else topBtn.innerHTML = oldTop;
      }
    };
    setBusy(true, false);
    let scanOk = false;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token })
      });
      const json = JSON.parse(await res.text());
      if (json && json.ok) {
        scanOk = true;
        notify(json.message || 'Đã quét Gmail xong!', 'success');
        if (typeof window.fetchGasSnapshot === 'function') {
          await window.fetchGasSnapshot(false, false);
        }
        if (window.QLTC_RULES && typeof window.QLTC_RULES.applyNow === 'function') {
          await window.QLTC_RULES.applyNow(false);
        }
        updateUnclassifiedUI();
      } else {
        notify((json && json.error) || 'Không quét được Gmail.', 'error');
      }
    } catch (err) {
      notify('Lỗi kết nối cầu nối Gmail: ' + (err.message || err), 'error');
    } finally {
      setBusy(false, scanOk);
      setTimeout(() => {
        if (btn) btn.innerHTML = oldHtml;
        if (topBtn) topBtn.innerHTML = oldTop;
        if (hBtn) {
          hBtn.classList.remove('is-done', 'is-loading');
          if (window.QLTC_AUTOSYNC) window.QLTC_AUTOSYNC.syncUI();
        }
      }, scanOk ? 1600 : 120);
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

  function buildModals() {
    if (document.getElementById('qltc-editor-modal')) return;

    const strip = document.createElement('div');
    strip.id = 'qltc-unclass-strip';
    strip.innerHTML = `<span id="qltc-unclass-text"></span><button type="button" id="qltc-unclass-open-btn">Phân loại ngay</button><button type="button" id="qltc-unclass-close-btn" title="Ẩn cho đến khi có giao dịch mới" style="background:transparent;color:inherit;border:none;font-size:16px;font-weight:900;padding:0 4px;margin-left:2px;line-height:1;opacity:0.85;cursor:pointer;">×</button>`;
    document.body.appendChild(strip);

    const modal = document.createElement('div');
    modal.id = 'qltc-editor-modal';
    modal.className = 'qltc-modal-backdrop';
    modal.innerHTML = `
      <div class="qltc-modal-card">
        <div class="qe-head">
          <div style="font-size:15px;font-weight:800;">Phân loại &amp; Sửa Thu / Chi</div>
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
          <div style="font-size:15px;font-weight:800;">Cài đặt Quét Gmail ngay</div>
          <button id="qg-close" type="button" class="qe-btn">Đóng ×</button>
        </div>
        <div style="padding:14px 16px;font-size:12px;line-height:1.5;opacity:0.86;">
          Dán URL <code>/exec</code> sau khi triển khai <strong>gmail-to-supabase.gs</strong> và đúng <code>TRIGGER_TOKEN</code> trong Script Properties. Thông tin chỉ lưu riêng trên máy này.
        </div>
        <div class="qe-edit-grid" style="grid-template-columns:1fr;padding-top:0;">
          <div class="qe-field">
            <label>Web App URL (.../exec)</label>
            <input id="qg-url" type="url" placeholder="https://script.google.com/macros/s/.../exec" />
          </div>
          <div class="qe-field">
            <label>TRIGGER_TOKEN</label>
            <input id="qg-token" type="password" placeholder="Nhập mã bí mật của riêng bạn" />
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;padding:6px 16px 16px;">
          <button id="qg-save" type="button" class="qe-btn qe-btn-primary">Lưu &amp; Quét ngay</button>
        </div>
      </div>
    `;
    document.body.appendChild(gmailModal);

    strip.addEventListener('click', (e) => {
      if (e.target && e.target.closest('#qltc-unclass-close-btn')) {
        e.stopPropagation();
        const sig = getUnclassifiedSorted().map((t) => String(t.id)).sort().join('|');
        try { localStorage.setItem('qltc_unclass_dismiss_sig_v1', sig); } catch (_) {}
        strip.style.display = 'none';
        return;
      }
      if (e.target && e.target.closest('button[data-cpl-mode="queue"]')) {
        e.stopPropagation();
        openEditor('unclassified', true);
        return;
      }
      if (window.QLTC_AUTOSYNC && typeof window.QLTC_AUTOSYNC.jumpUnclassified === 'function') {
        window.QLTC_AUTOSYNC.jumpUnclassified();
      } else {
        openEditor('unclassified', true);
      }
    });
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
  }

  function getUnclassifiedSorted() {
    return getTxs()
      .filter((tx) => isUnclassifiedTx(tx))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }

  function openEditor(filter = 'unclassified', directFirst = false) {
    buildModals();
    activeFilter = filter;
    if (filter === 'unclassified' && directFirst) {
      const pending = getUnclassifiedSorted();
      editingTxId = pending.length ? String(pending[0].id) : null;
    } else {
      editingTxId = null;
    }
    document.getElementById('qltc-editor-modal').style.display = 'flex';
    syncTabs();
    renderBody();
  }

  function mountMenuBtns() {
    const slot = document.getElementById('qltc-menu-extras');
    if (!slot || document.getElementById('qltc-menu-gmail-btn')) return;
    slot.style.display = 'flex';
    slot.style.flexDirection = 'column';

    // CHỈ giữ đúng nút Quét Gmail + bánh răng ⚙️ bên phải (bỏ nút Sửa Thu/Chi nổi!)
    const gRow = document.createElement('div');
    gRow.style.order = '2';
    gRow.className = 'flex items-center gap-1';
    gRow.innerHTML = `
      <button id="qltc-menu-gmail-btn" type="button" class="flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer">
        <span>🔄</span><span>Quét Gmail ngay</span>
      </button>
      <button id="qltc-menu-gmail-cfg" type="button" title="Cài đặt URL/Token Gmail" class="px-2.5 py-2 rounded-xl text-sm text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 cursor-pointer">⚙️</button>
    `;
    slot.appendChild(gRow);

    gRow.querySelector('#qltc-menu-gmail-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const sb = document.getElementById('sidebar');
      if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
      runInstantGmailScan();
    });
    gRow.querySelector('#qltc-menu-gmail-cfg').addEventListener('click', (e) => {
      e.stopPropagation();
      const sb = document.getElementById('sidebar');
      if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
      openGmailConfigModal();
    });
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
    const strip = document.getElementById('qltc-unclass-strip');
    const text = document.getElementById('qltc-unclass-text');
    if (strip && text) {
      if (total > 0) {
        const curSig = getUnclassifiedSorted().map((t) => String(t.id)).sort().join('|');
        let dismissedSig = '';
        try { dismissedSig = localStorage.getItem('qltc_unclass_dismiss_sig_v1') || ''; } catch (_) {}
        if (dismissedSig && dismissedSig === curSig) {
          strip.style.display = 'none';
        } else {
          if (dismissedSig && dismissedSig !== curSig) {
            try { localStorage.removeItem('qltc_unclass_dismiss_sig_v1'); } catch (_) {}
          }
          const parts = [];
          if (chi > 0) parts.push(`${chi} Chi`);
          if (thu > 0) parts.push(`${thu} Thu`);
          text.textContent = `Cần phân loại: ${parts.join(' • ')}`;
          strip.style.display = 'inline-flex';
        }
      } else {
        try { localStorage.removeItem('qltc_unclass_dismiss_sig_v1'); } catch (_) {}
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
      const unclassList = getUnclassifiedSorted();
      const unclassIdx = unclassList.findIndex((u) => String(u.id) === String(tx.id));
      const inQueue = activeFilter === 'unclassified' && unclassIdx >= 0;
      const queueBar = inQueue ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 14px;background:rgba(245,158,11,0.14);border-bottom:1px solid rgba(245,158,11,0.3);font-size:12px;">
          <span style="font-weight:800;color:#fbbf24;">Chưa phân loại: ${unclassIdx + 1}/${unclassList.length}</span>
          ${unclassList.length > 1 ? `<div style="display:flex;gap:6px;">
            <button id="qe-btn-prev" type="button" class="qe-btn" style="padding:4px 9px;font-size:11px;">← Trước</button>
            <button id="qe-btn-next" type="button" class="qe-btn" style="padding:4px 9px;font-size:11px;">Sau →</button>
          </div>` : '<span style="font-size:11px;opacity:0.85;">Khoản cuối cùng</span>'}
        </div>` : '';
      body.innerHTML = `${queueBar}
        <div class="qe-edit-grid">
          <div class="qe-field">
            <label>Loại giao dịch</label>
            <select id="qe-f-type">
              <option value="expense" ${tx.type !== 'income' ? 'selected' : ''}>Chi tiêu</option>
              <option value="income" ${tx.type === 'income' ? 'selected' : ''}>Thu nhập</option>
            </select>
          </div>
          <div class="qe-field"><label>Ngày</label><input id="qe-f-date" type="date" value="${esc(tx.date)}" /></div>
          <div class="qe-field"><label>Số tiền (VNĐ)</label><input id="qe-f-amount" type="number" min="0" step="1000" value="${Number(tx.amount) || 0}" /></div>
          <div class="qe-field"><label>Ví / Tài khoản</label><input id="qe-f-account" type="text" value="${esc(tx.account)}" /></div>
          <div class="qe-field">
            <label>Hạng mục</label>
            <select id="qe-f-cat">
              ${cats.map((c) => `<option value="${esc(c)}" ${c === tx.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}
              ${!cats.includes(tx.category) && tx.category ? `<option value="${esc(tx.category)}" selected>${esc(tx.category)}</option>` : ''}
            </select>
          </div>
          <div class="qe-field"><label>Ghi chú</label><input id="qe-f-note" type="text" value="${esc(tx.note)}" /></div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;padding:0 16px 8px;font-size:12px;cursor:pointer;opacity:0.9;">
          <input id="qe-f-learn" type="checkbox" checked style="width:15px;height:15px;" />
          <span>🧠 Tự nhớ quy tắc này cho giao dịch tương tự lần sau</span>
        </label>
        <div style="display:flex;gap:8px;justify-content:space-between;padding:8px 16px 14px;">
          <button id="qe-btn-del" type="button" class="qe-btn qe-btn-danger">Xóa khoản này</button>
          <div style="display:flex;gap:8px;">
            <button id="qe-btn-cancel" type="button" class="qe-btn">Danh sách</button>
            <button id="qe-btn-save" type="button" class="qe-btn qe-btn-primary">Lưu thay đổi</button>
          </div>
        </div>
      `;
      document.getElementById('qe-f-type').addEventListener('change', (e) => {
        const newCats = getCats(e.target.value);
        document.getElementById('qe-f-cat').innerHTML = newCats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      });
      document.getElementById('qe-btn-cancel').addEventListener('click', () => { editingTxId = null; if (tb) tb.style.display = 'flex'; renderBody(); });
      const btnPrev = document.getElementById('qe-btn-prev');
      const btnNext = document.getElementById('qe-btn-next');
      if (btnPrev && unclassList.length > 1) {
        btnPrev.addEventListener('click', () => {
          const prevIdx = (unclassIdx - 1 + unclassList.length) % unclassList.length;
          editingTxId = String(unclassList[prevIdx].id);
          renderBody();
        });
      }
      if (btnNext && unclassList.length > 1) {
        btnNext.addEventListener('click', () => {
          const nextIdx = (unclassIdx + 1) % unclassList.length;
          editingTxId = String(unclassList[nextIdx].id);
          renderBody();
        });
      }
      const afterQueueChange = () => {
        updateUnclassifiedUI();
        if (activeFilter === 'unclassified') {
          const remain = getUnclassifiedSorted();
          if (remain.length > 0) {
            editingTxId = String(remain[0].id);
            renderBody();
            return;
          }
          editingTxId = null;
          if (tb) tb.style.display = 'flex';
          const modal = document.getElementById('qltc-editor-modal');
          if (modal) modal.style.display = 'none';
          notify('Tuyệt vời! Đã phân loại xong toàn bộ giao dịch.', 'success');
          return;
        }
        editingTxId = null; if (tb) tb.style.display = 'flex'; renderBody();
      };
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
        if (typeof window.postGasAction === 'function') await window.postGasAction('updateTransaction', { transaction: updated }, true);
        const learnChk = document.getElementById('qe-f-learn');
        if (learnChk && learnChk.checked && window.QLTC_RULES && typeof window.QLTC_RULES.learn === 'function') {
          const kw = window.QLTC_RULES.learn(updated.note, updated.type, updated.category);
          if (kw) {
            notify(`Đã học quy tắc: "${kw}" → ${updated.category}`, 'success');
            setTimeout(() => window.QLTC_RULES.applyNow(true), 250);
          }
        }
        afterQueueChange();
      });
      document.getElementById('qe-btn-del').addEventListener('click', async () => {
        if (!confirm('Xóa giao dịch này?')) return;
        if (typeof window.postGasAction === 'function') await window.postGasAction('deleteTransaction', { id: tx.id }, true);
        afterQueueChange();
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
      .filter((tx) => !searchQuery || `${tx.note} ${tx.category} ${tx.account} ${tx.date}`.toLowerCase().includes(searchQuery))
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
              <span style="color:${isInc ? '#10b981' : '#e11d48'};">${isInc ? '+' : '-'}${fmtVnd(tx.amount)}</span>
              <span style="font-size:11px;margin-left:6px;padding:1px 6px;border-radius:999px;background:${unclass ? 'rgba(245,158,11,0.22)' : 'rgba(148,163,184,0.18)'};color:${unclass ? '#d97706' : 'inherit'};">${esc(tx.category || 'Chưa phân loại')}</span>
            </div>
            <div style="font-size:11px;opacity:0.78;margin-top:3px;">${esc(tx.date)} • ${esc(tx.account || 'Chưa rõ ví')} • ${esc(tx.note || '(không ghi chú)')}</div>
          </div>
          <div style="display:flex;align-items:center;"><button type="button" class="qe-btn" data-edit-id="${esc(tx.id)}">Sửa</button></div>
        </div>`;
    }).join('');
    body.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => { editingTxId = btn.getAttribute('data-edit-id'); renderBody(); });
    });
  }

  function init() {
    injectStyles();
    buildModals();
    mountMenuBtns();
    setTimeout(mountMenuBtns, 700);
    updateUnclassifiedUI();
    if (typeof window.renderAll === 'function' && !window._qltcSmartHooked) {
      window._qltcSmartHooked = true;
      const origRA = window.renderAll;
      window.renderAll = function () {
        const res = origRA.apply(this, arguments);
        setTimeout(updateUnclassifiedUI, 60);
        return res;
      };
    }
    setInterval(updateUnclassifiedUI, 2000);
  }

  window.QLTC_EDITOR = { open: openEditor, refreshBadges: updateUnclassifiedUI, scanGmailNow: runInstantGmailScan, configGmailBridge: openGmailConfigModal };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
