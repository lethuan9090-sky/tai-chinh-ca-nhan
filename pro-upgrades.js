(function () {
  const COUPLE_KEY = 'qltc_couple_cfg_v1';

  function normVi(s) {
    return (' ' + String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() + ' ');
  }
  function hasAny(padded, arr) {
    for (let i = 0; i < arr.length; i++) {
      if (padded.indexOf(' ' + arr[i] + ' ') !== -1) return true;
    }
    return false;
  }
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtShort(n) {
    const v = Math.abs(Number(n) || 0);
    if (v >= 1e9) return (v / 1e9).toFixed(1).replace('.0', '') + 'tỷ';
    if (v >= 1e6) return (v / 1e6).toFixed(1).replace('.0', '') + 'tr';
    if (v >= 1e3) return Math.round(v / 1e3) + 'k';
    return v + 'đ';
  }
  function notify(msg, type) {
    if (typeof window.showToast === 'function') window.showToast(msg, type || 'info');
    else alert(msg);
  }

  /* === SMART VIETNAMESE CLASSIFIER (WORD-BOUNDARY SAFE, MATCHING 16 EXP + 4 INC) === */
  function smartClassifyText(type, text) {
    const p = normVi(text);
    if (!p.trim() || p.trim() === 'chuyen khoan ngan hang' || p.trim() === 'chuyen tien') {
      return type === 'income' ? 'cpl' : '❓ Chưa phân loại (cpl)';
    }
    if (type === 'income') {
      if (hasAny(p, ['luong', 'salary', 'payroll', 'tra luong'])) return findCat('income', 'luong', 'Lương (l)');
      if (hasAny(p, ['thuong', 'bonus', 'hoa hong', 'kpi'])) return findCat('income', 'thuong', 'Thưởng (th)');
      if (hasAny(p, ['ban hang', 'don hang', 'chot don', 'cod', 'tiktok shop'])) return findCat('income', 'ban hang', 'Bán hàng (bh)');
      return 'cpl';
    }
    if (hasAny(p, ['bieu bo me', 'gui bo me', 'gui me', 'gui bo', 'bao hieu'])) return findCat('expense', 'bieu bo me', 'Biếu bố mẹ (bm)');
    if (hasAny(p, ['cong tac phi', 'cong tac', 'tiep khach'])) return findCat('expense', 'cong tac phi', 'Công tác phí (ctp)');
    if (hasAny(p, ['an uong', 'an sang', 'an trua', 'an toi', 'bun', 'pho', 'com', 'banh mi', 'hu tieu', 'lau', 'nuong', 'buffet', 'nhau', 'quan an', 'nha hang', 'kfc', 'lotteria', 'jollibee', 'pizza', 'grabfood', 'shopeefood', 'highlands', 'phuc long', 'starbucks', 'katinat', 'ca phe', 'cafe', 'coffee', 'tra sua', 'tra da', 'winmart', 'bach hoa xanh', 'coopmart', 'lotte mart', 'aeon', 'circle k', 'gs25', 'di cho', 'sieu thi'])) return findCat('expense', 'an uong', 'Ăn uống (au)');
    if (hasAny(p, ['do xang', 'xang', 'petrolimex', 'pvoil', 'gui xe', 've xe', 'grab', 'grabbike', 'grabcar', 'xanh sm', 'taxi', 'vetc', 'epass', 'cau duong'])) return findCat('expense', 'xang xe ca nhan', 'Xăng xe cá nhân (xx)');
    if (hasAny(p, ['thue nha', 'tien nha', 'tien phong', 'tien dien', 'evn', 'tien nuoc', 'internet', 'wifi', 'fpt telecom', 'vnpt', 'chung cu', 'tien rac'])) return findCat('expense', 'thue nha', 'Thuê nhà (tn)');
    if (hasAny(p, ['dien thoai', 'nap the', '4g', '5g', 'data', 'viettel', 'vinaphone', 'mobifone'])) return findCat('expense', 'dien thoai', 'Điện thoại (dt)');
    if (hasAny(p, ['kham benh', 'benh vien', 'phong kham', 'nha khoa', 'nha thuoc', 'long chau', 'pharmacity', 'an khang', 'mua thuoc', 'thuoc', 'vitamin'])) return findCat('expense', 'kham benh', 'Khám bệnh, thuốc (kb)');
    if (hasAny(p, ['shopee', 'lazada', 'tiki', 'tiktok shop', 'mua sam', 'quan ao', 'ao thun', 'ao so mi', 'quan jean', 'vay', 'giay', 'dep', 'tui xach', 'my pham', 'gia dung', 'vat dung', 'uniqlo', 'zara', 'cellphones', 'fpt shop', 'the gioi di dong'])) return findCat('expense', 'mua sam', 'Mua sắm (ms)');
    if (hasAny(p, ['sua chua', 'sua xe', 'thay dau', 'bao duong', 'va xe', 'rua xe', 'sua dien thoai', 'sua laptop'])) return findCat('expense', 'sua chua', 'Sửa chữa (sc)');
    if (hasAny(p, ['qua tang', 'tang qua', 'sinh nhat', 'dam cuoi', 'tien mung', 'li xi', 'hoa tuoi'])) return findCat('expense', 'qua tang', 'Quà tặng (qt)');
    if (hasAny(p, ['giai tri', 'xem phim', 'cgv', 'netflix', 'spotify', 'karaoke', 'game', 'du lich', 'homestay', 'gym', 'pickleball', 'cau long'])) return findCat('expense', 'giai tri', 'Giải trí (gt)');
    if (hasAny(p, ['tiet kiem', 'hu 365', 'tich luy', 'so tiet kiem'])) return findCat('expense', 'tiet kiem', 'Tiết kiệm (tk)');
    if (hasAny(p, ['dau tu', 'chung khoan', 'co phieu', 'etf', 'mua vang', 'pnj', 'doji', 'ssi', 'tcbs'])) return findCat('expense', 'dau tu', 'Đầu tư (dtu)');
    return '❓ Chưa phân loại (cpl)';
  }

  function findCat(type, needle, fallback) {
    const pool = (window.appState && (type === 'income' ? window.appState.incomeCategories : window.appState.expenseCategories)) || [];
    const hit = pool.find((c) => normVi(c).includes(needle));
    return hit || fallback;
  }

  /* === COUPLE / HOUSEHOLD CONFIG === */
  function getHouseholdInfo() {
    return (window.__QLTC_HOUSEHOLD && window.__QLTC_HOUSEHOLD.checked) ? window.__QLTC_HOUSEHOLD : null;
  }
  function isHouseholdShared() {
    const hh = getHouseholdInfo();
    return Boolean(hh && hh.isShared);
  }
  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function fmtIsoVi(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
  function loadCouple() {
    const shared = isHouseholdShared();
    try {
      const s = window.appState && window.appState.settings && window.appState.settings.coupleMode;
      const base = (s && typeof s === 'object')
        ? s
        : (JSON.parse(localStorage.getItem(COUPLE_KEY) || '{}') || {});
      const splitDate = base.splitScheduledDate || '';
      const hasExplicitEnabled = typeof base.enabled === 'boolean';
      let enabled = hasExplicitEnabled ? base.enabled : shared;
      if (splitDate && todayIso() >= splitDate) enabled = false;
      if (!shared) enabled = false;
      return {
        enabled,
        me: base.me || 'Mình',
        partner: base.partner || 'Người ấy',
        partnerEmail: base.partnerEmail || '',
        splitMode: base.splitMode || 'now',
        splitScheduledDate: splitDate,
        splitRequestedAt: base.splitRequestedAt || ''
      };
    } catch (_) {
      return { enabled: shared, me: 'Mình', partner: 'Người ấy', partnerEmail: '', splitMode: 'now', splitScheduledDate: '', splitRequestedAt: '' };
    }
  }
  function saveCouple(cfg) {
    try { localStorage.setItem(COUPLE_KEY, JSON.stringify(cfg)); } catch (_) {}
    if (window.appState && window.appState.settings) {
      window.appState.settings.coupleMode = cfg;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateSettings', { settings: window.appState.settings }, false).catch(() => {});
      }
    }
    updateCoupleStrip();
  }

  function parseOwner(note, cfg) {
    const s = String(note || '');
    const m = s.match(/^\[(Vợ|Chồng|Chung|[^\]]{1,12})\]\s*/i);
    if (m) return m[1];
    return cfg && cfg.me ? cfg.me : 'Mình';
  }

  function injectStyles() {
    if (document.getElementById('qltc-pro-up-css')) return;
    const style = document.createElement('style');
    style.id = 'qltc-pro-up-css';
    style.textContent = `
      /* Banner hướng dẫn Vốn ban đầu vs Thu nhập mới */
      #qltc-asset-guide {
        border-radius: 14px; padding: 12px 14px; margin-bottom: 12px;
        background: rgba(16, 185, 129, 0.08);
        border: 1px solid rgba(16, 185, 129, 0.28);
        font-size: 12px; line-height: 1.5;
      }
      .qag-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 8px; }
      @media (max-width: 640px) { .qag-grid { grid-template-columns: 1fr; } }
      .qag-box {
        padding: 9px 11px; border-radius: 11px;
        background: rgba(148, 163, 184, 0.1); border: 1px solid rgba(148, 163, 184, 0.2);
      }

      /* Thẻ Cặp vợ chồng trên Dashboard */
      #qltc-couple-strip {
        display: none; border-radius: 14px; padding: 10px 12px; margin-bottom: 8px;
        background: rgba(236, 72, 153, 0.09); border: 1px solid rgba(236, 72, 153, 0.28);
        font-size: 11.5px;
      }
      .qcs-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-top: 7px; }
      .qcs-tab {
        padding: 6px 4px; border-radius: 9px; font-size: 11px; font-weight: 700;
        border: 1px solid rgba(236, 72, 153, 0.28); background: rgba(148,163,184,0.08);
        color: inherit; cursor: pointer; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .qcs-tab.active { background: #db2777; color: #fff; border-color: transparent; }
      .qcs-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 8px; }
      .qcs-cell {
        padding: 7px 9px; border-radius: 10px; background: rgba(148, 163, 184, 0.12);
        font-variant-numeric: tabular-nums;
      }

      /* Modal Quét hóa đơn */
      #qltc-receipt-modal {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        width: 100vw; height: 100dvh; z-index: 99999;
        background: rgba(2, 6, 23, 0.8);
        display: none; align-items: center; justify-content: center;
        padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
        box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif;
      }
      .qrc-card {
        width: 100%; max-width: min(480px, calc(100vw - 24px)); max-height: 86dvh;
        display: flex; flex-direction: column; overflow: hidden;
        background: #0b1622; color: #f8fafc; border: 1px solid #334155;
        border-radius: 18px; box-shadow: 0 24px 64px rgba(0,0,0,0.65);
      }
      html[data-qltc-theme="light"] .qrc-card { background: #ffffff; color: #0f172a; border-color: #cbd5e1; }
      html[data-qltc-theme="rose"] .qrc-card { background: #ffffff; color: #4c0519; border-color: #f9a8d4; }
      .qrc-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid rgba(148,163,184,0.22); }
      .qrc-body { overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 14px 16px; font-size: 12.5px; space-y: 10px; }
      .qrc-field { margin-bottom: 10px; }
      .qrc-field label { display: block; font-size: 11px; font-weight: 700; opacity: 0.78; margin-bottom: 4px; }
      .qrc-field input, .qrc-field select {
        width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 10px;
        border: 1px solid rgba(148,163,184,0.38); background: rgba(15,23,42,0.16);
        color: inherit; font-size: 15px; outline: none;
      }
      .qrc-pay-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
      .qrc-pay-btn {
        padding: 9px 10px; border-radius: 11px; font-size: 12px; font-weight: 700;
        border: 1.5px solid rgba(148,163,184,0.35); background: transparent; color: inherit; cursor: pointer;
      }
      .qrc-pay-btn.active { background: #0d9488; color: #fff; border-color: transparent; }
      .qrc-btn {
        padding: 7px 14px; border-radius: 10px; font-size: 12px; font-weight: 700;
        border: 1px solid rgba(148,163,184,0.35); background: transparent; color: inherit; cursor: pointer;
      }
      .qrc-btn-pri { background: #0d9488; color: #fff; border-color: transparent; }
    `;
    document.head.appendChild(style);
  }

  /* === 1. KHUNG HƯỚNG DẪN VỐN BAN ĐẦU VS THU NHẬP MỚI === */
  function mountAssetGuide() {
    const view = document.getElementById('view-assets');
    if (!view || document.getElementById('qltc-asset-guide')) return;
    const box = document.createElement('div');
    box.id = 'qltc-asset-guide';
    box.innerHTML = `
      <div style="font-weight:800;font-size:13px;">💡 Hướng dẫn nhanh cho người mới (để không nhập nhầm số tiền)</div>
      <div class="qag-grid">
        <div class="qag-box">
          <strong>1. Tiền &amp; tài sản CÓ SẴN lúc mới mở app</strong><br/>
          Nhập <strong>1 lần duy nhất</strong> vào mục <strong>TS Ban Đầu</strong> (tiền mặt đang có, số dư NH, tiết kiệm, vàng...).
        </div>
        <div class="qag-box">
          <strong>2. Tiền kiếm thêm từ hôm nay (Lương, Thưởng...)</strong><br/>
          Bấm <strong>＋ Ghi mới → Thu nhập</strong>. App tự cộng vào <strong>Tổng tài sản hiện có</strong> — <em>không sửa lại TS Ban Đầu</em>.
        </div>
      </div>
    `;
    view.insertBefore(box, view.firstElementChild);
  }

  /* === 2. CÀI ĐẶT CHẾ ĐỘ CẶP VỢ CHỒNG TRONG TÀI SẢN & CÀI ĐẶT === */
  function mountCoupleSettingsCard() {
    const view = document.getElementById('view-assets');
    if (!view) return;
    const oldCard = document.getElementById('qltc-couple-cfg-card');
    if (!isHouseholdShared()) {
      if (oldCard) oldCard.remove();
      const promo = document.createElement('div');
      promo.id = 'qltc-couple-cfg-card';
      promo.className = 'p-4 rounded-2xl bg-white dark:bg-slate-900 border border-pink-500/25 space-y-1.5 mt-3';
      promo.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <div class="font-extrabold text-sm">💑 Chế độ Cặp vợ chồng / Gia đình</div>
          <span class="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-pink-500/15 text-pink-400 border border-pink-500/30 shrink-0">Dùng riêng</span>
        </div>
        <div class="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
          App có hỗ trợ dùng chung 2 người (tách rõ tab <b>Tổng / Vợ / Chồng / Chung</b>, dữ liệu riêng tư theo mã gia đình độc lập). Vui lòng liên hệ người bán để chuyển sang chế độ vợ chồng.
        </div>
      `;
      view.appendChild(promo);
      return;
    }
    if (oldCard) oldCard.remove();

    const hh = getHouseholdInfo();
    const cfg = loadCouple();
    const schedActive = Boolean(cfg.splitScheduledDate && todayIso() < cfg.splitScheduledDate);
    const card = document.createElement('div');
    card.id = 'qltc-couple-cfg-card';
    card.className = 'p-4 rounded-2xl bg-white dark:bg-slate-900 border border-pink-500/30 space-y-3 mt-3';
    card.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div>
          <div class="font-extrabold text-sm">💑 Chế độ Cặp vợ chồng (Dùng chung gia đình)</div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400">Mã gia đình: <span class="font-mono font-bold text-pink-500">${esc(hh.householdId || '')}</span> • Phân rõ khoản của Vợ, Chồng, Chung.</div>
        </div>
        <label class="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0">
          <input id="qc-enable" type="checkbox" ${cfg.enabled ? 'checked' : ''} class="w-4 h-4 rounded" />
          <span>Bật</span>
        </label>
      </div>
      ${schedActive ? `
        <div id="qc-sched-banner" class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-[11.5px] text-amber-300 flex items-center justify-between gap-2">
          <span>⏳ Đã hẹn ngắt chế độ vợ chồng từ ngày <b>${esc(fmtIsoVi(cfg.splitScheduledDate))}</b>.</span>
          <button id="qc-cancel-sched" type="button" class="px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 text-slate-100 text-[11px] font-bold cursor-pointer shrink-0">Hủy hẹn</button>
        </div>
      ` : ''}
      <div id="qc-fields" class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs ${cfg.enabled ? '' : 'hidden'}">
        <input id="qc-me" type="text" value="${esc(cfg.me)}" placeholder="Tên bạn (VD: Vợ)" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
        <input id="qc-partner" type="text" value="${esc(cfg.partner)}" placeholder="Tên người ấy (VD: Chồng)" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
        <input id="qc-email" type="email" value="${esc(cfg.partnerEmail)}" placeholder="Gmail người ấy" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
      </div>
      <div id="qc-split-box" class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2 text-xs ${cfg.enabled ? 'hidden' : ''}">
        <div class="font-bold text-rose-400">Chọn thời điểm ngắt / tách chế độ vợ chồng:</div>
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="radio" name="qc-split-mode" value="now" ${cfg.splitMode !== 'date' ? 'checked' : ''} />
          <span>Tách ngay bây giờ</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer">
          <input type="radio" name="qc-split-mode" value="date" ${cfg.splitMode === 'date' ? 'checked' : ''} />
          <span>Đợi đến ngày tùy chọn:</span>
        </label>
        <input id="qc-split-date" type="date" min="${todayIso()}" value="${esc(cfg.splitScheduledDate || todayIso())}" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${cfg.splitMode === 'date' ? '' : 'hidden'}" />
        <div class="text-[11px] opacity-80">Dữ liệu cũ của từng người không bị mất. Sau khi ngắt, hệ thống sẽ chuyển về chế độ cá nhân.</div>
      </div>
      <div class="flex justify-end">
        <button id="qc-save" type="button" class="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold cursor-pointer">Lưu chế độ gia đình</button>
      </div>
    `;
    view.appendChild(card);

    const chk = card.querySelector('#qc-enable');
    const fields = card.querySelector('#qc-fields');
    const splitBox = card.querySelector('#qc-split-box');
    const dateInp = card.querySelector('#qc-split-date');

    chk.addEventListener('change', (e) => {
      const on = e.target.checked;
      fields.classList.toggle('hidden', !on);
      splitBox.classList.toggle('hidden', on);
    });
    card.querySelectorAll('input[name="qc-split-mode"]').forEach((r) => {
      r.addEventListener('change', () => {
        const isDate = card.querySelector('input[name="qc-split-mode"]:checked').value === 'date';
        dateInp.classList.toggle('hidden', !isDate);
      });
    });

    const cancelBtn = card.querySelector('#qc-cancel-sched');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        const next = {
          enabled: true,
          me: card.querySelector('#qc-me').value.trim() || 'Mình',
          partner: card.querySelector('#qc-partner').value.trim() || 'Người ấy',
          partnerEmail: card.querySelector('#qc-email').value.trim(),
          splitMode: 'now',
          splitScheduledDate: '',
          splitRequestedAt: ''
        };
        saveCouple(next);
        mountCoupleSettingsCard();
        notify('Đã hủy lịch ngắt chế độ vợ chồng.', 'success');
      });
    }

    card.querySelector('#qc-save').addEventListener('click', async () => {
      const on = chk.checked;
      const me = card.querySelector('#qc-me').value.trim() || 'Mình';
      const partner = card.querySelector('#qc-partner').value.trim() || 'Người ấy';
      const partnerEmail = card.querySelector('#qc-email').value.trim();

      if (on) {
        saveCouple({ enabled: true, me, partner, partnerEmail, splitMode: 'now', splitScheduledDate: '', splitRequestedAt: '' });
        mountCoupleSettingsCard();
        notify('Đã lưu cài đặt chế độ Cặp vợ chồng!', 'success');
        return;
      }

      const mode = card.querySelector('input[name="qc-split-mode"]:checked').value;
      const chosenDate = (dateInp.value || '').trim();
      if (mode === 'date' && (!chosenDate || chosenDate < todayIso())) {
        notify('Vui lòng chọn ngày ngắt hợp lệ (từ hôm nay trở đi).', 'warning');
        return;
      }

      const msg = mode === 'date'
        ? `Xác nhận hẹn ngắt chế độ vợ chồng từ ngày ${fmtIsoVi(chosenDate)}?`
        : 'Xác nhận tách chế độ vợ chồng ngay bây giờ? Dữ liệu cũ vẫn được giữ nguyên.';
      const ok = (typeof window.tcConfirm === 'function') ? await window.tcConfirm(msg) : window.confirm(msg);
      if (!ok) return;

      if (mode === 'date' && chosenDate > todayIso()) {
        saveCouple({
          enabled: true,
          me,
          partner,
          partnerEmail,
          splitMode: 'date',
          splitScheduledDate: chosenDate,
          splitRequestedAt: new Date().toISOString()
        });
        mountCoupleSettingsCard();
        notify(`Đã hẹn ngắt chế độ vợ chồng từ ngày ${fmtIsoVi(chosenDate)}.`, 'success');
        return;
      }

      // Split immediately
      let serverUpdated = false;
      try {
        const sb = window.SUPABASE_CLIENT || window.supabaseClient;
        const myEmail = hh && hh.email;
        if (sb && myEmail && hh.isOwner) {
          const { error } = await sb.from('approved_users').update({ household_id: null, display_label: 'Thành viên' }).eq('email', myEmail);
          if (!error) serverUpdated = true;
        }
      } catch (_) {}

      saveCouple({
        enabled: false,
        me,
        partner,
        partnerEmail,
        splitMode: 'now',
        splitScheduledDate: todayIso(),
        splitRequestedAt: new Date().toISOString()
      });

      if (serverUpdated) {
        window.__QLTC_HOUSEHOLD = { ...(window.__QLTC_HOUSEHOLD || {}), householdId: null, isShared: false };
        mountCoupleSettingsCard();
        notify('Đã tách khỏi chế độ vợ chồng ngay lập tức.', 'success');
      } else {
        mountCoupleSettingsCard();
        notify('Đã tắt chế độ vợ chồng trên tài khoản của bạn. Nếu muốn hủy hẳn mã gia đình trên máy chủ, hãy báo chủ app.', 'info');
      }
    });
  }

  window.addEventListener('qltc:household-changed', () => {
    try { mountCoupleSettingsCard(); updateCoupleStrip(); } catch (_) {}
  });

  function mountCoupleStrip() {
    const dash = document.getElementById('view-dashboard');
    if (!dash || document.getElementById('qltc-couple-strip')) return;
    const recap = document.getElementById('qltc-recap-card') || dash.firstElementChild;
    const strip = document.createElement('div');
    strip.id = 'qltc-couple-strip';
    if (recap && recap.parentNode) recap.insertAdjacentElement('afterend', strip);
    else dash.insertBefore(strip, dash.firstElementChild);
  }

  let coupleActiveTab = 'all';

  function updateCoupleStrip() {
    const strip = document.getElementById('qltc-couple-strip');
    if (!strip) return;
    const cfg = loadCouple();
    if (!cfg.enabled) { strip.style.display = 'none'; return; }
    strip.style.display = 'block';

    const now = new Date();
    const y = (window.appState && window.appState.settings && Number(window.appState.settings.year)) || now.getFullYear();
    const sel = document.getElementById('select-month') || document.getElementById('global-month-filter') || document.getElementById('global-month-select');
    const m = sel && Number(sel.value) ? Number(sel.value) : (now.getMonth() + 1);
    const prefix = `${y}-${String(m).padStart(2, '0')}`;
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];

    const stats = {
      all: { inc: 0, exp: 0 },
      me: { inc: 0, exp: 0 },
      partner: { inc: 0, exp: 0 },
      shared: { inc: 0, exp: 0 }
    };
    txs.forEach((t) => {
      if (!String(t.date || '').startsWith(prefix)) return;
      const a = Number(t.amount) || 0;
      const k = t.type === 'income' ? 'inc' : 'exp';
      const o = parseOwner(t.note, cfg).toLowerCase();
      stats.all[k] += a;
      if (o === 'chung') stats.shared[k] += a;
      else if (o === cfg.partner.toLowerCase()) stats.partner[k] += a;
      else stats.me[k] += a;
    });

    const cur = stats[coupleActiveTab] || stats.all;
    const net = cur.inc - cur.exp;
    strip.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span style="font-weight:800;">💑 Gia đình — Tháng ${m}</span>
        <span style="font-size:10.5px;opacity:0.75;">Chọn tab để xem riêng</span>
      </div>
      <div class="qcs-tabs">
        <button type="button" class="qcs-tab ${coupleActiveTab === 'all' ? 'active' : ''}" data-ctab="all">Tổng</button>
        <button type="button" class="qcs-tab ${coupleActiveTab === 'me' ? 'active' : ''}" data-ctab="me">${esc(cfg.me)}</button>
        <button type="button" class="qcs-tab ${coupleActiveTab === 'partner' ? 'active' : ''}" data-ctab="partner">${esc(cfg.partner)}</button>
        <button type="button" class="qcs-tab ${coupleActiveTab === 'shared' ? 'active' : ''}" data-ctab="shared">Chung</button>
      </div>
      <div class="qcs-row">
        <div class="qcs-cell"><div style="opacity:0.7;">Thu</div><div style="font-weight:800;color:#10b981;">${fmtShort(cur.inc)}</div></div>
        <div class="qcs-cell"><div style="opacity:0.7;">Chi</div><div style="font-weight:800;color:#fb7185;">${fmtShort(cur.exp)}</div></div>
        <div class="qcs-cell"><div style="opacity:0.7;">Còn lại</div><div style="font-weight:800;color:${net >= 0 ? '#10b981' : '#f43f5e'};">${net >= 0 ? '+' : '-'}${fmtShort(net)}</div></div>
      </div>
    `;
    strip.querySelectorAll('[data-ctab]').forEach((b) => {
      b.addEventListener('click', () => {
        coupleActiveTab = b.getAttribute('data-ctab');
        updateCoupleStrip();
      });
    });
  }

  /* === 3. QUÉT HÓA ĐƠN (HỎI RÕ TIỀN MẶT HAY CHUYỂN KHOẢN ĐỂ TRÁNH TRÙNG GMAIL) === */
  let receiptPayMethod = 'unpaid';

  function buildReceiptModal() {
    if (document.getElementById('qltc-receipt-modal')) return;
    const bd = document.createElement('div');
    bd.id = 'qltc-receipt-modal';
    bd.innerHTML = `
      <div class="qrc-card">
        <div class="qrc-head">
          <div style="font-size:15px;font-weight:800;">🧾 Quét hóa đơn thông minh</div>
          <button id="qrc-close" type="button" class="qrc-btn">Đóng ×</button>
        </div>
        <div class="qrc-body">
          <div class="qrc-field">
            <label>1. Chụp hoặc chọn ảnh hóa đơn / biên lai</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px;">
              <label for="qrc-file-cam" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 8px;border-radius:12px;border:1px solid rgba(20,184,166,0.55);background:rgba(15,118,110,0.22);font-size:12.5px;font-weight:700;cursor:pointer;text-align:center;">📷 Chụp ảnh</label>
              <label for="qrc-file" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 8px;border-radius:12px;border:1px solid rgba(56,189,248,0.55);background:rgba(14,165,233,0.18);font-size:12.5px;font-weight:700;cursor:pointer;text-align:center;">🖼️ Chọn ảnh / Tệp</label>
            </div>
            <input id="qrc-file-cam" type="file" accept="image/*" capture="environment" style="display:none;" />
            <input id="qrc-file" type="file" accept="image/*" style="display:none;" />
            <div id="qrc-file-name" style="font-size:11px;opacity:0.75;margin-top:6px;text-align:center;">Chưa chọn ảnh hóa đơn nào</div>
            <img id="qrc-preview" style="display:none;max-height:160px;margin:8px auto 0;border-radius:10px;border:1px solid rgba(148,163,184,0.3);" />
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;gap:8px;">
              <span id="qrc-ocr-status" style="font-size:11px;opacity:0.78;">Hỗ trợ tự đọc chữ tiếng Việt từ ảnh</span>
              <button id="qrc-btn-ocr" type="button" class="qrc-btn" style="font-size:11px;padding:4px 9px;">Đọc chữ từ ảnh</button>
            </div>
          </div>

          <div class="qrc-field">
            <label>2. Hóa đơn này bạn đã thanh toán chưa?</label>
            <div style="display:grid;grid-template-columns:1fr;gap:6px;margin-bottom:8px;">
              <button type="button" class="qrc-pay-btn" data-pay="paid_transfer">✅ Đã chuyển khoản rồi (không ghi trùng)</button>
              <button type="button" class="qrc-pay-btn" data-pay="paid_cash">💵 Đã trả tiền mặt rồi</button>
              <button type="button" class="qrc-pay-btn active" data-pay="unpaid">⏳ Chưa trả / Chưa ghi sổ — Ghi vào Thu/Chi</button>
            </div>
            <div id="qrc-skip-box" style="display:none;font-size:12px;padding:10px 12px;border-radius:11px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);line-height:1.45;">
              <div id="qrc-skip-msg" style="font-weight:700;margin-bottom:6px;">Hóa đơn này đã thanh toán chuyển khoản trước đó — không cần ghi thêm để tránh bị cộng trùng với giao dịch ngân hàng.</div>
              <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
                <button id="qrc-btn-force-cash" type="button" class="qrc-btn" style="display:none;font-size:11px;">Chưa ghi tiền mặt — Ghi ngay</button>
                <button id="qrc-btn-done-skip" type="button" class="qrc-btn qrc-btn-pri" style="font-size:11.5px;">Đã hiểu — Đóng</button>
              </div>
            </div>
          </div>

          <div id="qrc-form-fields">
            <div class="qrc-field">
              <label>Số tiền (VNĐ)</label>
              <input id="qrc-amt" type="number" min="0" step="1000" placeholder="VD: 125000" />
            </div>
            <div class="qrc-field">
              <label>Nội dung / Cửa hàng</label>
              <input id="qrc-note" type="text" placeholder="VD: WinMart mua rau thịt" />
            </div>
            <div class="qrc-field">
              <label>Hạng mục đề xuất (tự nhận diện)</label>
              <select id="qrc-cat"></select>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:6px;">
              <button id="qrc-save" type="button" class="qrc-btn qrc-btn-pri">Lưu vào Chi tiêu</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(bd);

    bd.querySelector('#qrc-close').addEventListener('click', closeReceiptModal);
    bd.addEventListener('click', (e) => { if (e.target === bd) closeReceiptModal(); });

    const skipBox = bd.querySelector('#qrc-skip-box');
    const skipMsg = bd.querySelector('#qrc-skip-msg');
    const forceCashBtn = bd.querySelector('#qrc-btn-force-cash');
    const formFields = bd.querySelector('#qrc-form-fields');
    bd.querySelector('#qrc-btn-done-skip').addEventListener('click', () => {
      notify('Đã bỏ qua hóa đơn đã thanh toán — không ghi trùng!', 'info');
      closeReceiptModal();
    });
    forceCashBtn.addEventListener('click', () => {
      receiptPayMethod = 'cash_new';
      skipBox.style.display = 'none';
      formFields.style.display = 'block';
    });
    bd.querySelectorAll('.qrc-pay-btn').forEach((b) => {
      b.addEventListener('click', () => {
        receiptPayMethod = b.getAttribute('data-pay');
        bd.querySelectorAll('.qrc-pay-btn').forEach((x) => x.classList.toggle('active', x === b));
        if (receiptPayMethod === 'paid_transfer') {
          skipMsg.textContent = 'Đã chuyển khoản trước đó — bỏ qua không ghi thêm để tránh trùng 100% với giao dịch Gmail ngân hàng.';
          forceCashBtn.style.display = 'none';
          skipBox.style.display = 'block';
          formFields.style.display = 'none';
        } else if (receiptPayMethod === 'paid_cash') {
          skipMsg.textContent = 'Nếu bạn đã tự ghi khoản tiền mặt này rồi thì bấm Đóng. Nếu chưa ghi thì bấm nút bên cạnh để thêm vào sổ.';
          forceCashBtn.style.display = 'inline-block';
          skipBox.style.display = 'block';
          formFields.style.display = 'none';
        } else {
          skipBox.style.display = 'none';
          formFields.style.display = 'block';
        }
      });
    });

    const handlePickedFile = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      window.__qrcPickedFile = f;
      const img = document.getElementById('qrc-preview');
      img.src = URL.createObjectURL(f);
      img.style.display = 'block';
      const fn = document.getElementById('qrc-file-name');
      if (fn) fn.textContent = 'Đã chọn: ' + (f.name || 'Ảnh hóa đơn');
    };
    bd.querySelector('#qrc-file').addEventListener('change', handlePickedFile);
    bd.querySelector('#qrc-file-cam').addEventListener('change', handlePickedFile);

    bd.querySelector('#qrc-note').addEventListener('input', (e) => {
      const suggested = smartClassifyText('expense', e.target.value);
      const sel = document.getElementById('qrc-cat');
      if (sel && suggested) {
        const opt = Array.from(sel.options).find((o) => o.value === suggested);
        if (opt) sel.value = suggested;
      }
    });

    bd.querySelector('#qrc-btn-ocr').addEventListener('click', async () => {
      const f = window.__qrcPickedFile || (document.getElementById('qrc-file').files && document.getElementById('qrc-file').files[0]) || (document.getElementById('qrc-file-cam').files && document.getElementById('qrc-file-cam').files[0]);
      const st = document.getElementById('qrc-ocr-status');
      if (!f) return notify('Vui lòng chụp hoặc chọn ảnh hóa đơn trước.', 'warn');
      st.textContent = 'Đang tải bộ đọc ảnh OCR...';
      try {
        if (!window.Tesseract) {
          await new Promise((res, rej) => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
            s.onload = res; s.onerror = rej;
            document.head.appendChild(s);
          });
        }
        st.textContent = 'Đang đọc chữ trên hóa đơn...';
        const out = await window.Tesseract.recognize(f, 'vie+eng');
        const txt = (out && out.data && out.data.text) || '';
        const nums = (txt.match(/\d{1,3}(?:[.,]\d{3})+/g) || [])
          .map((x) => parseInt(x.replace(/[.,]/g, ''), 10))
          .filter((n) => n >= 1000 && n < 500000000);
        if (nums.length) document.getElementById('qrc-amt').value = Math.max(...nums);
        const firstLine = txt.split('\n').map((l) => l.trim()).find((l) => l.length >= 4) || '';
        if (firstLine) {
          const nInp = document.getElementById('qrc-note');
          nInp.value = firstLine.slice(0, 60);
          nInp.dispatchEvent(new Event('input'));
        }
        st.textContent = 'Đã đọc xong! Hãy kiểm tra lại số tiền và hạng mục.';
      } catch (err) {
        st.textContent = 'Không tự đọc được ảnh — bạn nhập nhanh số tiền bên dưới nhé.';
      }
    });

    bd.querySelector('#qrc-save').addEventListener('click', async () => {
      const amount = Math.round(Number(document.getElementById('qrc-amt').value) || 0);
      if (amount <= 0) return notify('Vui lòng nhập số tiền hợp lệ.', 'warn');
      const noteRaw = document.getElementById('qrc-note').value.trim() || 'Hóa đơn';
      const cat = document.getElementById('qrc-cat').value || '❓ Chưa phân loại (cpl)';
      const tag = receiptPayMethod === 'cash_new' ? '[Tiền mặt]' : '[Hóa đơn chưa trả]';
      const now = new Date();
      const tx = {
        id: 'rcpt_' + Date.now(),
        type: 'expense',
        date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
        timestamp: now.toLocaleString('vi-VN'),
        account: receiptPayMethod === 'cash_new' ? 'Tiền mặt' : 'Hóa đơn',
        category: cat,
        amount,
        note: `${tag} ${noteRaw}`,
        score: ''
      };
      if (typeof window.postGasAction === 'function') {
        await window.postGasAction('addTransaction', { transaction: tx }, true);
      }
      notify(`Đã lưu hóa đơn ${amount.toLocaleString('vi-VN')} ₫ → ${cat}`, 'success');
      closeReceiptModal();
    });
  }

  function populateReceiptCats() {
    const sel = document.getElementById('qrc-cat');
    if (!sel) return;
    const list = (window.appState && Array.isArray(window.appState.expenseCategories) && window.appState.expenseCategories.length)
      ? window.appState.expenseCategories
      : ['Ăn uống (au)', 'Mua sắm (ms)', 'Xăng xe cá nhân (xx)', 'Thuê nhà (tn)', 'Khám bệnh, thuốc (kb)', '❓ Chưa phân loại (cpl)'];
    sel.innerHTML = list.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  }

  function openReceiptModal() {
    buildReceiptModal();
    populateReceiptCats();
    document.getElementById('qltc-receipt-modal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
  function closeReceiptModal() {
    const bd = document.getElementById('qltc-receipt-modal');
    if (bd) bd.style.display = 'none';
    document.body.style.overflow = '';
  }

  function mountMenuReceiptBtn() {
    const slot = document.getElementById('qltc-menu-extras');
    if (!slot || document.getElementById('qltc-menu-receipt-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'qltc-menu-receipt-btn';
    btn.type = 'button';
    btn.style.order = '3';
    btn.className = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition text-left cursor-pointer';
    btn.innerHTML = '<span>🧾</span><span>Quét hóa đơn</span>';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sb = document.getElementById('sidebar');
      if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
      openReceiptModal();
    });
    slot.appendChild(btn);
  }

  function init() {
    injectStyles();
    mountAssetGuide();
    mountCoupleSettingsCard();
    mountCoupleStrip();
    mountMenuReceiptBtn();
    setTimeout(mountMenuReceiptBtn, 700);
    updateCoupleStrip();
    if (typeof window.renderAll === 'function' && !window._qltcProUpHooked) {
      window._qltcProUpHooked = true;
      const orig = window.renderAll;
      window.renderAll = function () {
        const r = orig.apply(this, arguments);
        setTimeout(() => { updateCoupleStrip(); mountAssetGuide(); mountCoupleSettingsCard(); }, 80);
        return r;
      };
    }
    setInterval(updateCoupleStrip, 3500);
  }

  window.QLTC_PRO = { openReceipt: openReceiptModal, smartClassify: smartClassifyText, loadCouple };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
