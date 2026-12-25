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
    notify(`Đã phân loại ${updated.length} khoản ${typeKey === 'income' ? 'Thu' : 'Chi'} → ${catVal}!`, 'success');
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
    setTimeout(() => { hook(); renderBars(); }, 900);
    setTimeout(renderBars, 1800);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
