(function () {
  const selectedInc = new Set();
  const selectedExp = new Set();
  let chosenIncCat = '';
  let chosenExpCat = '';

  function normVi(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isUnclass(tx) {
    const c = normVi(tx && tx.category);
    return !c || c === 'cpl' || c.includes('chua phan loai') || c.includes('(cpl)') || c === 'chua ro';
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function getTxById(id) {
    const txs = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    return txs.find((t) => String(t.id) === String(id)) || null;
  }

  function getVisibleUnclassSplit() {
    const visibleIds = new Set();
    const tbody = document.getElementById('tx-tbody');
    if (tbody) {
      tbody.querySelectorAll('select[data-inline-cat]').forEach((sel) => {
        const id = sel.getAttribute('data-inline-cat');
        if (id) visibleIds.add(String(id));
      });
    }
    if (visibleIds.size === 0) {
      const mob = document.getElementById('tx-mobile-list');
      if (mob) {
        mob.querySelectorAll('select[data-inline-cat]').forEach((sel) => {
          const id = sel.getAttribute('data-inline-cat');
          if (id) visibleIds.add(String(id));
        });
      }
    }

    const txs = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    const list = txs.filter((t) => visibleIds.has(String(t.id)) && isUnclass(t));
    return {
      inc: list.filter((t) => t.type === 'income'),
      exp: list.filter((t) => t.type !== 'income'),
    };
  }

  function getCategoryOptions() {
    const st = window.appState || {};
    const expRaw = Array.isArray(st.expenseCategories) && st.expenseCategories.length
      ? st.expenseCategories
      : (Array.isArray(st.settings && st.settings.expenseCategories) && st.settings.expenseCategories.length
          ? st.settings.expenseCategories
          : [
              'Ăn uống (au)', 'Thuê nhà (tn)', 'Biếu bố mẹ (bm)', 'Mua sắm (ms)',
              'Điện thoại (dt)', 'Khám bệnh, thuốc (kb)', 'Xăng xe cá nhân (xx)',
              'Quà tặng (qt)', 'Tiền chi khác (ck)', 'Công tác phí (ctp)',
              'Xăng xe công việc (xxcv)', 'Tiết kiệm (tk)', 'Đầu tư (dtu)',
              'Giải trí (gt)', 'Sửa chữa (sc)', 'Trà đá (td)'
            ]);
    const incRaw = Array.isArray(st.incomeCategories) && st.incomeCategories.length
      ? st.incomeCategories
      : (Array.isArray(st.settings && st.settings.incomeCategories) && st.settings.incomeCategories.length
          ? st.settings.incomeCategories
          : ['Lương (l)', 'Thưởng (th)', 'Bán hàng (bh)', 'Khác (k)']);
    return {
      exp: expRaw.filter((c) => !normVi(c).includes('chua phan loai') && normVi(c) !== 'cpl'),
      inc: incRaw.filter((c) => !normVi(c).includes('chua phan loai') && normVi(c) !== 'cpl'),
    };
  }


  // --- v80: Ghi nhớ quy tắc tự phân loại giao dịch ---
  const RULES_KEY = 'qltc_cat_rules_v1';
  let rememberChecked = true;
  let applyingAuto = false;

  function readRules() {
    let local = [];
    try { local = JSON.parse(localStorage.getItem(RULES_KEY) || '[]'); } catch (_) { local = []; }
    if (!Array.isArray(local)) local = [];
    const remote = (window.appState && window.appState.settings && Array.isArray(window.appState.settings.categoryRules))
      ? window.appState.settings.categoryRules
      : [];
    const map = new Map();
    for (const r of [...remote, ...local]) {
      if (!r || !r.keyword || !r.category) continue;
      const kw = normVi(r.keyword);
      if (kw.length < 3) continue;
      map.set(kw, { keyword: kw, type: r.type === 'income' ? 'income' : 'expense', category: r.category, createdAt: r.createdAt || '' });
    }
    return Array.from(map.values());
  }

  function saveRules(rules) {
    try { localStorage.setItem(RULES_KEY, JSON.stringify(rules.slice(-200))); } catch (_) {}
    if (window.appState && window.appState.settings) {
      window.appState.settings.categoryRules = rules;
    }
    if (window.SUPABASE_ADAPTER && window.SUPABASE_ADAPTER.enabled && window.SUPABASE_ADAPTER.getUser && window.SUPABASE_ADAPTER.getUser()) {
      try {
        window.SUPABASE_ADAPTER.handleAction('updateSettings', { settings: { categoryRules: rules } }).catch(() => {});
      } catch (_) {}
    }
    renderRulesSettingsBtn();
  }

  function extractKeyword(note) {
    let s = normVi(note);
    // Remove long transaction reference numbers (6+ digits) so rules match repeated payments
    s = s.replace(/\b\d{6,}\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (s.length > 60) s = s.slice(0, 60).trim();
    return s;
  }

  function learnRulesFromTxs(txList, typeKey, catVal) {
    const rules = readRules();
    const map = new Map(rules.map((r) => [normVi(r.keyword), r]));
    let added = 0;
    for (const tx of txList) {
      const kw = extractKeyword(tx.note || '');
      if (kw.length < 3) continue;
      if (!map.has(kw) || map.get(kw).category !== catVal || map.get(kw).type !== typeKey) {
        map.set(kw, { keyword: kw, type: typeKey, category: catVal, createdAt: new Date().toLocaleDateString('vi-VN') });
        added++;
      }
    }
    if (added > 0) saveRules(Array.from(map.values()));
    return added;
  }

  async function autoApplyRules() {
    if (applyingAuto || !window.appState || !Array.isArray(window.appState.transactions)) return 0;
    const rules = readRules();
    if (!rules.length) return 0;
    applyingAuto = true;
    const matched = [];
    for (const tx of window.appState.transactions) {
      if (!isUnclass(tx)) continue;
      const n = normVi(tx.note || '');
      if (!n) continue;
      const hit = rules.find((r) => n.includes(r.keyword));
      if (hit) {
        tx.type = hit.type;
        tx.category = hit.category;
        matched.push(tx);
      }
    }
    if (matched.length > 0) {
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        for (const tx of matched) {
          try { window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
        }
      }
      notify(`Đã tự phân loại ${matched.length} giao dịch theo quy tắc đã nhớ!`, 'success');
      if (typeof window.renderAll === 'function') {
        setTimeout(() => { try { window.renderAll(); } catch (_) {} }, 30);
      }
    }
    applyingAuto = false;
    return matched.length;
  }

  function openRulesModal() {
    const old = document.getElementById('qltc-rules-modal');
    if (old) old.remove();
    const overlay = document.createElement('div');
    overlay.id = 'qltc-rules-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10055;background:rgba(2,6,23,0.65);display:flex;align-items:center;justify-content:center;padding:14px;';
    const isDark = document.documentElement.classList.contains('dark');
    const bg = isDark ? '#0f172a' : '#ffffff';
    const fg = isDark ? '#f1f5f9' : '#0f172a';
    const bd = isDark ? '#334155' : '#cbd5e1';
    const rules = readRules();
    const cats = getCategoryOptions();

    const card = document.createElement('div');
    card.style.cssText = `width:100%;max-width:440px;max-height:82vh;overflow:auto;border-radius:18px;padding:16px;background:${bg};color:${fg};border:1px solid ${bd};box-shadow:0 20px 50px rgba(0,0,0,0.4);font-size:13px;`;
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <div style="font-weight:800;font-size:15px;">🧠 Quy tắc tự phân loại (${rules.length})</div>
        <button type="button" id="qr-close" style="border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer;">✕</button>
      </div>
      <div style="font-size:11.5px;opacity:0.8;margin-bottom:10px;">Giao dịch mới có nội dung chứa <b>từ khóa</b> dưới đây sẽ tự được gán đúng danh mục, không báo lại là Chưa phân loại nữa.</div>
      <div style="display:grid;gap:6px;margin-bottom:12px;padding:10px;border-radius:12px;border:1px solid ${bd};">
        <input id="qr-kw" type="text" placeholder="Từ khóa nội dung (VD: money pot, netflix...)" style="padding:8px 10px;border-radius:10px;border:1px solid ${bd};background:${isDark ? '#1e293b' : '#f8fafc'};color:${fg};font-size:12.5px;" />
        <div style="display:flex;gap:6px;">
          <select id="qr-type" style="padding:7px;border-radius:10px;border:1px solid ${bd};background:${isDark ? '#1e293b' : '#f8fafc'};color:${fg};font-size:12px;">
            <option value="expense">Chi</option>
            <option value="income">Thu</option>
          </select>
          <select id="qr-cat" style="flex:1;padding:7px;border-radius:10px;border:1px solid ${bd};background:${isDark ? '#1e293b' : '#f8fafc'};color:${fg};font-size:12px;"></select>
          <button type="button" id="qr-add" style="border:0;border-radius:10px;padding:7px 12px;background:#0f766e;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">+ Thêm</button>
        </div>
      </div>
      <div id="qr-list" style="display:grid;gap:6px;"></div>
    `;

    const typeSel = card.querySelector('#qr-type');
    const catSel = card.querySelector('#qr-cat');
    const fillCats = () => {
      const arr = typeSel.value === 'income' ? cats.inc : cats.exp;
      catSel.innerHTML = arr.map((c) => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
    };
    fillCats();
    typeSel.addEventListener('change', fillCats);

    const drawList = () => {
      const cur = readRules();
      card.querySelector('#qr-list').innerHTML = cur.length ? cur.map((r, i) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid ${bd};">
          <div style="min-width:0;">
            <div style="font-weight:700;word-break:break-word;">“${escHtml(r.keyword)}”</div>
            <div style="font-size:11px;opacity:0.8;">${r.type === 'income' ? 'Thu' : 'Chi'} → <b>${escHtml(r.category)}</b></div>
          </div>
          <button type="button" data-qr-del="${i}" style="border:0;border-radius:8px;padding:5px 9px;background:#e11d48;color:#fff;font-size:11px;font-weight:700;cursor:pointer;shrink:0;">Xóa</button>
        </div>
      `).join('') : '<div style="text-align:center;opacity:0.7;font-size:12px;padding:12px;">Chưa có quy tắc nào được ghi nhớ.</div>';
      card.querySelectorAll('[data-qr-del]').forEach((btn) => btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.qrDel);
        const list = readRules();
        list.splice(idx, 1);
        saveRules(list);
        drawList();
        renderBars();
      }));
    };
    drawList();

    card.querySelector('#qr-add').addEventListener('click', () => {
      const kw = extractKeyword(card.querySelector('#qr-kw').value);
      if (kw.length < 3) return notify('Từ khóa cần ít nhất 3 ký tự.', 'warn');
      const list = readRules().filter((r) => normVi(r.keyword) !== kw);
      list.unshift({ keyword: kw, type: typeSel.value, category: catSel.value, createdAt: new Date().toLocaleDateString('vi-VN') });
      saveRules(list);
      card.querySelector('#qr-kw').value = '';
      drawList();
      autoApplyRules();
      renderBars();
    });

    card.querySelector('#qr-close').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function renderRulesSettingsBtn() {
    const view = document.getElementById('view-assets');
    if (!view) return;
    let bar = document.getElementById('qltc-rules-settings-card');
    const isDark = document.documentElement.classList.contains('dark');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qltc-rules-settings-card';
      bar.style.cssText = 'border-radius:16px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;';
      view.appendChild(bar);
    }
    bar.style.background = isDark ? 'rgba(15,23,42,0.9)' : '#ffffff';
    bar.style.color = isDark ? '#f1f5f9' : '#0f172a';
    bar.style.border = `1px solid ${isDark ? 'rgba(148,163,184,0.28)' : '#cbd5e1'}`;
    const cnt = readRules().length;
    bar.innerHTML = `
      <div><b>🧠 Quy tắc tự phân loại</b><div style="font-size:11px;opacity:0.75;">Tự gán danh mục cho giao dịch lặp lại (${cnt} quy tắc)</div></div>
      <button type="button" id="qltc-open-rules-btn" style="border:0;border-radius:10px;padding:8px 12px;background:#0f766e;color:#fff;font-weight:700;font-size:12px;cursor:pointer;white-space:nowrap;">Quản lý</button>
    `;
    bar.querySelector('#qltc-open-rules-btn').addEventListener('click', openRulesModal);
  }

  async function applyBulk(typeKey, catVal) {
    const set = typeKey === 'income' ? selectedInc : selectedExp;
    if (!set.size) {
      return notify(
        typeKey === 'income'
          ? 'Hãy tích chọn ít nhất 1 khoản THU.'
          : 'Hãy tích chọn ít nhất 1 khoản CHI.',
        'warn'
      );
    }
    if (!catVal) return notify('Hãy chọn danh mục.', 'warn');
    const txs = (window.appState && window.appState.transactions) || [];
    const updated = [];
    txs.forEach((t) => {
      if (set.has(String(t.id))) {
        t.category = catVal;
        t.type = typeKey;
        updated.push(t);
      }
    });
    set.clear();
    if (typeof window.saveAppState === 'function') window.saveAppState();
    if (typeof window.renderAll === 'function') window.renderAll();
    if (typeof window.postGasAction === 'function') {
      for (const tx of updated) {
        try { await window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
      }
    }
    let learned = 0;
    if (rememberChecked && updated.length) {
      learned = learnRulesFromTxs(updated, typeKey, catVal);
    }
    notify(`Đã phân loại ${updated.length} khoản ${typeKey === 'income' ? 'Thu' : 'Chi'} → ${catVal}${learned > 0 ? ` (đã nhớ ${learned} quy tắc mới)` : ''}!`, 'success');
    renderBars();
  }

  function renderBars() {
    const anchor = document.getElementById('tx-mobile-list') || document.getElementById('tx-tbody')?.closest('.overflow-x-auto');
    if (!anchor || !anchor.parentNode) return;
    const filterEl = document.getElementById('tx-filter-type');
    const isUnclassView = filterEl && filterEl.value === 'UNCLASS';
    const { inc, exp } = getVisibleUnclassSplit();

    let wrap = document.getElementById('qltc-bulk-wrap');
    if (!isUnclassView || (inc.length === 0 && exp.length === 0)) {
      if (wrap) wrap.style.display = 'none';
      injectCheckboxes();
      return;
    }

    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'qltc-bulk-wrap';
      wrap.style.cssText = 'margin:10px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;';
      anchor.parentNode.insertBefore(wrap, anchor);
    }
    wrap.style.display = 'grid';

    // Prune stale IDs that are no longer visible or unclassified
    const validInc = new Set(inc.map((t) => String(t.id)));
    const validExp = new Set(exp.map((t) => String(t.id)));
    Array.from(selectedInc).forEach((id) => { if (!validInc.has(id)) selectedInc.delete(id); });
    Array.from(selectedExp).forEach((id) => { if (!validExp.has(id)) selectedExp.delete(id); });

    const cats = getCategoryOptions();
    if (!chosenIncCat || !cats.inc.includes(chosenIncCat)) chosenIncCat = cats.inc[0] || '';
    if (!chosenExpCat || !cats.exp.includes(chosenExpCat)) chosenExpCat = cats.exp[0] || '';

    const parts = [];

    if (inc.length > 0) {
      const allInc = selectedInc.size === inc.length;
      const opts = cats.inc
        .map((c) => `<option value="${escHtml(c)}" ${c === chosenIncCat ? 'selected' : ''}>${escHtml(c)}</option>`)
        .join('');
      parts.push(`
        <div style="padding:10px 12px;border-radius:14px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.38);display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;">
          <div style="font-weight:800;color:#10b981;width:100%;">➕ THU chưa phân loại (${inc.length})</div>
          <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;cursor:pointer;">
            <input id="qltc-bulk-all-inc" type="checkbox" ${allInc ? 'checked' : ''} />
            <span>Chọn tất cả Thu (${selectedInc.size}/${inc.length})</span>
          </label>
          <select id="qltc-bulk-cat-inc" style="flex:1;min-width:130px;padding:6px 8px;border-radius:9px;border:1px solid rgba(16,185,129,0.4);background:rgba(15,23,42,0.88);color:#f8fafc;font-size:12px;font-weight:600;">
            ${opts}
          </select>
          <button id="qltc-bulk-apply-inc" type="button" style="padding:6px 12px;border-radius:9px;border:none;background:#10b981;color:#fff;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">
            Áp dụng Thu (${selectedInc.size})
          </button>
        </div>
      `);
    }

    if (exp.length > 0) {
      const allExp = selectedExp.size === exp.length;
      const opts = cats.exp
        .map((c) => `<option value="${escHtml(c)}" ${c === chosenExpCat ? 'selected' : ''}>${escHtml(c)}</option>`)
        .join('');
      parts.push(`
        <div style="padding:10px 12px;border-radius:14px;background:rgba(244,63,94,0.12);border:1px solid rgba(244,63,94,0.38);display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;">
          <div style="font-weight:800;color:#fb7185;width:100%;">➖ CHI chưa phân loại (${exp.length})</div>
          <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;cursor:pointer;">
            <input id="qltc-bulk-all-exp" type="checkbox" ${allExp ? 'checked' : ''} />
            <span>Chọn tất cả Chi (${selectedExp.size}/${exp.length})</span>
          </label>
          <select id="qltc-bulk-cat-exp" style="flex:1;min-width:130px;padding:6px 8px;border-radius:9px;border:1px solid rgba(244,63,94,0.4);background:rgba(15,23,42,0.88);color:#f8fafc;font-size:12px;font-weight:600;">
            ${opts}
          </select>
          <button id="qltc-bulk-apply-exp" type="button" style="padding:6px 12px;border-radius:9px;border:none;background:#f43f5e;color:#fff;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">
            Áp dụng Chi (${selectedExp.size})
          </button>
        </div>
      `);
    }

    wrap.innerHTML = parts.join('');

    const allIncCb = wrap.querySelector('#qltc-bulk-all-inc');
    if (allIncCb) {
      allIncCb.addEventListener('change', (e) => {
        selectedInc.clear();
        if (e.target.checked) inc.forEach((t) => selectedInc.add(String(t.id)));
        renderBars();
      });
    }
    const catIncSel = wrap.querySelector('#qltc-bulk-cat-inc');
    if (catIncSel) {
      catIncSel.addEventListener('change', (e) => { chosenIncCat = e.target.value; });
    }
    const applyIncBtn = wrap.querySelector('#qltc-bulk-apply-inc');
    if (applyIncBtn) {
      applyIncBtn.addEventListener('click', () => {
        const val = wrap.querySelector('#qltc-bulk-cat-inc')?.value || chosenIncCat;
        applyBulk('income', val);
      });
    }

    const allExpCb = wrap.querySelector('#qltc-bulk-all-exp');
    if (allExpCb) {
      allExpCb.addEventListener('change', (e) => {
        selectedExp.clear();
        if (e.target.checked) exp.forEach((t) => selectedExp.add(String(t.id)));
        renderBars();
      });
    }
    const catExpSel = wrap.querySelector('#qltc-bulk-cat-exp');
    if (catExpSel) {
      catExpSel.addEventListener('change', (e) => { chosenExpCat = e.target.value; });
    }
    const applyExpBtn = wrap.querySelector('#qltc-bulk-apply-exp');
    if (applyExpBtn) {
      applyExpBtn.addEventListener('click', () => {
        const val = wrap.querySelector('#qltc-bulk-cat-exp')?.value || chosenExpCat;
        applyBulk('expense', val);
      });
    }

    // Thanh ghi nhớ quy tắc cho lần sau
    let rBar = document.getElementById('qltc-bulk-remember-bar');
    if (wrap && !rBar) {
      rBar = document.createElement('div');
      rBar.id = 'qltc-bulk-remember-bar';
      rBar.style.cssText = 'grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px;border-radius:10px;background:rgba(15,118,110,0.14);border:1px solid rgba(16,185,129,0.35);font-size:12px;';
      wrap.appendChild(rBar);
    }
    if (rBar) {
      const cnt = readRules().length;
      rBar.innerHTML = `
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:600;">
          <input type="checkbox" id="qltc-remember-chk" ${rememberChecked ? 'checked' : ''} style="width:16px;height:16px;accent-color:#10b981;" />
          <span>Ghi nhớ cho lần sau (tự phân loại nếu gặp lại)</span>
        </label>
        <button type="button" id="qltc-bulk-rules-btn" style="border:0;border-radius:8px;padding:5px 10px;background:#0f766e;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">Quy tắc (${cnt})</button>
      `;
      rBar.querySelector('#qltc-remember-chk').addEventListener('change', (e) => { rememberChecked = Boolean(e.target.checked); });
      rBar.querySelector('#qltc-bulk-rules-btn').addEventListener('click', openRulesModal);
    }
    injectCheckboxes();
  }

  function injectCheckboxes() {
    const filterEl = document.getElementById('tx-filter-type');
    const isUnclassView = filterEl && filterEl.value === 'UNCLASS';

    const attach = (node, id, isMobile) => {
      const old = node.querySelector('.qltc-bulk-cb-wrap');
      if (!isUnclassView || !id) {
        if (old) old.remove();
        return;
      }
      const tx = getTxById(id);
      const isInc = tx && tx.type === 'income';
      const set = isInc ? selectedInc : selectedExp;
      const color = isInc ? '#10b981' : '#fb7185';
      const tag = isInc ? 'Thu' : 'Chi';
      if (old) {
        const cb = old.querySelector('input');
        if (cb) cb.checked = set.has(String(id));
        return;
      }
      const wrap = document.createElement('label');
      wrap.className = 'qltc-bulk-cb-wrap';
      wrap.style.cssText = isMobile
        ? `display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:${color};margin-bottom:6px;cursor:pointer;`
        : `display:inline-flex;align-items:center;margin-right:6px;cursor:pointer;accent-color:${color};`;
      wrap.innerHTML = isMobile
        ? `<input type="checkbox" style="accent-color:${color};" ${set.has(String(id)) ? 'checked' : ''} /><span>Chọn khoản ${tag} này</span>`
        : `<input type="checkbox" style="accent-color:${color};" ${set.has(String(id)) ? 'checked' : ''} />`;
      wrap.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) set.add(String(id));
        else set.delete(String(id));
        renderBars();
      });
      const host = isMobile ? node : node.querySelector('td');
      if (host) host.insertBefore(wrap, host.firstChild);
    };

    const tbody = document.getElementById('tx-tbody');
    if (tbody) {
      tbody.querySelectorAll('tr').forEach((tr) => {
        const sel = tr.querySelector('select[data-inline-cat]');
        attach(tr, sel ? sel.getAttribute('data-inline-cat') : '', false);
      });
    }

    const mob = document.getElementById('tx-mobile-list');
    if (mob) {
      Array.from(mob.children).forEach((card) => {
        const sel = card.querySelector('select[data-inline-cat]');
        attach(card, sel ? sel.getAttribute('data-inline-cat') : '', true);
      });
    }
  }

  function hook() {
    const filterEl = document.getElementById('tx-filter-type');
    if (filterEl && !filterEl.dataset.bulkBound) {
      filterEl.dataset.bulkBound = '1';
      filterEl.addEventListener('change', () => setTimeout(renderBars, 80));
    }
    const orig = window.renderTransactionsView;
    if (typeof orig === 'function' && !orig.__bulkWrapped) {
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        setTimeout(renderBars, 40);
        return r;
      };
      wrapped.__bulkWrapped = true;
      window.renderTransactionsView = wrapped;
    }
  }

  function init() {
    hook();
    setTimeout(() => { hook(); autoApplyRules(); renderBars(); renderRulesSettingsBtn(); }, 900);
    setTimeout(() => { autoApplyRules(); renderBars(); renderRulesSettingsBtn(); }, 2000);
    if (typeof window.renderAll === 'function' && !window.renderAll.__rulesWrapped) {
      const origRA = window.renderAll;
      const wrappedRA = function (...args) {
        const r = origRA.apply(this, args);
        setTimeout(() => { autoApplyRules(); renderRulesSettingsBtn(); }, 80);
        return r;
      };
      wrappedRA.__rulesWrapped = true;
      window.renderAll = wrappedRA;
    }
  }

  window.TC_CAT_RULES = { readRules, autoApplyRules, openRulesModal };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
