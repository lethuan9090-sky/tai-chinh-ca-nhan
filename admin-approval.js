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
        <div style="padding:10px 16px;border-bottom:1px solid rgba(148,163,184,0.16);display:flex;flex-direction:column;gap:7px;">
          <div style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;">
            <input id="qa-add-email" type="email" class="qa-inp" placeholder="Gmail mới (VD: ten@gmail.com)" style="font-size:13px;" />
            <div style="display:flex;gap:5px;">
              <button id="qa-add-solo" type="button" class="qa-btn qa-btn-ok" title="Duyệt dùng riêng">+ Riêng</button>
              <button id="qa-add-cp" type="button" class="qa-btn qa-btn-cp" title="Duyệt dùng chung theo mã gia đình bên dưới">+ Chung</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;font-size:11.5px;">
            <span style="opacity:0.78;white-space:nowrap;">Mã gia đình (cho cặp đôi):</span>
            <input id="qa-add-hid" type="text" class="qa-inp" value="gd_thuan" placeholder="VD: gd_lan, gd_hung" style="font-size:12px;padding:5px 8px;font-family:monospace;" />
          </div>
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

    async function addManual(shared) {
      const inp = bd.querySelector('#qa-add-email');
      const hidInp = bd.querySelector('#qa-add-hid');
      const email = inp.value.trim().toLowerCase();
      if (!email || !email.includes('@')) return notify('Vui lòng nhập email hợp lệ.', 'warn');
      const hid = String((hidInp && hidInp.value) || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (shared && !hid) return notify('Vui lòng nhập mã gia đình riêng (VD: gd_lan).', 'warn');
      const sb = getSb(); if (!sb) return;
      const { error } = await sb.from('approved_users').upsert({
        email,
        role: 'member',
        status: 'approved',
        household_id: shared ? hid : null,
        display_label: shared ? 'Gia đình' : 'Thành viên'
      });
      if (error) return notify('Lỗi thêm email: ' + error.message, 'error');
      inp.value = '';
      notify(`Đã duyệt ${email} (${shared ? 'dùng chung gia đình' : 'dùng riêng'})`, 'success');
      await refreshAdminData();
    }
    bd.querySelector('#qa-add-solo').addEventListener('click', () => addManual(false));
    bd.querySelector('#qa-add-cp').addEventListener('click', () => addManual(true));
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
    body.innerHTML = list.map((r) => {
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
                ${r.status !== 'approved' || r.household_id ? `<button type="button" class="qa-btn qa-btn-ok" data-act="solo" data-email="${esc(r.email)}" data-hid="${esc(r.household_id || '')}">${r.status === 'approved' ? '→ Dùng riêng' : 'Duyệt riêng'}</button>` : ''}
                ${r.status !== 'approved' || !r.household_id ? `<button type="button" class="qa-btn qa-btn-cp" data-act="couple" data-email="${esc(r.email)}">Duyệt chung</button>` : ''}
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
        if (act === 'solo') {
          const prevHid = b.getAttribute('data-hid') || '';
          if (prevHid && !confirm(`Chuyển ${email} từ gia đình (${prevHid}) về chế độ dùng riêng 1 mình?\nDữ liệu cũ không bị xóa.`)) return;
          await sb.from('approved_users').update({ status: 'approved', household_id: null }).eq('email', email);
          if (prevHid) notify(`Đã chuyển ${email} về chế độ dùng riêng.`, 'success');
        }
        else if (act === 'couple') {
          const curHid = (document.getElementById('qa-add-hid') && document.getElementById('qa-add-hid').value.trim()) || HOUSEHOLD_ID;
          const picked = prompt('Nhập mã gia đình riêng cho cặp vợ chồng này\n(Nhà bạn: gd_thuan | Khách khác: đặt mã riêng VD gd_lan, gd_hung):', curHid);
          if (!picked) return;
          const cleanHid = picked.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
          if (!cleanHid) return notify('Mã gia đình không hợp lệ.', 'warn');
          await sb.from('approved_users').update({ status: 'approved', household_id: cleanHid }).eq('email', email);
        }
        else if (act === 'block') await sb.from('approved_users').update({ status: 'blocked' }).eq('email', email);
        else if (act === 'del') {
          if (!confirm(`Xóa ${email} khỏi danh sách?`)) return;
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

  async function checkAccessLoop() {
    const email = getEmail();
    if (!email) return;
    if (isOwner()) {
      mountOwnerMenuBtn();
      refreshAdminData();
      return;
    }
    const sb = getSb(); if (!sb) return;
    try {
      const { data, error } = await sb.from('approved_users').select('status').eq('email', email).maybeSingle();
      if (error) return; // bảng chưa tạo -> không khóa nhầm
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
