(function () {
  const selectedIds = new Set();

  function normVi(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function isUnclass(tx) {
    const c = normVi(tx && tx.category);
    return !c || c === 'cpl' || c.includes('chua phan loai') || c.includes('(cpl)') || c === 'chua ro';
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function getFilteredUnclass() {
    const txs = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    return txs.filter(isUnclass);
  }

  function getCategoryOptions() {
    const s = (window.appState && window.appState.settings) || {};
    const exp = Array.isArray(s.expenseCategories) && s.expenseCategories.length
      ? s.expenseCategories
      : [
          'Ăn uống (au)', 'Thuê nhà (tn)', 'Biếu bố mẹ (bm)', 'Mua sắm (ms)',
          'Điện thoại (dt)', 'Khám bệnh, thuốc (kb)', 'Xăng xe cá nhân (xx)',
          'Quà tặng (qt)', 'Tiền chi khác (ck)', 'Công tác phí (ctp)',
          'Xăng xe công việc (xxcv)', 'Tiết kiệm (tk)', 'Đầu tư (dtu)',
          'Giải trí (gt)', 'Sửa chữa (sc)', 'Trà đá (td)'
        ];
    const inc = Array.isArray(s.incomeCategories) && s.incomeCategories.length
      ? s.incomeCategories
      : ['Lương (l)', 'Thưởng (th)', 'Bán hàng (bh)', 'Khác (k)'];
    return { exp, inc };
  }

  function ensureBar() {
    const anchor = document.getElementById('tx-tbody')?.closest('.overflow-x-auto') || document.getElementById('tx-mobile-list');
    if (!anchor || !anchor.parentNode) return;
    const filterEl = document.getElementById('tx-filter-type');
    const isUnclassView = filterEl && filterEl.value === 'UNCLASS';
    const unclassList = getFilteredUnclass();

    let bar = document.getElementById('qltc-bulk-bar');
    if (!isUnclassView || unclassList.length === 0) {
      if (bar) bar.style.display = 'none';
      return;
    }

    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qltc-bulk-bar';
      bar.style.cssText = 'margin:10px 0;padding:10px 12px;border-radius:14px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;';
      anchor.parentNode.insertBefore(bar, document.getElementById('tx-mobile-list') || anchor);
    }
    bar.style.display = 'flex';

    // Clean stale IDs
    const validSet = new Set(unclassList.map((t) => String(t.id)));
    Array.from(selectedIds).forEach((id) => {
      if (!validSet.has(id)) selectedIds.delete(id);
    });

    const { exp, inc } = getCategoryOptions();
    const opts = [
      '<optgroup label="Chi tiêu">' + exp.map((c) => `<option value="expense::${c}">${c}</option>`).join('') + '</optgroup>',
      '<optgroup label="Thu nhập">' + inc.map((c) => `<option value="income::${c}">${c}</option>`).join('') + '</optgroup>'
    ].join('');

    const allChecked = selectedIds.size === unclassList.length && unclassList.length > 0;
    bar.innerHTML = `
      <label style="display:inline-flex;align-items:center;gap:5px;font-weight:700;cursor:pointer;">
        <input id="qltc-bulk-all" type="checkbox" ${allChecked ? 'checked' : ''} />
        <span>Chọn tất cả (${selectedIds.size}/${unclassList.length})</span>
      </label>
      <select id="qltc-bulk-cat" style="padding:6px 9px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:12px;font-weight:600;max-width:210px;">
        ${opts}
      </select>
      <button id="qltc-bulk-apply" type="button" style="padding:6px 12px;border-radius:10px;border:none;background:#10b981;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">
        Áp dụng (${selectedIds.size})
      </button>
    `;

    bar.querySelector('#qltc-bulk-all').addEventListener('change', (e) => {
      selectedIds.clear();
      if (e.target.checked) unclassList.forEach((t) => selectedIds.add(String(t.id)));
      injectCheckboxes();
      ensureBar();
    });

    bar.querySelector('#qltc-bulk-apply').addEventListener('click', async () => {
      if (!selectedIds.size) return notify('Hãy tích chọn ít nhất 1 giao dịch.', 'warn');
      const val = bar.querySelector('#qltc-bulk-cat').value || '';
      const [newType, newCat] = val.split('::');
      if (!newCat) return;
      const txs = (window.appState && window.appState.transactions) || [];
      let count = 0;
      const updated = [];
      txs.forEach((t) => {
        if (selectedIds.has(String(t.id))) {
          t.category = newCat;
          if (newType === 'income' || newType === 'expense') t.type = newType;
          count++;
          updated.push(t);
        }
      });
      selectedIds.clear();
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.renderAll === 'function') window.renderAll();
      if (typeof window.postGasAction === 'function') {
        for (const tx of updated) {
          try { await window.postGasAction('updateTransaction', { transaction: tx }, false); } catch (_) {}
        }
      }
      notify(`Đã phân loại ${count} giao dịch → ${newCat}!`, 'success');
      ensureBar();
    });

    injectCheckboxes();
  }

  function injectCheckboxes() {
    const filterEl = document.getElementById('tx-filter-type');
    const isUnclassView = filterEl && filterEl.value === 'UNCLASS';

    // Desktop table rows
    const tbody = document.getElementById('tx-tbody');
    if (tbody) {
      tbody.querySelectorAll('tr').forEach((tr) => {
        const sel = tr.querySelector('select[data-inline-cat]');
        const id = sel ? sel.getAttribute('data-inline-cat') : '';
        const old = tr.querySelector('.qltc-bulk-cb-wrap');
        if (!isUnclassView || !id) {
          if (old) old.remove();
          return;
        }
        const td0 = tr.querySelector('td');
        if (!td0 || old) return;
        const wrap = document.createElement('label');
        wrap.className = 'qltc-bulk-cb-wrap';
        wrap.style.cssText = 'display:inline-flex;align-items:center;margin-right:6px;cursor:pointer;';
        wrap.innerHTML = `<input type="checkbox" ${selectedIds.has(String(id)) ? 'checked' : ''} />`;
        wrap.querySelector('input').addEventListener('change', (e) => {
          if (e.target.checked) selectedIds.add(String(id));
          else selectedIds.delete(String(id));
          ensureBar();
        });
        td0.insertBefore(wrap, td0.firstChild);
      });
    }

    // Mobile cards
    const mob = document.getElementById('tx-mobile-list');
    if (mob) {
      Array.from(mob.children).forEach((card) => {
        const sel = card.querySelector('select[data-inline-cat]');
        const id = sel ? sel.getAttribute('data-inline-cat') : '';
        const old = card.querySelector('.qltc-bulk-cb-wrap');
        if (!isUnclassView || !id) {
          if (old) old.remove();
          return;
        }
        if (old) return;
        const wrap = document.createElement('label');
        wrap.className = 'qltc-bulk-cb-wrap';
        wrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#fbbf24;margin-bottom:6px;cursor:pointer;';
        wrap.innerHTML = `<input type="checkbox" ${selectedIds.has(String(id)) ? 'checked' : ''} /><span>Chọn mục này</span>`;
        wrap.querySelector('input').addEventListener('change', (e) => {
          if (e.target.checked) selectedIds.add(String(id));
          else selectedIds.delete(String(id));
          ensureBar();
        });
        card.insertBefore(wrap, card.firstChild);
      });
    }
  }

  function hook() {
    const filterEl = document.getElementById('tx-filter-type');
    if (filterEl && !filterEl.dataset.bulkBound) {
      filterEl.dataset.bulkBound = '1';
      filterEl.addEventListener('change', () => setTimeout(ensureBar, 80));
    }
    const orig = window.renderTransactionsView;
    if (typeof orig === 'function' && !orig.__bulkWrapped) {
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        setTimeout(ensureBar, 40);
        return r;
      };
      wrapped.__bulkWrapped = true;
      window.renderTransactionsView = wrapped;
    }
  }

  function init() {
    hook();
    setTimeout(() => { hook(); ensureBar(); }, 900);
    setTimeout(ensureBar, 1800);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
