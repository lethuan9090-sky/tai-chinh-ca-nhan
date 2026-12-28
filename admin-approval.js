(function () {
  const OWNER_EMAIL = 'lethuan9090@gmail.com';
  const HOUSEHOLD_ID = 'gd_thuan';

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function notify(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
    else alert(msg);
  }
  function getSb() {
    if (window.SUPABASE_ADAPTER && typeof window.SUPABASE_ADAPTER.getClient === 'function') {
      return window.SUPABASE_ADAPTER.getClient();
    }
    return null;
  }
  function getEmail() {
    const u = window.SUPABASE_ADAPTER && typeof window.SUPABASE_ADAPTER.getUser === 'function'
      ? window.SUPABASE_ADAPTER.getUser() : null;
    return u && u.email ? String(u.email).trim().toLowerCase() : '';
  }
  function isOwner() {
    return getEmail() === OWNER_EMAIL;
  }

  function injectStyles() {
    if (document.getElementById('qltc-admin-css')) return;
    const style = document.createElement('style');
    style.id = 'qltc-admin-css';
    style.textContent = `
      .qltc-adm-bd {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        width: 100vw; height: 100dvh; z-index: 99999;
        background: rgba(2, 6, 23, 0.86);
        display: none; align-items: center; justify-content: center;
        padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
        box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif;
      }
      .qltc-adm-card {
        width: 100%; max-width: min(560px, calc(100vw - 24px)); max-height: 86dvh;
        display: flex; flex-direction: column; overflow: hidden;
        background: #0b1622; color: #f8fafc; border: 1px solid #334155;
        border-radius: 18px; box-shadow: 0 24px 64px rgba(0,0,0,0.7);
      }
      html[data-qltc-theme="light"] .qltc-adm-card { background: #ffffff; color: #0f172a; border-color: #cbd5e1; }
      html[data-qltc-theme="rose"] .qltc-adm-card { background: #ffffff; color: #4c0519; border-color: #f9a8d4; }
      .qa-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid rgba(148,163,184,0.22); }
      .qa-body { overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 12px 16px; flex: 1; font-size: 12.5px; }
      .qa-tabs { display: flex; gap: 6px; padding: 10px 16px; border-bottom: 1px solid rgba(148,163,184,0.16); flex-wrap: wrap; }
      .qa-tab { padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 700; border: 1px solid rgba(148,163,184,0.35); background: transparent; color: inherit; cursor: pointer; }
      .qa-tab.active { background: #0d9488; color: #fff; border-color: transparent; }
      .qa-row {
        padding: 10px 12px; border-radius: 12px; margin-bottom: 8px;
        background: rgba(148,163,184,0.1); border: 1px solid rgba(148,163,184,0.2);
      }
      .qa-btn {
        padding: 5px 9px; border-radius: 8px; font-size: 11px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent; color: inherit; cursor: pointer;
      }
      .qa-btn-ok { background: #059669; color: #fff; border-color: transparent; }
      .qa-btn-cp { background: #db2777; color: #fff; border-color: transparent; }
      .qa-btn-blk { background: #dc2626; color: #fff; border-color: transparent; }
      .qa-inp {
        width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 9px;
        border: 1px solid rgba(148,163,184,0.38); background: rgba(15,23,42,0.16);
        color: inherit; font-size: 14px; outline: none;
      }
    `;
    document.head.appendChild(style);
  }

  /* === 1. MÀN HÌNH CHỜ DUYỆT CHO NGƯỜI MỚI (KHÔNG PHẢI CHỦ APP) === */
  function buildWaitOverlay() {
    if (document.getElementById('qltc-wait-overlay')) return;
    const bd = document.createElement('div');
    bd.id = 'qltc-wait-overlay';
    bd.className = 'qltc-adm-bd';
    bd.innerHTML = `
      <div class="qltc-adm-card" style="max-width:420px;">
        <div class="qa-head">
          <div style="font-size:15px;font-weight:800;">🔒 Tài khoản chờ phê duyệt</div>
        </div>
        <div class="qa-body">
          <p id="qw-desc" style="line-height:1.5;margin:0 0 10px;">Tài khoản của bạn chưa được chủ ứng dụng mở quyền sử dụng. Gửi yêu cầu để chủ app duyệt ngay nhé.</p>
          <div style="font-size:12px;font-weight:700;margin-bottom:4px;">Email của bạn</div>
          <div id="qw-email" style="padding:8px 10px;border-radius:9px;background:rgba(148,163,184,0.15);font-family:monospace;font-size:12.5px;margin-bottom:10px;"></div>
          <div style="font-size:12px;font-weight:700;margin-bottom:4px;">Lời nhắn ngắn (VD: Tên bạn / quan hệ)</div>
          <input id="qw-note" type="text" class="qa-inp" placeholder="VD: Em Lan - bạn của Thuận" />
          <div id="qw-status" style="font-size:12px;margin-top:10px;font-weight:700;"></div>
          <div style="display:flex;gap:8px;justify-content:space-between;margin-top:14px;">
            <button id="qw-logout" type="button" class="qa-btn">Đăng xuất</button>
            <button id="qw-send" type="button" class="qa-btn qa-btn-ok">📩 Gửi yêu cầu dùng app</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(bd);

    bd.querySelector('#qw-logout').addEventListener('click', async () => {
      const sb = getSb();
      if (sb) await sb.auth.signOut();
      window.location.reload();
    });

    bd.querySelector('#qw-send').addEventListener('click', async () => {
      const sb = getSb();
      const note = bd.querySelector('#qw-note').value.trim();
      const st = bd.querySelector('#qw-status');
      const btn = bd.querySelector('#qw-send');
      if (!sb) return;
      btn.disabled = true; btn.textContent = 'Đang gửi...';
      try {
        const { error } = await sb.rpc('request_app_access', { p_note: note });
        if (error) throw error;
        st.style.color = '#10b981';
        st.textContent = '✅ Đã gửi yêu cầu! Hãy chờ chủ ứng dụng phê duyệt rồi tải lại trang.';
        btn.textContent = 'Đã gửi yêu cầu';
      } catch (err) {
        st.style.color = '#fb7185';
        st.textContent = 'Chưa gửi được yêu cầu (' + (err.message || err) + ').';
        btn.disabled = false; btn.textContent = '📩 Gửi yêu cầu dùng app';
      }
    });
  }

  /* === 2. BẢNG DUYỆT / KHÓA DÀNH RIÊNG CHO CHỦ APP (lethuan9090@gmail.com) === */
  let activeTab = 'pending';
  let cachedRows = [];

  async function verifyVaultPasswordIfSet() {
    let cfg = null;
    try {
      const va = window.appState && window.appState.settings && window.appState.settings.vaultAuth;
      if (va && va.hash && va.salt) cfg = va;
    } catch (_) {}
    if (!cfg) {
      try {
        const raw = localStorage.getItem('qltc_vault_cfg_v1');
        const loc = raw ? JSON.parse(raw) : null;
        if (loc && loc.hash && loc.salt) cfg = loc;
      } catch (_) {}
    }
    if (!cfg) return true; // Chưa đặt mật khẩu Chế độ đầy đủ

    return new Promise((resolve) => {
      const old = document.getElementById('qltc-adm-pw-modal');
      if (old) old.remove();
      const bd = document.createElement('div');
      bd.id = 'qltc-adm-pw-modal';
      bd.className = 'qltc-adm-bd';
      bd.style.display = 'flex';
      bd.innerHTML = `
        <div class="qltc-adm-card" style="max-width:360px;padding:18px;">
          <div style="font-size:15px;font-weight:800;margin-bottom:6px;">🔒 Xác thực quản trị viên</div>
          <div style="font-size:12px;opacity:0.8;margin-bottom:10px;">Nhập mật khẩu dùng chung với <b>Chế độ đầy đủ</b> để mở bảng Duyệt người dùng.</div>
          <input id="qapw-inp" type="password" class="qa-inp" placeholder="Mật khẩu Chế độ đầy đủ..." style="width:100%;box-sizing:border-box;font-size:14px;padding:9px 10px;" />
          <div id="qapw-err" style="font-size:11.5px;color:#fb7185;margin-top:6px;min-height:16px;"></div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
            <button id="qapw-cancel" type="button" class="qa-btn">Hủy</button>
            <button id="qapw-ok" type="button" class="qa-btn qa-btn-ok">Mở khóa</button>
          </div>
        </div>
      `;
      document.body.appendChild(bd);
      const inp = bd.querySelector('#qapw-inp');
      const err = bd.querySelector('#qapw-err');
      const done = (ok) => { bd.remove(); resolve(ok); };
      bd.querySelector('#qapw-cancel').addEventListener('click', () => done(false));
      bd.addEventListener('click', (e) => { if (e.target === bd) done(false); });
      const check = async () => {
        const val = inp.value || '';
        if (!val) { err.textContent = 'Vui lòng nhập mật khẩu.'; return; }
        try {
          const input = `${cfg.salt}::qltc2026::${val}`;
          let hex = '';
          if (window.crypto && window.crypto.subtle) {
            const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
            hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
          } else {
            let h1 = 0xdeadbeef ^ input.length;
            let h2 = 0x41c6ce57 ^ input.length;
            for (let i = 0; i < input.length; i++) {
              const ch = input.charCodeAt(i);
              h1 = Math.imul(h1 ^ ch, 2654435761);
              h2 = Math.imul(h2 ^ ch, 1597334677);
            }
            h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
            h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
            hex = (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
          }
          if (hex === cfg.hash) done(true);
          else err.textContent = 'Mật khẩu không đúng. Vui lòng thử lại.';
        } catch (_) {
          err.textContent = 'Trình duyệt không hỗ trợ xác thực.';
        }
      };
      bd.querySelector('#qapw-ok').addEventListener('click', check);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      setTimeout(() => inp.focus(), 50);
    });
  }

  async function confirmAdmin(msg, title = 'Xác nhận lần cuối', danger = false) {
    if (typeof window.tcConfirm === 'function') {
      return await window.tcConfirm(msg, { title, okText: 'Xác nhận', cancelText: 'Hủy', danger });
    }
    return confirm(msg);
  }

  function openSwitchModeModal(row) {
    const email = String(row.email || '').toLowerCase();
    const isCurrentlyShared = Boolean(row.household_id);
    const old = document.getElementById('qltc-adm-switch-modal');
    if (old) old.remove();
    const bd = document.createElement('div');
    bd.id = 'qltc-adm-switch-modal';
    bd.className = 'qltc-adm-bd';
    bd.style.display = 'flex';
    bd.innerHTML = `
      <div class="qltc-adm-card" style="max-width:410px;padding:18px;">
        <div style="font-size:15px;font-weight:800;margin-bottom:4px;">✏️ Sửa chế độ sử dụng</div>
        <div style="font-size:12px;opacity:0.8;margin-bottom:12px;">Tài khoản: <b>${esc(email)}</b></div>
        <div style="display:flex;gap:8px;margin-bottom:12px;">
          <button id="qsm-solo" type="button" class="qa-btn ${!isCurrentlyShared ? 'qa-btn-ok' : ''}" style="flex:1;">👤 Dùng riêng</button>
          <button id="qsm-shared" type="button" class="qa-btn ${isCurrentlyShared ? 'qa-btn-cp' : ''}" style="flex:1;">💑 Dùng chung</button>
        </div>
        <div id="qsm-shared-branch" style="display:${isCurrentlyShared ? 'grid' : 'none'};gap:8px;margin-bottom:12px;padding:10px;border-radius:12px;border:1px solid rgba(236,72,153,0.35);">
          <input id="qsm-partner" type="email" class="qa-inp" placeholder="Gmail người còn lại (VD: vo@gmail.com)" style="width:100%;box-sizing:border-box;font-size:12.5px;" />
          <input id="qsm-hid" type="text" class="qa-inp" value="${esc(row.household_id || '')}" placeholder="Mã gia đình riêng (VD: gd_lan_hung)" style="width:100%;box-sizing:border-box;font-size:12.5px;font-family:monospace;" />
          <div style="font-size:11px;opacity:0.75;">* Lưu ý: Không nhập <code>gd_thuan</code> nếu đây là khách hàng khác.</div>
        </div>
        <div id="qsm-solo-note" style="display:${!isCurrentlyShared ? 'block' : 'none'};font-size:11.5px;opacity:0.82;margin-bottom:12px;">
          Khi chọn <b>Dùng riêng</b>, hệ thống sẽ <b>xóa mã gia đình</b> khỏi tài khoản này để tách riêng hoàn toàn (dữ liệu cũ không bị xóa).
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button id="qsm-cancel" type="button" class="qa-btn">Hủy</button>
          <button id="qsm-save" type="button" class="qa-btn qa-btn-ok">Lưu thay đổi</button>
        </div>
      </div>
    `;
    document.body.appendChild(bd);
    let mode = isCurrentlyShared ? 'shared' : 'solo';
    const bSolo = bd.querySelector('#qsm-solo');
    const bShared = bd.querySelector('#qsm-shared');
    const branch = bd.querySelector('#qsm-shared-branch');
    const soloNote = bd.querySelector('#qsm-solo-note');
    const sync = () => {
      bSolo.className = 'qa-btn ' + (mode === 'solo' ? 'qa-btn-ok' : '');
      bShared.className = 'qa-btn ' + (mode === 'shared' ? 'qa-btn-cp' : '');
      branch.style.display = mode === 'shared' ? 'grid' : 'none';
      soloNote.style.display = mode === 'solo' ? 'block' : 'none';
    };
    bSolo.addEventListener('click', () => { mode = 'solo'; sync(); });
    bShared.addEventListener('click', () => { mode = 'shared'; sync(); });
    bd.querySelector('#qsm-cancel').addEventListener('click', () => bd.remove());
    bd.addEventListener('click', (e) => { if (e.target === bd) bd.remove(); });
    bd.querySelector('#qsm-save').addEventListener('click', async () => {
      const sb = getSb(); if (!sb) return;
      if (mode === 'solo') {
        const ok = await confirmAdmin(`Chuyển ${email} về chế độ DÙNG RIÊNG và xóa mã gia đình?
Dữ liệu cũ không bị xóa.`, 'Xác nhận chuyển Dùng riêng', false);
        if (!ok) return;
        const { error } = await sb.from('approved_users').update({ status: 'approved', household_id: null, display_label: 'Thành viên' }).eq('email', email);
        if (error) return notify('Lỗi cập nhật: ' + error.message, 'error');
        notify(`Đã chuyển ${email} về dùng riêng.`, 'success');
      } else {
        const partner = (bd.querySelector('#qsm-partner').value || '').trim().toLowerCase();
        const hid = (bd.querySelector('#qsm-hid').value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
        if (!hid) return notify('Vui lòng nhập mã gia đình riêng (VD: gd_lan_hung).', 'warn');
        if (partner && !partner.includes('@')) return notify('Gmail người còn lại không hợp lệ.', 'warn');
        const msg = partner
          ? `Chuyển cặp ${email} + ${partner} vào DÙNG CHUNG với mã "${hid}"?`
          : `Chuyển ${email} vào DÙNG CHUNG với mã "${hid}"?`;
        const ok = await confirmAdmin(msg, 'Xác nhận chuyển Dùng chung', false);
        if (!ok) return;
        const { error: e1 } = await sb.from('approved_users').upsert({ email, role: 'member', status: 'approved', household_id: hid, display_label: 'Gia đình' });
        if (e1) return notify('Lỗi cập nhật: ' + e1.message, 'error');
        if (partner) {
          const { error: e2 } = await sb.from('approved_users').upsert({ email: partner, role: 'member', status: 'approved', household_id: hid, display_label: 'Gia đình' });
          if (e2) return notify('Lỗi thêm gmail người còn lại: ' + e2.message, 'error');
        }
        notify(`Đã cập nhật dùng chung (${hid}).`, 'success');
      }
      bd.remove();
      await refreshAdminData();
    });
  }

  function buildAdminModal() {
    if (document.getElementById('qltc-admin-modal')) return;
    const bd = document.createElement('div');
    bd.id = 'qltc-admin-modal';
    bd.className = 'qltc-adm-bd';
    bd.innerHTML = `
      <div class="qltc-adm-card">
        <div class="qa-head">
          <div style="font-size:15px;font-weight:800;">🛡️ Quản lý &amp; Duyệt người dùng</div>
          <button id="qa-close" type="button" class="qa-btn">Đóng ×</button>
        </div>
        <div style="padding:10px 16px;border-bottom:1px solid rgba(148,163,184,0.16);display:flex;flex-direction:column;gap:8px;">
          <input id="qa-add-email" type="email" class="qa-inp" placeholder="Gmail khách hàng (VD: ten@gmail.com)" style="width:100%;box-sizing:border-box;font-size:13px;" />
          <div style="display:flex;gap:6px;">
            <button id="qa-mode-solo" type="button" class="qa-btn qa-btn-ok" style="flex:1;">👤 Dùng riêng</button>
            <button id="qa-mode-cp" type="button" class="qa-btn" style="flex:1;">💑 Dùng chung</button>
          </div>
          <div id="qa-cp-branch" style="display:none;gap:6px;padding:9px;border-radius:11px;border:1px solid rgba(236,72,153,0.35);">
            <input id="qa-add-partner" type="email" class="qa-inp" placeholder="Gmail người còn lại (vợ/chồng)" style="width:100%;box-sizing:border-box;font-size:12.5px;" />
            <input id="qa-add-hid" type="text" class="qa-inp" value="" placeholder="Mã gia đình riêng (VD: gd_lan_hung)" style="width:100%;box-sizing:border-box;font-size:12.5px;font-family:monospace;" />
          </div>
          <button id="qa-add-submit" type="button" class="qa-btn qa-btn-ok" style="width:100%;padding:8px;">+ Duyệt thêm khách hàng</button>
        </div>
        <div class="qa-tabs">
          <button type="button" class="qa-tab active" data-tab="pending">Chờ duyệt</button>
          <button type="button" class="qa-tab" data-tab="approved">Đã duyệt</button>
          <button type="button" class="qa-tab" data-tab="blocked">Đã khóa</button>
        </div>
        <div id="qa-body" class="qa-body">Đang tải danh sách...</div>
      </div>
    `;
    document.body.appendChild(bd);

    let addMode = 'solo';
    const mSolo = bd.querySelector('#qa-mode-solo');
    const mCp = bd.querySelector('#qa-mode-cp');
    const cpBranch = bd.querySelector('#qa-cp-branch');
    const hidInp = bd.querySelector('#qa-add-hid');
    const partnerInp = bd.querySelector('#qa-add-partner');
    const syncAddMode = () => {
      mSolo.className = 'qa-btn ' + (addMode === 'solo' ? 'qa-btn-ok' : '');
      mCp.className = 'qa-btn ' + (addMode === 'shared' ? 'qa-btn-cp' : '');
      cpBranch.style.display = addMode === 'shared' ? 'grid' : 'none';
      if (addMode === 'solo') {
        hidInp.value = '';
        partnerInp.value = '';
      }
    };
    mSolo.addEventListener('click', () => { addMode = 'solo'; syncAddMode(); });
    mCp.addEventListener('click', () => { addMode = 'shared'; syncAddMode(); });

    bd.querySelector('#qa-close').addEventListener('click', () => {
      bd.style.display = 'none'; document.body.style.overflow = '';
    });
    bd.addEventListener('click', (e) => {
      if (e.target === bd) { bd.style.display = 'none'; document.body.style.overflow = ''; }
    });
    bd.querySelectorAll('.qa-tab').forEach((t) => {
      t.addEventListener('click', () => {
        activeTab = t.getAttribute('data-tab');
        bd.querySelectorAll('.qa-tab').forEach((x) => x.classList.toggle('active', x === t));
        renderAdminList();
      });
    });

    bd.querySelector('#qa-add-submit').addEventListener('click', async () => {
      const inp = bd.querySelector('#qa-add-email');
      const email = inp.value.trim().toLowerCase();
      if (!email || !email.includes('@')) return notify('Vui lòng nhập Gmail khách hàng hợp lệ.', 'warn');
      const shared = addMode === 'shared';
      const partner = partnerInp.value.trim().toLowerCase();
      const hid = String(hidInp.value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (shared) {
        if (!partner || !partner.includes('@')) return notify('Vui lòng nhập Gmail của người còn lại (vợ/chồng).', 'warn');
        if (!hid) return notify('Vui lòng nhập mã gia đình riêng (VD: gd_lan_hung).', 'warn');
      }
      const confirmMsg = shared
        ? `Xác nhận duyệt DÙNG CHUNG cho 2 tài khoản:
• ${email}
• ${partner}
Mã gia đình: ${hid}`
        : `Xác nhận duyệt DÙNG RIÊNG cho tài khoản:
• ${email}
(Mã gia đình: trống)`;
      const ok = await confirmAdmin(confirmMsg, 'Xác nhận duyệt khách hàng', false);
      if (!ok) return;

      const sb = getSb(); if (!sb) return;
      const { error } = await sb.from('approved_users').upsert({
        email,
        role: 'member',
        status: 'approved',
        household_id: shared ? hid : null,
        display_label: shared ? 'Gia đình' : 'Thành viên'
      });
      if (error) return notify('Lỗi thêm email: ' + error.message, 'error');
      if (shared && partner) {
        const { error: e2 } = await sb.from('approved_users').upsert({
          email: partner,
          role: 'member',
          status: 'approved',
          household_id: hid,
          display_label: 'Gia đình'
        });
        if (e2) return notify('Lỗi thêm gmail người còn lại: ' + e2.message, 'error');
      }
      inp.value = ''; partnerInp.value = ''; hidInp.value = '';
      notify(shared ? `Đã duyệt cặp đôi (${hid}).` : `Đã duyệt dùng riêng ${email}.`, 'success');
      await refreshAdminData();
    });
  }

  async function refreshAdminData() {
    if (!isOwner()) return;
    const sb = getSb(); if (!sb) return;
    const { data, error } = await sb.from('approved_users').select('*').order('created_at', { ascending: false });
    if (error) {
      const body = document.getElementById('qa-body');
      if (body) body.innerHTML = `<div style="opacity:0.8;padding:12px;">Chưa đọc được bảng <code>approved_users</code>. Hãy chắc chắn bạn đã chạy <code>schema-approval-couple.sql</code> trên Supabase.</div>`;
      return;
    }
    cachedRows = Array.isArray(data) ? data : [];
    const pendingCount = cachedRows.filter((r) => r.status === 'pending').length;
    const badge = document.getElementById('qltc-admin-badge');
    if (badge) {
      badge.textContent = String(pendingCount);
      badge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
    }
    renderAdminList();
  }

  function renderAdminList() {
    const body = document.getElementById('qa-body');
    if (!body) return;
    const list = cachedRows.filter((r) => r.status === activeTab);
    if (!list.length) {
      body.innerHTML = `<div style="text-align:center;padding:24px 8px;opacity:0.75;">Không có tài khoản nào trong mục này.</div>`;
      return;
    }
    body.innerHTML = list.map((r, i) => {
      const isMe = String(r.email || '').toLowerCase() === OWNER_EMAIL;
      return `
        <div class="qa-row">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-weight:800;font-size:13px;">${esc(r.email)} ${isMe ? '<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:#0d9488;color:#fff;">Chủ app</span>' : ''}</div>
              <div style="font-size:11px;opacity:0.75;margin-top:2px;">
                ${r.household_id ? '💑 Dùng chung (' + esc(r.household_id) + ')' : '👤 Dùng riêng'}
                ${r.note ? ' • ' + esc(r.note) : ''}
              </div>
            </div>
            ${isMe ? '' : `
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="qa-btn qa-btn-cp" data-act="edit" data-email="${esc(r.email)}">Sửa</button>
                ${r.status !== 'blocked' ? `<button type="button" class="qa-btn qa-btn-blk" data-act="block" data-email="${esc(r.email)}">Khóa</button>` : ''}
                <button type="button" class="qa-btn" data-act="del" data-email="${esc(r.email)}">Xóa</button>
              </div>`}
          </div>
        </div>`;
    }).join('');

    body.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', async () => {
        const sb = getSb(); if (!sb) return;
        const email = b.getAttribute('data-email');
        const act = b.getAttribute('data-act');
        const row = cachedRows.find((x) => String(x.email || '').toLowerCase() === String(email).toLowerCase());
        if (!row) return;
        if (act === 'edit') {
          openSwitchModeModal(row);
          return;
        }
        if (act === 'block') {
          const ok = await confirmAdmin(`Khóa quyền truy cập của ${email}?
(Dữ liệu cũ vẫn được giữ nguyên.)`, 'Xác nhận khóa', true);
          if (!ok) return;
          await sb.from('approved_users').update({ status: 'blocked' }).eq('email', email);
        } else if (act === 'del') {
          const ok = await confirmAdmin(`Xóa vĩnh viễn ${email} khỏi danh sách được duyệt?`, 'Xác nhận xóa', true);
          if (!ok) return;
          await sb.from('approved_users').delete().eq('email', email);
        }
        notify('Đã cập nhật quyền cho ' + email, 'success');
        await refreshAdminData();
      });
    });
  }

  function mountOwnerMenuBtn() {
    if (!isOwner()) return;
    const slot = document.getElementById('qltc-menu-extras');
    if (!slot || document.getElementById('qltc-menu-admin-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'qltc-menu-admin-btn';
    btn.type = 'button';
    btn.style.order = '4';
    btn.className = 'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer';
    btn.innerHTML = `<span class="flex items-center gap-2.5"><span>🛡️</span><span>Duyệt người dùng</span></span><span id="qltc-admin-badge" style="display:none;background:#f59e0b;color:#111;font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;">0</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sb = document.getElementById('sidebar');
      if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
      buildAdminModal();
      document.getElementById('qltc-admin-modal').style.display = 'flex';
      document.body.style.overflow = 'hidden';
      refreshAdminData();
    });
    slot.appendChild(btn);
  }

  function mountOwnerDemoCard() {
    if (!isOwner()) return;
    const view = document.getElementById('view-assets');
    if (!view || document.getElementById('qltc-owner-demo-card')) return;
    const demoUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '') + 'demo.html';
    const card = document.createElement('div');
    card.id = 'qltc-owner-demo-card';
    card.className = 'p-4 rounded-2xl bg-white dark:bg-slate-900 border border-cyan-500/35 space-y-2.5 mt-3';
    card.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="font-extrabold text-sm">👀 Bản Demo gửi khách</div>
        <span class="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 shrink-0">Chỉ chủ app thấy</span>
      </div>
      <div class="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
        Mở xem trước bản mẫu có sẵn dữ liệu hoặc sao chép link để gửi cho khách mới. Khách đã được duyệt trong app sẽ <b>không</b> thấy mục này.
      </div>
      <div class="flex flex-wrap gap-2">
        <a href="./demo.html" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-1.5">
          Mở xem Demo ↗
        </a>
        <button id="qltc-copy-demo-link" type="button" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold cursor-pointer">
          Copy link gửi khách
        </button>
      </div>
    `;
    view.appendChild(card);
    const btn = card.querySelector('#qltc-copy-demo-link');
    if (btn) {
      btn.addEventListener('click', async () => {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(demoUrl);
          } else {
            const ta = document.createElement('textarea');
            ta.value = demoUrl; document.body.appendChild(ta); ta.select();
            document.execCommand('copy'); ta.remove();
          }
          if (typeof window.showToast === 'function') window.showToast('Đã copy link Demo gửi khách!', 'success');
          else alert('Đã copy link: ' + demoUrl);
        } catch (_) {
          alert('Link Demo: ' + demoUrl);
        }
      });
    }
  }

  function publishHouseholdInfo(info) {
    window.__QLTC_HOUSEHOLD = info;
    try {
      window.dispatchEvent(new CustomEvent('qltc:household-changed', { detail: info }));
    } catch (_) {}
  }

  async function checkAccessLoop() {
    const email = getEmail();
    if (!email) return;
    if (isOwner()) {
      let ownerHid = 'gd_thuan';
      try {
        const sb0 = getSb();
        if (sb0) {
          const { data: oData } = await sb0.from('approved_users').select('household_id').eq('email', email).maybeSingle();
          if (oData && 'household_id' in oData) ownerHid = oData.household_id || null;
        }
      } catch (_) {}
      publishHouseholdInfo({ checked: true, email, isOwner: true, householdId: ownerHid, isShared: Boolean(ownerHid) });
      mountOwnerMenuBtn();
      mountOwnerDemoCard();
      refreshAdminData();
      return;
    }
    const sb = getSb(); if (!sb) return;
    try {
      const { data, error } = await sb.from('approved_users').select('status, household_id, display_label').eq('email', email).maybeSingle();
      if (error) return; // bảng chưa tạo -> không khóa nhầm
      const hid = (data && data.household_id) ? String(data.household_id).trim() : null;
      publishHouseholdInfo({ checked: true, email, isOwner: false, householdId: hid, isShared: Boolean(hid), displayLabel: (data && data.display_label) || '' });
      if (!data || data.status !== 'approved') {
        buildWaitOverlay();
        const bd = document.getElementById('qltc-wait-overlay');
        document.getElementById('qw-email').textContent = email;
        if (data && data.status === 'blocked') {
          document.getElementById('qw-desc').textContent = 'Tài khoản này đã bị chủ ứng dụng tạm khóa.';
          document.getElementById('qw-send').style.display = 'none';
        } else if (data && data.status === 'pending') {
          document.getElementById('qw-status').style.color = '#fbbf24';
          document.getElementById('qw-status').textContent = '⏳ Yêu cầu của bạn đang chờ chủ app duyệt...';
          document.getElementById('qw-send').textContent = 'Cập nhật lời nhắn';
        }
        bd.style.display = 'flex';
      }
    } catch (_) {}
  }

  function init() {
    injectStyles();
    setTimeout(checkAccessLoop, 900);
    setTimeout(checkAccessLoop, 2500);
    setTimeout(mountOwnerMenuBtn, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
