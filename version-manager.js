(function () {
  const OWNER_EMAIL = 'lethuan9090@gmail.com';
  const TIMO_BANK = 'VCCB'; // BVBank / Timo Digital Bank
  const TIMO_ACC = '0365740565';
  const TIMO_NAME = 'LE VAN THUAN';
  const LOCAL_INSTALLED_KEY = 'qltc_installed_version_v1';

  let currentUserEmail = '';
  let cachedVersions = [];
  let cachedAccess = [];

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtVnd(n) {
    return (Math.round(Number(n) || 0)).toLocaleString('vi-VN') + ' ₫';
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function getSb() {
    return (window.SUPABASE_ADAPTER && typeof window.SUPABASE_ADAPTER.getClient === 'function')
      ? window.SUPABASE_ADAPTER.getClient()
      : null;
  }

  function isOwner() {
    return currentUserEmail.toLowerCase() === OWNER_EMAIL;
  }

  function getInstalledVersion() {
    try { return localStorage.getItem(LOCAL_INSTALLED_KEY) || 'v1'; } catch (_) { return 'v1'; }
  }

  function setInstalledVersion(code) {
    try { localStorage.setItem(LOCAL_INSTALLED_KEY, code); } catch (_) {}
  }

  function buildVietQrUrl(amount, addInfo) {
    const amt = Math.max(0, Math.round(Number(amount) || 0));
    const info = encodeURIComponent(String(addInfo || '').trim());
    const name = encodeURIComponent(TIMO_NAME);
    return `https://img.vietqr.io/image/${TIMO_BANK}-${TIMO_ACC}-compact2.png?amount=${amt}&addInfo=${info}&accountName=${name}`;
  }

  async function copyText(txt, okMsg) {
    try {
      await navigator.clipboard.writeText(txt);
      notify(okMsg || 'Đã copy!', 'success');
    } catch (_) {
      prompt('Copy nội dung bên dưới:', txt);
    }
  }

  // ---------- LOAD DATA ----------
  async function loadVersionData() {
    const sb = getSb();
    if (!sb) return;
    try {
      const { data: uData } = await sb.auth.getUser();
      currentUserEmail = (uData && uData.user && uData.user.email ? uData.user.email : '').toLowerCase();
      if (!currentUserEmail) return;

      const { data: vList, error: vErr } = await sb
        .from('app_versions')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!vErr && Array.isArray(vList)) cachedVersions = vList;

      const { data: aList, error: aErr } = await sb
        .from('user_version_access')
        .select('*');
      if (!aErr && Array.isArray(aList)) cachedAccess = aList;

      renderCustomerVersionCard();
      ensureOwnerMenuButton();
    } catch (_) {}
  }

  // ---------- STYLES ----------
  function injectStyles() {
    if (document.getElementById('qltc-ver-css')) return;
    const st = document.createElement('style');
    st.id = 'qltc-ver-css';
    st.textContent = `
      .qltc-ver-card {
        border: 1px solid rgba(148,163,184,0.28);
        border-radius: 18px;
        padding: 16px;
        background: rgba(15,23,42,0.72);
        color: #f1f5f9;
        margin-top: 14px;
      }
      html[data-qltc-theme="light"] .qltc-ver-card,
      html[data-qltc-theme="rose"] .qltc-ver-card {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
      }
      .qltc-ver-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        padding: 11px 12px;
        border-radius: 14px;
        border: 1px solid rgba(148,163,184,0.24);
        background: rgba(30,41,59,0.45);
        margin-top: 8px;
      }
      html[data-qltc-theme="light"] .qltc-ver-item,
      html[data-qltc-theme="rose"] .qltc-ver-item {
        background: #f8fafc;
      }
      #qltc-ver-modal-bg {
        position: fixed;
        inset: 0;
        background: rgba(2,6,23,0.78);
        backdrop-filter: blur(6px);
        display: none;
        align-items: center;
        justify-content: center;
        z-index: 100000;
        padding: 14px;
      }
      #qltc-ver-modal-bg.open { display: flex; }
      .qltc-ver-modal {
        width: 100%;
        max-width: 480px;
        max-height: 88dvh;
        overflow-y: auto;
        border-radius: 20px;
        padding: 18px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid rgba(148,163,184,0.3);
        box-shadow: 0 24px 64px rgba(0,0,0,0.6);
      }
      html[data-qltc-theme="light"] .qltc-ver-modal,
      html[data-qltc-theme="rose"] .qltc-ver-modal {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
      }
      .qltc-ver-inp {
        width: 100%;
        padding: 9px 11px;
        border-radius: 10px;
        border: 1px solid rgba(148,163,184,0.35);
        background: rgba(30,41,59,0.55);
        color: inherit;
        font-size: 13px;
        margin-top: 4px;
      }
      html[data-qltc-theme="light"] .qltc-ver-inp,
      html[data-qltc-theme="rose"] .qltc-ver-inp {
        background: #f8fafc;
      }
      .qltc-ver-btn {
        padding: 8px 13px;
        border-radius: 10px;
        border: none;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        transition: transform .12s ease;
      }
      .qltc-ver-btn:active { transform: scale(0.96); }
      .qltc-ios-ring {
        width: 84px;
        height: 84px;
        border-radius: 50%;
        background: conic-gradient(#10b981 calc(var(--p, 0) * 1%), rgba(148,163,184,0.22) 0);
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 14px auto;
        transition: background .15s linear;
      }
      .qltc-ios-ring-inner {
        width: 66px;
        height: 66px;
        border-radius: 50%;
        background: #0f172a;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        font-weight: 800;
      }
      html[data-qltc-theme="light"] .qltc-ios-ring-inner,
      html[data-qltc-theme="rose"] .qltc-ios-ring-inner {
        background: #ffffff;
      }
    `;
    document.head.appendChild(st);
  }

  function ensureModal() {
    let bg = document.getElementById('qltc-ver-modal-bg');
    if (bg) return bg;
    bg = document.createElement('div');
    bg.id = 'qltc-ver-modal-bg';
    bg.innerHTML = `<div class="qltc-ver-modal" id="qltc-ver-modal-body"></div>`;
    bg.addEventListener('click', (e) => {
      if (e.target === bg) bg.classList.remove('open');
    });
    document.body.appendChild(bg);
    return bg;
  }

  function closeModal() {
    const bg = document.getElementById('qltc-ver-modal-bg');
    if (bg) bg.classList.remove('open');
  }

  // ---------- CUSTOMER CARD IN #view-assets ----------
  function renderCustomerVersionCard() {
    const viewAssets = document.getElementById('view-assets');
    if (!viewAssets) return;
    let card = document.getElementById('qltc-customer-ver-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'qltc-customer-ver-card';
      card.className = 'qltc-ver-card';
      const entry = document.getElementById('qltc-vault-entry-btn');
      if (entry && entry.parentNode === viewAssets) viewAssets.insertBefore(card, entry);
      else viewAssets.appendChild(card);
    }

    const installed = getInstalledVersion();
    const visible = cachedVersions.filter((v) => v.is_published || v.is_default || isOwner());
    const listHtml = visible.length
      ? visible
          .map((v) => {
            const access = cachedAccess.find(
              (a) => a.version_code === v.version_code && String(a.email || '').toLowerCase() === currentUserEmail
            );
            const isUnlocked = v.is_default || Number(v.price_vnd) === 0 || Boolean(access) || isOwner();
            const isCurrent = installed === v.version_code;
            let btnHtml = '';
            if (isCurrent) {
              btnHtml = `<span style="font-size:11px;font-weight:800;color:#10b981;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,0.14);">Đang dùng</span>`;
            } else if (isUnlocked) {
              btnHtml = `<button type="button" class="qltc-ver-btn" data-install-ver="${esc(v.version_code)}" style="background:#10b981;color:#fff;">⬇️ Cập nhật lên ${esc(v.version_code)}</button>`;
            } else {
              btnHtml = `<button type="button" class="qltc-ver-btn" data-unlock-ver="${esc(v.version_code)}" style="background:#f59e0b;color:#fff;">🔒 Mở khóa (${fmtVnd(v.price_vnd)})</button>`;
            }
            return `
              <div class="qltc-ver-item">
                <div style="min-width:0;flex:1;">
                  <div style="font-size:13px;font-weight:800;">${esc(v.title)} <span style="font-size:11px;opacity:0.7;">(${esc(v.version_code)})</span></div>
                  <div style="font-size:11.5px;opacity:0.78;margin-top:2px;line-height:1.45;">${esc(v.changelog || '')}</div>
                </div>
                <div>${btnHtml}</div>
              </div>`;
          })
          .join('')
      : `<div style="font-size:12px;opacity:0.72;margin-top:6px;">Đang sử dụng <strong>${esc(installed)}</strong> (bản ổn định mới nhất).</div>`;

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div>
          <div style="font-size:14.5px;font-weight:800;">🚀 Phiên bản ứng dụng</div>
          <div style="font-size:11.5px;opacity:0.76;">Bạn đang ở <strong>${esc(installed)}</strong>. Các bản nâng cấp mới chỉ hiện khi chủ app mở.</div>
        </div>
        ${isOwner() ? `<button id="qltc-open-ver-admin" type="button" class="qltc-ver-btn" style="background:rgba(99,102,241,0.2);color:#a5b4fc;border:1px solid rgba(99,102,241,0.4);">Quản lý phiên bản</button>` : ''}
      </div>
      ${listHtml}
    `;

    card.querySelectorAll('[data-unlock-ver]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = cachedVersions.find((x) => x.version_code === btn.getAttribute('data-unlock-ver'));
        if (v) openPaymentModal(v);
      });
    });
    card.querySelectorAll('[data-install-ver]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = cachedVersions.find((x) => x.version_code === btn.getAttribute('data-install-ver'));
        if (v) openIphoneInstallModal(v);
      });
    });
    const adminBtn = card.querySelector('#qltc-open-ver-admin');
    if (adminBtn) adminBtn.addEventListener('click', openOwnerManagerModal);
  }

  // ---------- PAYMENT MODAL (TIMO VIETQR) ----------
  function openPaymentModal(v) {
    const bg = ensureModal();
    const body = document.getElementById('qltc-ver-modal-body');
    const memo = currentUserEmail || 'email-cua-ban@gmail.com';
    const qrUrl = buildVietQrUrl(v.price_vnd, memo);

    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;">🔒 Mở khóa ${esc(v.title)} (${esc(v.version_code)})</div>
      <div style="font-size:12px;opacity:0.82;margin-top:4px;line-height:1.5;">${esc(v.changelog || 'Bản nâng cấp mới với nhiều cải tiến.')}</div>

      <div style="text-align:center;margin:12px 0;padding:12px;border-radius:16px;background:#ffffff;color:#0f172a;">
        <img src="${esc(qrUrl)}" alt="VietQR Timo" style="width:210px;max-width:100%;height:auto;margin:0 auto;display:block;border-radius:10px;" />
        <div style="font-size:12px;font-weight:800;margin-top:6px;">${TIMO_NAME} • ${TIMO_ACC}</div>
        <div style="font-size:11px;color:#475569;">Timo Digital Bank by BVBank</div>
      </div>

      <div style="font-size:12px;line-height:1.65;padding:10px 12px;border-radius:12px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);">
        • <strong>Số tiền:</strong> ${fmtVnd(v.price_vnd)}<br>
        • <strong>Nội dung CK bắt buộc (để mở tự động đúng tài khoản):</strong><br>
        <code style="display:inline-block;margin-top:3px;padding:3px 8px;border-radius:8px;background:rgba(2,6,23,0.45);color:#fbbf24;font-weight:700;word-break:break-all;">${esc(memo)}</code>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
        <button id="qv-cp-acc" type="button" class="qltc-ver-btn" style="flex:1;background:rgba(148,163,184,0.2);color:inherit;">Copy STK</button>
        <button id="qv-cp-amt" type="button" class="qltc-ver-btn" style="flex:1;background:rgba(148,163,184,0.2);color:inherit;">Copy số tiền</button>
        <button id="qv-cp-memo" type="button" class="qltc-ver-btn" style="flex:1.2;background:#10b981;color:#fff;">Copy nội dung CK</button>
      </div>
      <div style="font-size:11.5px;opacity:0.78;margin-top:10px;line-height:1.45;">
        Sau khi chuyển khoản xong, hệ thống sẽ kiểm tra và mở khóa bản <strong>${esc(v.version_code)}</strong> cho đúng email <strong>${esc(memo)}</strong> (kèm thông báo qua Gmail).
      </div>
      <button id="qv-ver-close" type="button" class="qltc-ver-btn" style="width:100%;margin-top:10px;background:rgba(148,163,184,0.2);color:inherit;">Đóng</button>
    `;
    body.querySelector('#qv-cp-acc').addEventListener('click', () => copyText(TIMO_ACC, 'Đã copy STK Timo!'));
    body.querySelector('#qv-cp-amt').addEventListener('click', () => copyText(String(v.price_vnd), 'Đã copy số tiền!'));
    body.querySelector('#qv-cp-memo').addEventListener('click', () => copyText(memo, 'Đã copy nội dung CK (Gmail)!'));
    body.querySelector('#qv-ver-close').addEventListener('click', closeModal);
    bg.classList.add('open');
  }

  // ---------- IPHONE-STYLE INSTALL PROGRESS MODAL ----------
  function openIphoneInstallModal(v) {
    const bg = ensureModal();
    const body = document.getElementById('qltc-ver-modal-body');
    body.innerHTML = `
      <div style="text-align:center;padding:8px 4px;">
        <div style="font-size:16px;font-weight:800;">Đang tải ${esc(v.title)}...</div>
        <div class="qltc-ios-ring" id="qltc-ios-ring" style="--p:0;">
          <div class="qltc-ios-ring-inner" id="qltc-ios-pct">0%</div>
        </div>
        <div id="qltc-ios-status" style="font-size:12.5px;opacity:0.85;line-height:1.5;">
          Đang chuẩn bị gói cập nhật <strong>${esc(v.version_code)}</strong>...
        </div>
        <button id="qltc-ios-done-btn" type="button" class="qltc-ver-btn" style="display:none;width:100%;margin-top:14px;background:#10b981;color:#fff;">Hoàn tất &amp; Đóng</button>
      </div>
    `;
    bg.classList.add('open');

    let p = 0;
    const ring = body.querySelector('#qltc-ios-ring');
    const pct = body.querySelector('#qltc-ios-pct');
    const st = body.querySelector('#qltc-ios-status');
    const doneBtn = body.querySelector('#qltc-ios-done-btn');

    const timer = setInterval(async () => {
      p += Math.floor(Math.random() * 14) + 8;
      if (p >= 100) {
        p = 100;
        clearInterval(timer);
        if (ring) ring.style.setProperty('--p', '100');
        if (pct) pct.textContent = '100%';
        setInstalledVersion(v.version_code);
        try {
          const sb = getSb();
          if (sb && currentUserEmail) {
            await sb
              .from('user_version_access')
              .update({ status: 'installed' })
              .eq('email', currentUserEmail)
              .eq('version_code', v.version_code);
          }
        } catch (_) {}
        if (st) {
          st.innerHTML = `<strong style="color:#10b981;">✓ Đã hoàn tất tải ${esc(v.version_code)}!</strong><br>Vui lòng đợi khoảng <strong>10–15 phút</strong> để hệ thống cập nhật hoàn chỉnh rồi mở lại ứng dụng.`;
        }
        if (doneBtn) {
          doneBtn.style.display = 'block';
          doneBtn.addEventListener('click', () => {
            closeModal();
            renderCustomerVersionCard();
          });
        }
      } else {
        if (ring) ring.style.setProperty('--p', String(p));
        if (pct) pct.textContent = `${p}%`;
        if (st && p > 45 && p < 90) {
          st.innerHTML = `Đang cài đặt các thay đổi của <strong>${esc(v.version_code)}</strong>...`;
        }
      }
    }, 260);
  }

  // ---------- OWNER MENU BUTTON & MANAGER MODAL ----------
  function ensureOwnerMenuButton() {
    if (!isOwner()) return;
    if (document.getElementById('qltc-btn-owner-versions')) return;
    const approveBtn = Array.from(document.querySelectorAll('#sidebar button, #sidebar a')).find((el) =>
      (el.textContent || '').includes('Duyệt người dùng')
    );
    if (!approveBtn || !approveBtn.parentNode) return;
    const btn = document.createElement('button');
    btn.id = 'qltc-btn-owner-versions';
    btn.type = 'button';
    btn.className = approveBtn.className;
    btn.innerHTML = `<span>🚀</span><span>Quản lý phiên bản</span>`;
    btn.addEventListener('click', openOwnerManagerModal);
    approveBtn.parentNode.insertBefore(btn, approveBtn.nextSibling);
  }

  function openOwnerManagerModal() {
    if (!isOwner()) return;
    const bg = ensureModal();
    const body = document.getElementById('qltc-ver-modal-body');

    const rows = cachedVersions
      .map(
        (v) => `
        <div class="qltc-ver-item" style="align-items:flex-start;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:13px;font-weight:800;">${esc(v.version_code)} — ${esc(v.title)}</div>
            <div style="font-size:11.5px;opacity:0.8;">Giá: <strong>${fmtVnd(v.price_vnd)}</strong> • Trạng thái: <strong>${v.is_published ? 'Đang hiện cho khách' : 'Đang ẩn'}</strong></div>
            <div style="font-size:11px;opacity:0.72;margin-top:2px;">${esc(v.changelog || '')}</div>
          </div>
          <button type="button" class="qltc-ver-btn" data-toggle-pub="${esc(v.version_code)}" style="background:${v.is_published ? '#64748b' : '#10b981'};color:#fff;font-size:11px;">
            ${v.is_published ? 'Ẩn đi' : 'Cho phép hiện'}
          </button>
        </div>`
      )
      .join('');

    body.innerHTML = `
      <div style="font-size:16px;font-weight:800;">🚀 Quản lý phiên bản (Chủ app)</div>
      <div style="font-size:11.5px;opacity:0.78;margin-top:3px;">Tạo bản nâng cấp mới (VD: <code>v2</code>), nhập giá Timo (<code>0365740565</code>) và bật <em>Cho phép hiện</em> để khách hàng thấy trong Cài đặt.</div>

      <div style="margin-top:10px;">${rows || '<div style="font-size:12px;opacity:0.7;">Chưa có dữ liệu phiên bản (hãy chạy schema-versions.sql trên Supabase).</div>'}</div>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(148,163,184,0.25);">
        <div style="font-size:13px;font-weight:800;margin-bottom:6px;">➕ Tạo / Sửa phiên bản</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <input id="qva-code" class="qltc-ver-inp" placeholder="Mã bản (VD: v2)" />
          <input id="qva-price" type="number" class="qltc-ver-inp" placeholder="Giá VND (VD: 99000)" />
        </div>
        <input id="qva-title" class="qltc-ver-inp" placeholder="Tên bản (VD: Bản nâng cấp v2)" style="margin-top:6px;" />
        <textarea id="qva-log" class="qltc-ver-inp" rows="2" placeholder="Nội dung sửa đổi & tính năng mới..." style="margin-top:6px;"></textarea>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:6px;cursor:pointer;">
          <input id="qva-pub" type="checkbox" checked />
          <span>Cho phép hiện cho khách hàng ngay</span>
        </label>
        <button id="qva-save" type="button" class="qltc-ver-btn" style="width:100%;margin-top:8px;background:#10b981;color:#fff;">Lưu phiên bản</button>
      </div>

      <div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(148,163,184,0.25);">
        <div style="font-size:13px;font-weight:800;margin-bottom:6px;">🔑 Mở khóa nhanh cho Gmail khách (sau khi nhận tiền Timo)</div>
        <div style="display:grid;grid-template-columns:1.5fr 0.8fr;gap:8px;">
          <input id="qvu-email" class="qltc-ver-inp" placeholder="gmailkhach@gmail.com" />
          <input id="qvu-code" class="qltc-ver-inp" placeholder="v2" />
        </div>
        <button id="qvu-unlock" type="button" class="qltc-ver-btn" style="width:100%;margin-top:8px;background:#f59e0b;color:#fff;">Mở khóa bản nâng cấp cho khách</button>
      </div>

      <button id="qva-close" type="button" class="qltc-ver-btn" style="width:100%;margin-top:10px;background:rgba(148,163,184,0.2);color:inherit;">Đóng</button>
    `;

    body.querySelectorAll('[data-toggle-pub]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.getAttribute('data-toggle-pub');
        const v = cachedVersions.find((x) => x.version_code === code);
        if (!v) return;
        const sb = getSb();
        const { error } = await sb
          .from('app_versions')
          .update({ is_published: !v.is_published, updated_at: new Date().toISOString() })
          .eq('version_code', code);
        if (error) return notify('Lỗi cập nhật: ' + error.message, 'error');
        notify(`Đã ${!v.is_published ? 'bật hiện' : 'ẩn'} bản ${code}!`, 'success');
        await loadVersionData();
        openOwnerManagerModal();
      });
    });

    body.querySelector('#qva-save').addEventListener('click', async () => {
      const code = (body.querySelector('#qva-code').value || '').trim();
      const price = parseInt(body.querySelector('#qva-price').value || '0', 10) || 0;
      const title = (body.querySelector('#qva-title').value || '').trim() || `Phiên bản ${code}`;
      const changelog = (body.querySelector('#qva-log').value || '').trim();
      const pub = Boolean(body.querySelector('#qva-pub').checked);
      if (!code) return notify('Hãy nhập mã bản (VD: v2).', 'warn');
      const sb = getSb();
      const { error } = await sb.from('app_versions').upsert({
        version_code: code,
        title,
        changelog,
        price_vnd: price,
        is_published: pub,
        is_default: code === 'v1',
        sort_order: parseInt(code.replace(/\D/g, ''), 10) || 2,
        updated_at: new Date().toISOString(),
      });
      if (error) return notify('Không lưu được: ' + error.message, 'error');
      notify(`Đã lưu phiên bản ${code}!`, 'success');
      await loadVersionData();
      openOwnerManagerModal();
    });

    body.querySelector('#qvu-unlock').addEventListener('click', async () => {
      const email = (body.querySelector('#qvu-email').value || '').trim().toLowerCase();
      const code = (body.querySelector('#qvu-code').value || '').trim();
      if (!email || !code) return notify('Hãy nhập Gmail khách và mã bản (VD: v2).', 'warn');
      const sb = getSb();
      const { data, error } = await sb.rpc('unlock_user_version', {
        p_email: email,
        p_version_code: code,
        p_paid_amount: 0,
        p_tx_ref: 'MANUAL_OWNER_APPROVE',
      });
      if (error || !data || !data.ok) return notify('Lỗi mở khóa: ' + ((error && error.message) || (data && data.error) || ''), 'error');
      notify(`Đã mở khóa ${code} cho ${email}!`, 'success');
      await loadVersionData();
      openOwnerManagerModal();
    });

    body.querySelector('#qva-close').addEventListener('click', closeModal);
    bg.classList.add('open');
  }

  function init() {
    injectStyles();
    setTimeout(loadVersionData, 900);
    setTimeout(loadVersionData, 2400);
  }

  window.QLTC_VERSIONS = {
    refresh: loadVersionData,
    openAdmin: openOwnerManagerModal,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
