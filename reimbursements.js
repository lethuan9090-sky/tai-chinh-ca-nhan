(function () {
  const STORE_KEY = 'qltc_reimbursements_v1';

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtVnd(n) {
    const v = Math.round(Math.abs(Number(n) || 0));
    return v.toLocaleString('vi-VN') + ' đ';
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function normCat(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function isCtpCat(cat) {
    const n = normCat(cat);
    return n.includes('cong tac phi') || n.includes('(ctp)') || n === 'ctp';
  }

  function getExpenseCats() {
    const st = window.appState || {};
    const raw = Array.isArray(st.expenseCategories) && st.expenseCategories.length
      ? st.expenseCategories
      : ['🍚 Ăn uống (au)', '🏠 Thuê nhà (tn)', '🛒 Mua sắm (ms)', '⛽ Xăng xe cá nhân (xx)', '🎉 Giải trí (gt)', '💊 Khám bệnh, thuốc (kb)', 'Tiền chi khác (ck)'];
    return raw.filter((c) => {
      const n = normCat(c);
      return n && !n.includes('chua phan loai') && n !== 'cpl';
    });
  }

  function getIncomeRefundCat() {
    const st = window.appState || {};
    const inc = Array.isArray(st.incomeCategories) ? st.incomeCategories : [];
    const hit = inc.find((c) => {
      const n = normCat(c);
      return n.includes('hoan') || n.includes('(thl)') || n === 'thl';
    });
    return hit || '↩️ Tiền hoàn lại (thl)';
  }

  function getAccountList() {
    const set = new Set(['Tiền mặt', 'Timo', 'Vietcombank', 'Techcombank', 'MB Bank', 'BIDV', 'VietinBank', 'ACB', 'VPBank', 'TPBank']);
    const assets = (window.appState && window.appState.settings && Array.isArray(window.appState.settings.assets))
      ? window.appState.settings.assets : [];
    for (const a of assets) {
      if (a && a.name) set.add(String(a.name).trim());
    }
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    for (const t of txs) {
      if (t && t.account) set.add(String(t.account).trim());
    }
    return Array.from(set).filter(Boolean);
  }

  function readRecords() {
    try {
      const s = window.appState && window.appState.settings && window.appState.settings.reimbursements;
      if (Array.isArray(s)) return s;
      const l = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(l) ? l : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecords(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (_) {}
    if (window.appState && window.appState.settings) {
      window.appState.settings.reimbursements = list;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        try {
          window.postGasAction('updateSettings', { settings: window.appState.settings }, false);
        } catch (_) {}
      }
    }
  }

  function getCurrentPeriod() {
    const now = new Date();
    const yEl = document.getElementById('filter-year');
    const mEl = document.getElementById('filter-month');
    const y = (yEl && Number(yEl.value)) || (window.appState && window.appState.settings && Number(window.appState.settings.year)) || now.getFullYear();
    const mVal = mEl ? mEl.value : String(now.getMonth() + 1);
    const m = (mVal && mVal !== 'ALL' && mVal !== 'all') ? Number(mVal) : null;
    return { year: y, month: m };
  }

  function matchPeriod(dateStr, period) {
    if (!dateStr) return false;
    const s = String(dateStr).slice(0, 10);
    let y = 0, m = 0;
    if (s.includes('-')) {
      const p = s.split('-');
      y = Number(p[0]); m = Number(p[1]);
    } else if (s.includes('/')) {
      const p = s.split('/');
      m = Number(p[1]); y = Number(p[2]);
    }
    if (!y || !m) return false;
    if (period.year && y !== period.year) return false;
    if (period.month && m !== period.month) return false;
    return true;
  }

  function getTodayIso() {
    if (typeof window.vnTodayIso === 'function') return window.vnTodayIso();
    try {
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      return `${p.find((x) => x.type === 'year').value}-${p.find((x) => x.type === 'month').value}-${p.find((x) => x.type === 'day').value}`;
    } catch (_) {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }

  function getNowTime() {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    } catch (_) {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }

  function extractTimeFromTx(tx) {
    if (tx && tx.timestamp) {
      const m = String(tx.timestamp).match(/(\d{1,2}:\d{2})/);
      if (m) return m[1].padStart(5, '0');
    }
    return getNowTime();
  }

  function detectRefundSource(tx) {
    if (!tx) return 'Tiền mặt (nhập tay)';
    const id = String(tx.id || '').toLowerCase();
    const acc = String(tx.account || '').toLowerCase();
    if (id.includes('voice')) return 'Ghi bằng giọng nói';
    if (id.includes('gmail') || id.includes('sms') || id.includes('ott')) return 'Chuyển khoản';
    if (acc.includes('tiền mặt') || acc.includes('tien mat')) return 'Tiền mặt (nhập tay)';
    return 'Chuyển khoản';
  }

  function findTxById(id) {
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    return txs.find((t) => String(t.id) === String(id)) || null;
  }

  function findRecordByTxId(txId) {
    return readRecords().find((r) => String(r.txId) === String(txId)) || null;
  }

  function stripRefundPrefix(note) {
    return String(note || '').replace(/^\[HOÀN:\s*[^\]]+\]\s*/i, '').trim();
  }

  function injectStyles() {
    if (document.getElementById('qltc-reimb-css')) return;
    const st = document.createElement('style');
    st.id = 'qltc-reimb-css';
    st.textContent = `
      .qltc-reimb-btn {
        display: inline-flex; align-items: center; gap: 3px;
        padding: 3px 8px; border-radius: 999px;
        font-size: 10.5px; font-weight: 700; cursor: pointer;
        border: 1px solid rgba(34, 211, 238, 0.45);
        background: rgba(34, 211, 238, 0.14);
        color: #67e8f9;
        margin-left: 4px;
        margin-top: 2px;
        vertical-align: middle;
        white-space: nowrap;
      }
      .qltc-reimb-btn.done {
        border-color: rgba(16, 185, 129, 0.55);
        background: rgba(16, 185, 129, 0.18);
        color: #6ee7b7;
      }
      html:not(.dark) .qltc-reimb-btn { color: #0e7490; background: rgba(6, 182, 212, 0.12); border-color: rgba(6, 182, 212, 0.45); }
      html:not(.dark) .qltc-reimb-btn.done { color: #047857; background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.5); }
      #qltc-reimb-modal {
        position: fixed; inset: 0; z-index: 12000;
        background: rgba(2, 6, 23, 0.72);
        backdrop-filter: blur(4px);
        display: flex; align-items: center; justify-content: center;
        padding: 16px;
      }
      #qltc-reimb-modal .rm-card {
        width: 100%; max-width: 440px;
        background: #0f172a; color: #f8fafc;
        border: 1px solid rgba(34, 211, 238, 0.35);
        border-radius: 18px; padding: 18px;
        box-shadow: 0 24px 60px rgba(0,0,0,0.55);
      }
      html:not(.dark) #qltc-reimb-modal .rm-card { background: #ffffff; color: #0f172a; }
      #qltc-reimb-modal input, #qltc-reimb-modal select {
        width: 100%; box-sizing: border-box;
        padding: 9px 11px; border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(30, 41, 59, 0.75); color: #f8fafc;
        font-size: 16px;
      }
      html:not(.dark) #qltc-reimb-modal input, html:not(.dark) #qltc-reimb-modal select {
        background: #f8fafc; color: #0f172a;
      }
      .rmb-cyan { color: #22d3ee; }
      .rmb-green { color: #34d399; }
      .rmb-summary-txt { color: #67e8f9; }
      html:not(.dark) .rmb-cyan { color: #0e7490; }
      html:not(.dark) .rmb-green { color: #047857; }
      html:not(.dark) .rmb-summary-txt { color: #0e7490; }
      .rmb-amber { color: #fbbf24; }
      html:not(.dark) .rmb-amber { color: #b45309; }
      .rmb-ctp-tag {
        display: inline-block; padding: 1px 6px; border-radius: 999px;
        font-size: 9.5px; font-weight: 800; letter-spacing: 0.03em;
        background: rgba(251, 191, 36, 0.18); color: #fbbf24;
        border: 1px solid rgba(251, 191, 36, 0.4); margin-left: 4px;
        vertical-align: middle;
      }
      html:not(.dark) .rmb-ctp-tag { color: #b45309; background: rgba(245, 158, 11, 0.14); border-color: rgba(217, 119, 6, 0.4); }
      #qltc-reimb-card { box-sizing: border-box; max-width: 100%; overflow: hidden; margin-bottom: 12px; }
      .qltc-rmb-row {
        display: flex; flex-direction: column; gap: 4px;
        padding: 9px 11px; border-radius: 12px;
        background: rgba(148, 163, 184, 0.08);
        border: 1px solid rgba(148, 163, 184, 0.14);
        font-size: 12px;
      }
      @media (min-width: 640px) {
        .qltc-rmb-row { flex-direction: row; align-items: center; justify-content: space-between; gap: 10px; }
      }
      #qltc-btn-add-reimb { white-space: nowrap; flex-shrink: 0; }
    `;
    document.head.appendChild(st);
  }

  function openRefundModal(txOrNull, existingRecordOrNull) {
    injectStyles();
    const prev = document.getElementById('qltc-reimb-modal');
    if (prev) prev.remove();

    const tx = txOrNull || (existingRecordOrNull ? findTxById(existingRecordOrNull.txId) : null);
    const rec = existingRecordOrNull || (tx ? findRecordByTxId(tx.id) : null);
    const cats = getExpenseCats();
    const accs = getAccountList();

    const initDate = (rec && rec.date) || (tx && tx.date) || getTodayIso();
    const initTime = (rec && rec.time) || extractTimeFromTx(tx);
    const initSource = (rec && rec.source) || detectRefundSource(tx);
    const initAmt = (rec && rec.amount) || (tx && tx.amount) || '';
    const initAcc = (rec && rec.account) || (tx && tx.account) || accs[0] || 'Tiền mặt';
    const initCat = (rec && rec.refundForCat) || cats[0] || '';
    const initNote = stripRefundPrefix((rec && rec.note) || (tx && tx.note) || '');

    const overlay = document.createElement('div');
    overlay.id = 'qltc-reimb-modal';
    overlay.innerHTML = `
      <div class="rm-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
          <div style="font-size:16px;font-weight:800;">↩️ ${rec ? 'Cập nhật tiền hoàn lại' : (tx ? 'Gắn nhãn Tiền hoàn lại' : 'Ghi tiền hoàn lại')}</div>
          <button id="rm-close" type="button" style="background:transparent;border:none;color:inherit;font-size:20px;cursor:pointer;padding:2px 6px;">×</button>
        </div>
        <div style="font-size:12px;opacity:0.8;margin-bottom:12px;line-height:1.5;">
          Khoản tiền này cộng vào đúng tài khoản ngân hàng / tiền mặt của bạn, đồng thời được trừ giảm khỏi <b>chi tiêu thực</b> của danh mục đã chọn.
        </div>
        <div style="display:grid;gap:10px;">
          <div>
            <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Hoàn cho danh mục chi nào?</label>
            <select id="rm-cat">
              ${cats.map((c) => `<option value="${esc(c)}" ${c === initCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Số tiền hoàn (VNĐ)</label>
            <input id="rm-amt" type="number" inputmode="numeric" min="1000" step="1000" value="${esc(initAmt)}" placeholder="VD: 500000" ${tx ? 'readonly style="opacity:0.8;"' : ''} />
            <div id="rm-amt-preview" style="font-size:11px;opacity:0.75;margin-top:3px;">${initAmt ? '= ' + fmtVnd(initAmt) : ''}</div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Ngày hoàn tiền</label>
              <input id="rm-date" type="date" value="${esc(initDate)}" />
            </div>
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Giờ hoàn tiền</label>
              <input id="rm-time" type="time" value="${esc(initTime)}" />
            </div>
          </div>
          <div>
            <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Hình thức ghi nhận</label>
            <select id="rm-source">
              ${['Chuyển khoản', 'Tiền mặt (nhập tay)', 'Ghi bằng giọng nói'].map((s) => `<option value="${esc(s)}" ${s === initSource ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Nhận vào tài khoản nào?</label>
            <select id="rm-acc">
              ${accs.map((a) => `<option value="${esc(a)}" ${a === initAcc ? 'selected' : ''}>${esc(a)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;">Ghi chú (ai hoàn / hoàn việc gì)</label>
            <input id="rm-note" type="text" value="${esc(initNote)}" placeholder="VD: Nam trả tiền lẩu hôm qua" />
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap;">
          ${rec ? `<button id="rm-remove" type="button" style="padding:8px 12px;border-radius:10px;border:1px solid rgba(244,63,94,0.5);background:rgba(244,63,94,0.16);color:#fda4af;font-size:12px;font-weight:700;cursor:pointer;margin-right:auto;">Bỏ gắn hoàn</button>` : ''}
          <button id="rm-cancel" type="button" style="padding:8px 14px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:12px;font-weight:700;cursor:pointer;">Hủy</button>
          <button id="rm-save" type="button" style="padding:8px 16px;border-radius:10px;border:none;background:#10b981;color:#04131c;font-size:12px;font-weight:800;cursor:pointer;">Lưu tiền hoàn</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const onEsc = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { document.removeEventListener('keydown', onEsc); overlay.remove(); };
    document.addEventListener('keydown', onEsc);
    overlay.querySelector('#rm-close').addEventListener('click', close);
    overlay.querySelector('#rm-cancel').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    const amtEl = overlay.querySelector('#rm-amt');
    const prevEl = overlay.querySelector('#rm-amt-preview');
    if (amtEl && prevEl) {
      amtEl.addEventListener('input', () => {
        const v = Math.round(Number(amtEl.value) || 0);
        prevEl.textContent = v > 0 ? '= ' + fmtVnd(v) : '';
      });
    }

    const rmBtn = overlay.querySelector('#rm-remove');
    if (rmBtn && rec) {
      rmBtn.addEventListener('click', () => {
        const next = readRecords().filter((r) => String(r.id) !== String(rec.id));
        saveRecords(next);
        if (tx) {
          tx.note = stripRefundPrefix(tx.note);
          if (typeof window.saveAppState === 'function') window.saveAppState();
          if (typeof window.postGasAction === 'function') {
            try { window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
          }
        }
        close();
        refreshAll();
        notify('Đã bỏ gắn nhãn tiền hoàn lại.', 'info');
      });
    }

    overlay.querySelector('#rm-save').addEventListener('click', () => {
      const cat = overlay.querySelector('#rm-cat').value;
      const amt = Math.round(Number(overlay.querySelector('#rm-amt').value) || 0);
      const date = overlay.querySelector('#rm-date').value || getTodayIso();
      const time = overlay.querySelector('#rm-time').value || getNowTime();
      const source = overlay.querySelector('#rm-source').value || 'Chuyển khoản';
      const acc = overlay.querySelector('#rm-acc').value || 'Tiền mặt';
      const cleanNote = stripRefundPrefix(overlay.querySelector('#rm-note').value.trim()) || 'Tiền hoàn lại';
      if (!cat) return notify('Hãy chọn danh mục chi được hoàn.', 'warn');
      if (!amt || amt <= 0) return notify('Số tiền hoàn phải lớn hơn 0.', 'warn');

      const taggedNote = `[HOÀN: ${cat}] ${cleanNote}`;
      let txId = tx ? String(tx.id) : (rec ? String(rec.txId) : '');

      if (tx) {
        const dp = date.split('-');
        tx.type = 'income';
        tx.account = acc;
        tx.date = date;
        tx.timestamp = `${dp[2]}/${dp[1]}/${dp[0]} ${time}:00`;
        tx.category = getIncomeRefundCat();
        tx.note = taggedNote;
        if (typeof window.saveAppState === 'function') window.saveAppState();
        if (typeof window.postGasAction === 'function') {
          try { window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
        }
      } else {
        // Create new Income transaction in the chosen bank/cash account
        txId = 'refund_' + Date.now();
        const now = new Date();
        const dParts = date.split('-');
        const ts = `${dParts[2]}/${dParts[1]}/${dParts[0]} ${time}:00`;
        const newTx = {
          id: txId,
          type: 'income',
          timestamp: ts,
          date,
          account: acc,
          category: getIncomeRefundCat(),
          amount: amt,
          note: taggedNote,
          score: ''
        };
        if (window.appState && Array.isArray(window.appState.transactions)) {
          window.appState.transactions.unshift(newTx);
          if (typeof window.saveAppState === 'function') window.saveAppState();
        }
        if (typeof window.postGasAction === 'function') {
          try { window.postGasAction('addTransaction', { transaction: newTx }, false); } catch (_) {}
        }
      }

      const list = readRecords().filter((r) => String(r.txId) !== String(txId) && (!rec || String(r.id) !== String(rec.id)));
      list.unshift({
        id: (rec && rec.id) || ('rmb_' + Date.now()),
        txId,
        date,
        time,
        source,
        amount: amt,
        account: acc,
        refundForCat: cat,
        note: cleanNote,
        createdAt: new Date().toLocaleDateString('vi-VN')
      });
      saveRecords(list);
      close();
      refreshAll();
      notify(`Đã ghi nhận hoàn ${fmtVnd(amt)} cho ${cat}!`, 'success');
    });
  }

  let lastRenderKey = '';
  function renderTrackerCard(force = false) {
    const view = document.getElementById('view-budget');
    if (!view) return;
    let card = document.getElementById('qltc-reimb-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'qltc-reimb-card';
      card.className = 'p-4 rounded-2xl bg-white dark:bg-slate-900 border border-cyan-500/30 space-y-3 mt-4';
      view.appendChild(card);
    }

    const period = getCurrentPeriod();
    const label = period.month ? `T${period.month}/${period.year}` : `Năm ${period.year}`;
    const allRecs = readRecords();
    const periodRecs = allRecs.filter((r) => matchPeriod(r.date, period));
    const totalRefund = periodRecs.reduce((s, r) => s + (Number(r.amount) || 0), 0);

    // Aggregate gross spending & refund by category
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    const byCat = {};
    for (const r of periodRecs) {
      const k = r.refundForCat || 'Khác';
      if (!byCat[k]) byCat[k] = { gross: 0, refund: 0 };
      byCat[k].refund += Number(r.amount) || 0;
    }
    for (const t of txs) {
      if (t.type !== 'expense' || !matchPeriod(t.date, period)) continue;
      const k = t.category;
      if (byCat[k]) byCat[k].gross += Number(t.amount) || 0;
    }

    const ctpEntries = Object.entries(byCat).filter(([cat]) => isCtpCat(cat));
    const hasCtp = ctpEntries.length > 0;
    const ctpGross = ctpEntries.reduce((s, [, v]) => s + v.gross, 0);
    const ctpRefund = ctpEntries.reduce((s, [, v]) => s + v.refund, 0);
    const ctpDiff = ctpGross - ctpRefund;
    const ctpDiffHtml = ctpDiff < 0
      ? `<span class="rmb-cyan" style="font-weight:800;">Chênh lệch CTP (Hoàn dư): +${fmtVnd(Math.abs(ctpDiff))}</span>`
      : ctpDiff === 0
        ? `<span class="rmb-green" style="font-weight:800;">Chênh lệch CTP: 0 đ (Đủ vốn)</span>`
        : `<span class="rmb-amber" style="font-weight:800;">Chênh lệch CTP (Còn tự chi): ${fmtVnd(ctpDiff)}</span>`;

    const renderKey = JSON.stringify({ period, totalRefund, ctpGross, ctpRefund, byCat, ids: periodRecs.map((r) => [r.id, r.amount, r.date, r.time, r.source, r.account, r.refundForCat, r.note]) });
    if (!force && renderKey === lastRenderKey && card.innerHTML.trim()) return;
    lastRenderKey = renderKey;
    const prevDet = card.querySelector('details[data-rmb-hist]');
    const wasOpen = prevDet ? prevDet.open : false;

    const catRows = Object.entries(byCat).map(([cat, v]) => {
      const net = v.gross - v.refund;
      const ctp = isCtpCat(cat);
      const netLabel = ctp
        ? (net < 0 ? `Hoàn dư: +${fmtVnd(Math.abs(net))}` : (net === 0 ? `Đủ vốn: 0 đ` : `Chênh lệch: ${fmtVnd(net)}`))
        : (net < 0 ? `Dư hoàn: +${fmtVnd(Math.abs(net))}` : `Chi thực: ${fmtVnd(net)}`);
      const netClass = net < 0 ? 'rmb-cyan' : (ctp && net > 0 ? 'rmb-amber' : 'rmb-green');
      return `
        <div class="qltc-rmb-row">
          <div style="font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;">${esc(cat)}${ctp ? ' <span class="rmb-ctp-tag">CTP</span>' : ''}</div>
          <div style="display:flex;gap:8px 12px;flex-wrap:wrap;font-variant-numeric:tabular-nums;font-size:11.5px;">
            <span style="opacity:0.78;">Chi gốc: ${fmtVnd(v.gross)}</span>
            <span class="rmb-cyan" style="font-weight:700;">Hoàn: -${fmtVnd(v.refund)}</span>
            <span class="${netClass}" style="font-weight:800;">${netLabel}</span>
          </div>
        </div>
      `;
    }).join('');

    const historyRows = periodRecs.slice(0, 12).map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:12px;">
        <div style="min-width:0;">
          <div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r.note || 'Tiền hoàn lại')}</div>
          <div style="font-size:11px;opacity:0.72;">${esc(r.date)}${r.time ? " " + esc(r.time) : ""}${r.source ? " • " + esc(r.source) : ""} • Vào <b>${esc(r.account)}</b> • Giảm cho <b>${esc(r.refundForCat)}</b></div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <span class="rmb-cyan" style="font-weight:800;font-variant-numeric:tabular-nums;">+${fmtVnd(r.amount)}</span>
          <button data-edit-rmb="${esc(r.id)}" type="button" style="padding:3px 7px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:10.5px;font-weight:700;cursor:pointer;">Sửa</button>
        </div>
      </div>
    `).join('');

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div>
          <div style="font-weight:800;font-size:14px;">↩️ Theo dõi Tiền hoàn lại (${esc(label)})</div>
          <div style="font-size:11.5px;opacity:0.75;">Ghi nhận các khoản ứng trước / trả hộ nhóm được hoàn lại để tính đúng <b>chi tiêu thực</b> từng danh mục.</div>
      <details style="margin-top:6px;padding:7px 10px;border-radius:10px;background:rgba(148,163,184,0.09);font-size:11.5px;line-height:1.55;">
        <summary class="rmb-summary-txt" style="cursor:pointer;font-weight:700;">❓ Cách dùng nhanh (3 bước)</summary>
        <div style="margin-top:5px;opacity:0.92;">
          1. Khi ứng tiền / trả hộ nhóm, bạn cứ ghi khoản <b>Chi</b> bình thường (VD: <i>Ăn uống -1.000.000 đ</i>).<br>
          2. Khi nhận lại tiền hoàn (chuyển khoản, tiền mặt hoặc nói giọng nói), vào sổ <b>Thu/Chi</b> bấm nút <b>↩️ Hoàn</b> ngay trên khoản Thu đó — hoặc bấm nút <b>+ Ghi tiền hoàn</b> ở đây.<br>
          3. Chọn <b>danh mục chi được hoàn</b>, <b>ngày/giờ nhận</b>, <b>hình thức</b> và <b>tài khoản nhận</b> (ngân hàng / tiền mặt). Bảng sẽ tự tính <b>Chi gốc − Đã hoàn = Chi thực</b>.
        </div>
      </details>
        </div>
        <button id="qltc-btn-add-reimb" type="button" style="padding:7px 12px;border-radius:10px;border:none;background:#06b6d4;color:#04131c;font-size:12px;font-weight:800;cursor:pointer;">+ Ghi tiền hoàn</button>
      </div>

      <div style="padding:10px 12px;border-radius:12px;background:rgba(6,182,212,0.12);border:1px solid rgba(34,211,238,0.3);font-size:12.5px;display:grid;gap:4px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span style="font-weight:700;">Tổng tiền đã hoàn (${esc(label)})</span>
          <span class="rmb-cyan" style="font-size:16px;font-weight:800;font-variant-numeric:tabular-nums;">+${fmtVnd(totalRefund)}</span>
        </div>
        ${hasCtp ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;opacity:0.95;font-variant-numeric:tabular-nums;padding-top:4px;border-top:1px dashed rgba(34,211,238,0.28);">
          <span>Công tác phí (Chi gốc): ${fmtVnd(ctpGross)}</span>
          ${ctpDiffHtml}
        </div>` : ''}
      </div>

      ${catRows ? `<div style="display:grid;gap:6px;">${catRows}</div>` : `<div style="font-size:12px;opacity:0.72;padding:6px 0;">Chưa có khoản tiền hoàn nào trong ${esc(label)}. Bạn có thể bấm <b>+ Ghi tiền hoàn</b> hoặc bấm nút <b>↩️ Hoàn</b> ngay trên các khoản Thu trong sổ Thu/Chi.</div>`}

      ${historyRows ? `
        <details data-rmb-hist ${wasOpen ? "open" : ""} style="margin-top:4px;">
          <summary class="rmb-summary-txt" style="cursor:pointer;font-size:12px;font-weight:700;">Xem chi tiết ${periodRecs.length} khoản hoàn (${esc(label)})</summary>
          <div style="margin-top:6px;">${historyRows}</div>
        </details>
      ` : ''}
    `;

    card.querySelector('#qltc-btn-add-reimb').addEventListener('click', () => openRefundModal(null, null));
    card.querySelectorAll('[data-edit-rmb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-rmb');
        const r = readRecords().find((x) => String(x.id) === String(id));
        if (r) openRefundModal(null, r);
      });
    });
  }

  function decorateIncomeRows() {
    injectStyles();
    const selectors = document.querySelectorAll('select[data-inline-cat]');
    if (!selectors.length) return;
    const records = readRecords();
    const byTxId = new Map(records.map((r) => [String(r.txId), r]));

    selectors.forEach((sel) => {
      const txId = sel.getAttribute('data-inline-cat');
      if (!txId) return;
      const tx = findTxById(txId);
      if (!tx || tx.type !== 'income') return;

      const host = sel.parentElement;
      if (!host || host.querySelector(`[data-reimb-tx="${txId}"]`)) return;

      const existing = byTxId.get(String(txId));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-reimb-tx', txId);
      btn.className = 'qltc-reimb-btn' + (existing ? ' done' : '');
      btn.textContent = existing ? '✓ Hoàn' : '↩️ Hoàn';
      btn.title = existing
        ? `Tiền hoàn cho: ${existing.refundForCat}`
        : 'Đánh dấu khoản Thu này là Tiền hoàn lại để giảm chi tiêu tương ứng';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openRefundModal(tx, existing || null);
      });
      host.appendChild(btn);
    });
  }

  function refreshAll() {
    try { if (typeof window.renderAll === 'function') window.renderAll(); } catch (_) {}
    setTimeout(() => {
      renderTrackerCard(true);
      decorateIncomeRows();
    }, 80);
  }

  function init() {
    injectStyles();
    renderTrackerCard(true);
    decorateIncomeRows();

    let decTimer = null;
    const mo = new MutationObserver(() => {
      if (decTimer) return;
      decTimer = setTimeout(() => { decTimer = null; decorateIncomeRows(); }, 150);
    });
    const tbody = document.getElementById('tx-tbody');
    const mob = document.getElementById('tx-mobile-list');
    if (tbody) mo.observe(tbody, { childList: true, subtree: true });
    if (mob) mo.observe(mob, { childList: true, subtree: true });

    const yEl = document.getElementById('filter-year');
    const mEl = document.getElementById('filter-month');
    if (yEl) yEl.addEventListener('change', () => setTimeout(renderTrackerCard, 120));
    if (mEl) mEl.addEventListener('change', () => setTimeout(renderTrackerCard, 120));
    setInterval(() => {
      if (document.hidden) return;
      renderTrackerCard(true);
      decorateIncomeRows();
    }, 4000);
  }

  window.QLTC_REIMB = { open: openRefundModal, readRecords, refreshAll };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 500));
  else setTimeout(init, 500);
})();
