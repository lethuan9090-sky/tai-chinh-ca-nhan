(function () {
  const LS_CP = 'qltc_asset_checkpoints_v1';
  const LS_AUTO = 'qltc_asset_autosync_v1';
  const LS_SYNCED_TX = 'qltc_asset_synced_tx_ids_v1';
  let panelAssetsExpand = false;

  function normVi(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .trim();
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    return Math.round(Number(n) || 0).toLocaleString('vi-VN') + ' ₫';
  }

  function parseVnd(v) {
    const cleaned = String(v || '').replace(/[^\d-]/g, '');
    const n = parseInt(cleaned, 10);
    return isNaN(n) ? 0 : n;
  }

  function getVnNow() {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false,
    });
    const p = {};
    fmt.formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
    const h = p.hour === '24' ? '00' : p.hour;
    return {
      date: `${p.year}-${p.month}-${p.day}`,
      time: `${h}:${p.minute}:${p.second}`,
      iso: `${p.year}-${p.month}-${p.day}T${h}:${p.minute}:${p.second}+07:00`,
      ms: Date.now(),
    };
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function isSimpleMode() {
    return document.documentElement.classList.contains('qltc-simple-mode');
  }

  function loadJson(key, fallback) {
    try {
      const r = JSON.parse(localStorage.getItem(key) || 'null');
      return r !== null ? r : fallback;
    } catch (_) { return fallback; }
  }

  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function getCheckpoints() { return loadJson(LS_CP, {}); }
  function setCheckpoints(cp) { saveJson(LS_CP, cp); }
  function isAutoSyncOn() { return localStorage.getItem(LS_AUTO) !== '0'; }

  function getTxTimestampMs(tx) {
    if (!tx) return 0;
    const rawTs = String(tx.timestamp || tx.createdAt || tx.created_at || '').trim();
    if (rawTs) {
      const p = Date.parse(rawTs);
      if (!isNaN(p)) return p;
      const m = rawTs.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
      if (m) return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}+07:00`) || 0;
      const m2 = rawTs.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (m2) return Date.parse(`${m2[3]}-${m2[2].padStart(2,'0')}-${m2[1].padStart(2,'0')}T${m2[4].padStart(2,'0')}:${m2[5]}:${m2[6] || '00'}+07:00`) || 0;
    }
    const d = String(tx.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (d) return Date.parse(`${d[1]}-${d[2]}-${d[3]}T23:59:59+07:00`) || 0;
    return 0;
  }

  function getAssetKeywords(asset) {
    const kws = new Set();
    const nm = normVi(asset.name);
    if (nm) kws.add(nm);
    if (asset.keywords) {
      String(asset.keywords).split(/[,;|]/).forEach((k) => {
        const nk = normVi(k);
        if (nk) kws.add(nk);
      });
    }
    const aliases = [
      ['bidv', ['bidv']],
      ['vietcombank', ['vietcombank', 'vcb']],
      ['timo', ['timo', 'bvbank']],
      ['techcombank', ['techcombank', 'tcb']],
      ['mbbank', ['mb bank', 'mbbank', 'mb']],
      ['mb bank', ['mb bank', 'mbbank', 'mb']],
      ['vietinbank', ['vietinbank', 'icb', 'ctg']],
      ['acb', ['acb']],
      ['vpbank', ['vpbank', 'vpb']],
      ['tpbank', ['tpbank', 'tpb']],
      ['sacombank', ['sacombank', 'stb']],
      ['agribank', ['agribank']],
      ['momo', ['momo']],
      ['zalopay', ['zalopay', 'zalo pay']],
      ['tien mat', ['tien mat', 'tm', 'cash', 'vi']],
      ['tiet kiem', ['tiet kiem', 'tk', 'hu 365']],
    ];
    aliases.forEach(([key, arr]) => {
      if (nm.includes(key)) arr.forEach((a) => kws.add(a));
    });
    return Array.from(kws);
  }

  function matchAssetForAccount(accountStr, assets) {
    const acc = normVi(accountStr);
    if (!acc) return null;
    for (const a of assets) {
      const kws = getAssetKeywords(a);
      if (kws.some((k) => acc === k)) return a;
    }
    for (const a of assets) {
      const t = normVi(a.type);
      if (t.includes('dau tu') || t.includes('tiet kiem')) continue;
      const kws = getAssetKeywords(a);
      if (kws.some((k) => k.length >= 2 && (acc.includes(k) || k.includes(acc)))) return a;
    }
    return null;
  }

  function findSavingAsset(assets) {
    return assets.find((a) => normVi(a.type).includes('tiet kiem') || normVi(a.name).includes('tiet kiem')) || null;
  }

  function isSavingCategory(cat) {
    const c = normVi(cat);
    return c.includes('tiet kiem') || c === 'tk' || c.includes('(tk)') || c.includes('hu 365');
  }

  function isLiquidOrSaving(asset) {
    const t = normVi(asset && asset.type);
    return t.includes('thanh khoan') || t.includes('tiet kiem');
  }

  // Compute live delta since checkpoint for each asset
  function computeAssetStats() {
    const assets = (window.appState && Array.isArray(window.appState.assets)) ? window.appState.assets : [];
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    const cps = getCheckpoints();
    const savingAst = findSavingAsset(assets);

    const stats = assets.map((a) => {
      const cp = cps[a.id];
      const baseVal = cp ? Number(cp.openingBalance) || 0 : Number(a.marketValue) || 0;
      const anchorMs = cp ? Number(cp.anchorTs) || 0 : 0;
      let delta = 0;
      let txCount = 0;

      if (cp) {
        txs.forEach((tx) => {
          const ts = getTxTimestampMs(tx);
          if (ts <= anchorMs) return;
          const amt = Number(tx.amount) || 0;
          if (amt <= 0) return;
          const matched = matchAssetForAccount(tx.account, assets);
          if (matched && matched.id === a.id) {
            delta += tx.type === 'income' ? amt : -amt;
            txCount++;
          }
          // Auto-add to Sổ tiết kiệm NH when expense is Tiết kiệm (tk)
          if (savingAst && savingAst.id === a.id && tx.type === 'expense' && isSavingCategory(tx.category)) {
            if (!matched || matched.id !== savingAst.id) {
              delta += amt;
              txCount++;
            }
          }
        });
      }

      return {
        asset: a,
        hasCheckpoint: !!cp,
        anchorDate: cp ? cp.anchorDate : '',
        openingBalance: baseVal,
        delta,
        txCount,
        computedValue: cp ? baseVal + delta : Number(a.marketValue) || 0,
      };
    });
    return stats;
  }

  function applyComputedToAssets(silent = false) {
    const stats = computeAssetStats();
    let changed = 0;
    stats.forEach((s) => {
      if (!s.hasCheckpoint) return;
      const cur = Math.round(Number(s.asset.marketValue) || 0);
      const next = Math.round(s.computedValue);
      if (cur !== next) {
        s.asset.marketValue = next;
        changed++;
      }
    });
    if (changed > 0) {
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateAssets', { assets: window.appState.assets }, false).catch(() => {});
      }
      if (typeof window.renderAll === 'function') window.renderAll();
      if (!silent) notify(`Đã đồng bộ ${changed} tài sản theo Sổ Thu & Chi!`, 'success');
    } else if (!silent) {
      notify('Tất cả tài sản có mốc số dư đều đang khớp.', 'info');
    }
    renderPanel();
  }

  function getChannelLabel(asset) {
    const nm = normVi(asset.name);
    if (nm.includes('bidv')) return 'BIDV';
    if (nm.includes('vietcombank') || nm.includes('vcb')) return 'Vietcombank';
    if (nm.includes('timo')) return 'Timo';
    if (nm.includes('techcombank')) return 'Techcombank';
    if (nm.includes('mb')) return 'MB Bank';
    if (nm.includes('vietinbank')) return 'VietinBank';
    if (nm.includes('acb')) return 'ACB';
    if (nm.includes('vpbank')) return 'VPBank';
    if (nm.includes('tpbank')) return 'TPBank';
    if (nm.includes('momo')) return 'MoMo';
    if (nm.includes('zalopay')) return 'ZaloPay';
    if (nm.includes('tien mat')) return 'Tiền mặt';
    return String(asset.name || 'Web App').replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'Web App';
  }

  function getCategories(type) {
    const st = window.appState || {};
    if (type === 'income') {
      const list = Array.isArray(st.incomeCategories) && st.incomeCategories.length
        ? st.incomeCategories
        : ['Lương (l)', 'Thưởng (th)', 'Bán hàng (bh)', 'Khác (k)'];
      return list;
    }
    const list = Array.isArray(st.expenseCategories) && st.expenseCategories.length
      ? st.expenseCategories
      : [
          'Ăn uống (au)', 'Thuê nhà (tn)', 'Biếu bố mẹ (bm)', 'Mua sắm (ms)',
          'Điện thoại (dt)', 'Khám bệnh, thuốc (kb)', 'Xăng xe cá nhân (xx)',
          'Quà tặng (qt)', 'Tiền chi khác (ck)', 'Giải trí (gt)', 'Sửa chữa (sc)', 'Trà đá (td)'
        ];
    return list;
  }

  // ---------- RECONCILE MODAL ----------
  function closeModal() {
    const m = document.getElementById('qltc-reconcile-modal');
    if (m) m.remove();
  }

  function openReconcileModal(assetId) {
    const stats = computeAssetStats();
    const st = stats.find((x) => x.asset.id === assetId);
    if (!st) return;
    closeModal();

    const appVal = Math.round(st.computedValue);
    const channel = getChannelLabel(st.asset);
    const wrap = document.createElement('div');
    wrap.id = 'qltc-reconcile-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';

    wrap.innerHTML = `
      <div style="width:100%;max-width:440px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:18px;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,0.45);font-size:13px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
          <div style="font-size:15px;font-weight:800;">⚖️ Cân đối số dư: ${esc(st.asset.name)}</div>
          <button id="qrm-close" type="button" style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer;line-height:1;">×</button>
        </div>

        <div style="padding:10px 12px;border-radius:12px;background:rgba(30,41,59,0.7);display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="opacity:0.8;">Số trên web app hiện tại:</span>
          <strong style="font-size:15px;color:#38bdf8;">${fmtMoney(appVal)}</strong>
        </div>

        <label style="display:block;font-weight:700;margin-bottom:4px;">Số tiền thực tế đang có (VND)</label>
        <input id="qrm-real" type="text" inputmode="numeric" value="${appVal.toLocaleString('vi-VN')}" placeholder="VD: 500.000" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1px solid rgba(148,163,184,0.4);background:#020617;color:#fff;font-size:16px;font-weight:800;margin-bottom:10px;outline:none;" />

        <div id="qrm-diff-box" style="padding:10px 12px;border-radius:12px;background:rgba(148,163,184,0.1);margin-bottom:10px;font-weight:700;font-size:12.5px;">
          Chênh lệch: 0 ₫ (đang khớp)
        </div>

        <div id="qrm-cat-area" style="display:none;margin-bottom:10px;">
          <label id="qrm-cat-label" style="display:block;font-weight:700;margin-bottom:4px;"></label>
          <select id="qrm-cat-sel" style="width:100%;padding:9px 10px;border-radius:11px;border:1px solid rgba(148,163,184,0.4);background:#020617;color:#fff;font-size:13px;font-weight:600;margin-bottom:8px;"></select>
          <label style="display:block;font-size:12px;opacity:0.8;margin-bottom:3px;">Ghi chú giao dịch (tuỳ chọn)</label>
          <input id="qrm-note" type="text" value="Cân đối số dư ${esc(channel)}" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;font-size:12.5px;" />
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px;">
          <button id="qrm-anchor-only" type="button" style="padding:9px 12px;border-radius:11px;border:1px solid rgba(56,189,248,0.4);background:rgba(56,189,248,0.12);color:#7dd3fc;font-size:12px;font-weight:700;cursor:pointer;">
            Chốt làm số dư gốc (không ghi Thu/Chi)
          </button>
          <button id="qrm-confirm" type="button" style="padding:9px 15px;border-radius:11px;border:none;background:#10b981;color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;">
            Xác nhận cân đối
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const realInp = wrap.querySelector('#qrm-real');
    const diffBox = wrap.querySelector('#qrm-diff-box');
    const catArea = wrap.querySelector('#qrm-cat-area');
    const catLabel = wrap.querySelector('#qrm-cat-label');
    const catSel = wrap.querySelector('#qrm-cat-sel');
    const noteInp = wrap.querySelector('#qrm-note');

    let curDiff = 0;
    const refreshDiff = () => {
      const realVal = parseVnd(realInp.value);
      curDiff = realVal - appVal;
      if (curDiff === 0) {
        diffBox.style.background = 'rgba(16,185,129,0.12)';
        diffBox.style.color = '#6ee7b7';
        diffBox.textContent = 'Chênh lệch: 0 ₫ — Số dư đang khớp tuyệt đối.';
        catArea.style.display = 'none';
      } else if (curDiff > 0) {
        diffBox.style.background = 'rgba(16,185,129,0.16)';
        diffBox.style.color = '#34d399';
        diffBox.textContent = `Thực tế nhiều hơn web app: +${fmtMoney(curDiff)}`;
        catArea.style.display = 'block';
        catLabel.style.color = '#34d399';
        catLabel.textContent = `Khoản lệch +${fmtMoney(curDiff)} bạn muốn đưa vào khoản THU nào?`;
        const cats = getCategories('income');
        catSel.innerHTML =
          `<option value="__ADJUST__">⚖️ Điều chỉnh số dư (không tính vào Thu nhập)</option>` +
          cats.map((c) => `<option value="${esc(c)}">➕ ${esc(c)}</option>`).join('');
        catSel.value = cats[0] || '__ADJUST__';
      } else {
        const absD = Math.abs(curDiff);
        diffBox.style.background = 'rgba(244,63,94,0.16)';
        diffBox.style.color = '#fb7185';
        diffBox.textContent = `Thực tế ít hơn web app: -${fmtMoney(absD)}`;
        catArea.style.display = 'block';
        catLabel.style.color = '#fb7185';
        catLabel.textContent = `Khoản lệch -${fmtMoney(absD)} bạn muốn thêm vào khoản CHI nào?`;
        const cats = getCategories('expense');
        catSel.innerHTML =
          `<option value="__ADJUST__">⚖️ Điều chỉnh số dư (không tính vào Chi tiêu)</option>` +
          cats.map((c) => `<option value="${esc(c)}">➖ ${esc(c)}</option>`).join('');
        catSel.value = cats[0] || '__ADJUST__';
      }
    };

    realInp.addEventListener('input', refreshDiff);
    realInp.addEventListener('blur', () => {
      realInp.value = parseVnd(realInp.value).toLocaleString('vi-VN');
    });
    wrap.querySelector('#qrm-close').addEventListener('click', closeModal);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) closeModal(); });

    const saveCheckpointOnly = (realVal) => {
      const now = getVnNow();
      const cps = getCheckpoints();
      cps[st.asset.id] = { openingBalance: realVal, anchorTs: now.ms, anchorDate: now.date };
      setCheckpoints(cps);
      st.asset.marketValue = realVal;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateAssets', { assets: window.appState.assets }, false).catch(() => {});
      }
      if (typeof window.renderAll === 'function') window.renderAll();
      renderPanel();
      closeModal();
    };

    wrap.querySelector('#qrm-anchor-only').addEventListener('click', () => {
      const realVal = Math.max(0, parseVnd(realInp.value));
      saveCheckpointOnly(realVal);
      notify(`Đã chốt số dư gốc ${st.asset.name}: ${fmtMoney(realVal)}`, 'success');
    });

    wrap.querySelector('#qrm-confirm').addEventListener('click', async () => {
      const realVal = Math.max(0, parseVnd(realInp.value));
      if (curDiff === 0) {
        saveCheckpointOnly(realVal);
        notify(`Số dư ${st.asset.name} đang khớp: ${fmtMoney(realVal)}`, 'success');
        return;
      }
      const chosen = catSel.value;
      if (chosen === '__ADJUST__') {
        saveCheckpointOnly(realVal);
        notify(`Đã điều chỉnh số dư ${st.asset.name} → ${fmtMoney(realVal)} (không tính vào Thu/Chi).`, 'success');
        return;
      }
      const now = getVnNow();
      const isInc = curDiff > 0;
      const newTx = {
        id: `adj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: isInc ? 'income' : 'expense',
        date: now.date,
        timestamp: now.iso,
        account: channel,
        category: chosen,
        amount: Math.abs(curDiff),
        note: (noteInp.value || '').trim() || `Cân đối số dư ${channel}`,
      };
      if (!Array.isArray(window.appState.transactions)) window.appState.transactions = [];
      window.appState.transactions.unshift(newTx);

      // Update checkpoint to exact realVal at this moment so it won't double-count newTx
      saveCheckpointOnly(realVal);
      if (typeof window.postGasAction === 'function') {
        try { await window.postGasAction('addTransaction', { transaction: newTx }, false); } catch (_) {}
      }
      notify(`Đã cân đối ${st.asset.name}: ghi ${isInc ? 'Thu +' : 'Chi -'}${fmtMoney(Math.abs(curDiff))} → ${chosen}!`, 'success');
    });

    refreshDiff();
  }

  // ---------- INTERNAL TRANSFER MODAL ----------
  function openTransferModal() {
    const assets = (window.appState && Array.isArray(window.appState.assets)) ? window.appState.assets : [];
    if (assets.length < 2) return notify('Cần ít nhất 2 tài sản để chuyển nội bộ.', 'warn');
    closeModal();
    const wrap = document.createElement('div');
    wrap.id = 'qltc-reconcile-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';
    const opts = assets.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (${fmtMoney(a.marketValue)})</option>`).join('');
    wrap.innerHTML = `
      <div style="width:100%;max-width:420px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:18px;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,0.45);font-size:13px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div style="font-size:15px;font-weight:800;">⇄ Chuyển tiền nội bộ</div>
          <button id="qtm-close" type="button" style="background:none;border:none;color:#94a3b8;font-size:20px;cursor:pointer;">×</button>
        </div>
        <div style="font-size:12px;opacity:0.78;margin-bottom:10px;">Trừ ở tài khoản nguồn và cộng vào tài khoản đích — không làm đội ảo Tổng Thu / Tổng Chi.</div>
        <label style="display:block;font-weight:700;margin-bottom:4px;">Từ tài khoản</label>
        <select id="qtm-from" style="width:100%;padding:9px 10px;border-radius:11px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;margin-bottom:10px;">${opts}</select>
        <label style="display:block;font-weight:700;margin-bottom:4px;">Sang tài khoản</label>
        <select id="qtm-to" style="width:100%;padding:9px 10px;border-radius:11px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;margin-bottom:10px;">${opts}</select>
        <label style="display:block;font-weight:700;margin-bottom:4px;">Số tiền chuyển (VND)</label>
        <input id="qtm-amt" type="text" inputmode="numeric" placeholder="VD: 500.000" style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:11px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;font-size:15px;font-weight:800;margin-bottom:10px;" />
        <label id="qtm-sell-wrap" style="display:none;align-items:flex-start;gap:7px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);margin-bottom:10px;font-size:11.5px;line-height:1.35;cursor:pointer;">
          <input id="qtm-sell-cap" type="checkbox" checked style="margin-top:2px;" />
          <span><strong>Bán / rút tài sản đầu tư:</strong> tự động trừ cả <em>Vốn ban đầu</em> ở tài khoản nguồn (nếu bán hết sẽ về 0, tránh báo lỗ giả).</span>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button id="qtm-go" type="button" style="padding:9px 16px;border-radius:11px;border:none;background:#38bdf8;color:#020617;font-weight:800;cursor:pointer;">Chuyển ngay</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    if (assets[1]) wrap.querySelector('#qtm-to').value = assets[1].id;
    const syncSellHint = () => {
      const fromA = assets.find((x) => x.id === wrap.querySelector('#qtm-from').value);
      const isInv = fromA && !isLiquidOrSaving(fromA);
      const sw = wrap.querySelector('#qtm-sell-wrap');
      if (sw) sw.style.display = isInv ? 'flex' : 'none';
    };
    wrap.querySelector('#qtm-from').addEventListener('change', syncSellHint);
    syncSellHint();
    wrap.querySelector('#qtm-close').addEventListener('click', closeModal);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) closeModal(); });
    wrap.querySelector('#qtm-go').addEventListener('click', () => {
      const fromId = wrap.querySelector('#qtm-from').value;
      const toId = wrap.querySelector('#qtm-to').value;
      const amt = parseVnd(wrap.querySelector('#qtm-amt').value);
      if (fromId === toId) return notify('Hãy chọn 2 tài khoản khác nhau.', 'warn');
      if (amt <= 0) return notify('Số tiền phải lớn hơn 0.', 'warn');
      const aFrom = assets.find((x) => x.id === fromId);
      const aTo = assets.find((x) => x.id === toId);
      if (!aFrom || !aTo) return;
      const now = getVnNow();
      const cps = getCheckpoints();
      const oldFromMkt = Math.round(Number(aFrom.marketValue) || 0);
      const oldFromInit = Math.round(Number(aFrom.initialValue) || 0);
      const curFrom = Math.max(0, oldFromMkt - amt);
      const curTo = Math.round(Number(aTo.marketValue) || 0) + amt;
      const sellCap = Boolean(wrap.querySelector('#qtm-sell-cap')?.checked) && !isLiquidOrSaving(aFrom);
      if (sellCap) {
        if (curFrom === 0 || oldFromMkt <= amt) {
          aFrom.initialValue = 0;
        } else if (oldFromInit > 0) {
          const ratio = curFrom / oldFromMkt;
          aFrom.initialValue = Math.max(0, Math.round(oldFromInit * ratio));
        }
      }
      aFrom.marketValue = curFrom;
      aTo.marketValue = curTo;
      if (cps[aFrom.id]) cps[aFrom.id] = { openingBalance: curFrom, anchorTs: now.ms, anchorDate: now.date };
      if (cps[aTo.id]) cps[aTo.id] = { openingBalance: curTo, anchorTs: now.ms, anchorDate: now.date };
      setCheckpoints(cps);
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateAssets', { assets: window.appState.assets }, false).catch(() => {});
      }
      if (typeof window.renderAll === 'function') window.renderAll();
      renderPanel();
      closeModal();
      notify(`Đã chuyển ${fmtMoney(amt)} từ ${aFrom.name} → ${aTo.name}!`, 'success');
    });
  }

  // ---------- PANEL RENDERING ----------
  function renderPanel() {
    const view = document.getElementById('view-assets');
    if (!view) return;
    let panel = document.getElementById('qltc-asset-sync-panel');
    if (isSimpleMode()) {
      if (panel) panel.style.display = 'none';
      return;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'qltc-asset-sync-panel';
      panel.className = 'rounded-2xl p-4 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 space-y-3';
      view.insertBefore(panel, view.firstChild);
    }
    panel.style.display = '';

    const stats = computeAssetStats().sort((a, b) => (Number(b.computedValue) || 0) - (Number(a.computedValue) || 0));
    const nonZeroStats = stats.filter((s) => Math.round(Number(s.computedValue) || 0) !== 0);
    const hiddenZeroCount = stats.length - nonZeroStats.length;
    const displayStats = (panelAssetsExpand || nonZeroStats.length === 0) ? stats : nonZeroStats;
    const autoOn = isAutoSyncOn();
    const rowsHtml = displayStats.map((s) => {
      const hasCp = s.hasCheckpoint;
      const diffBadge = hasCp && s.delta !== 0
        ? `<span style="font-size:11px;font-weight:700;color:${s.delta > 0 ? '#34d399' : '#fb7185'};">${s.delta > 0 ? '+' : ''}${fmtMoney(s.delta)} (${s.txCount} GD)</span>`
        : (hasCp ? `<span style="font-size:11px;opacity:0.6;">Đã chốt ${esc(s.anchorDate)}</span>` : `<span style="font-size:11px;color:#fbbf24;">Chưa chốt mốc</span>`);
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:12px;background:rgba(15,23,42,0.5);border:1px solid rgba(148,163,184,0.2);flex-wrap:wrap;">
          <div style="min-width:140px;flex:1;">
            <div style="font-weight:700;font-size:13px;">${esc(s.asset.name)} <span style="font-size:10.5px;opacity:0.6;font-weight:500;">(${esc(s.asset.type || '')})</span></div>
            <div>${diffBadge}</div>
          </div>
          <div style="font-weight:800;font-size:14px;color:#38bdf8;font-variant-numeric:tabular-nums;">${fmtMoney(s.computedValue)}</div>
          <button type="button" data-qas-rec="${esc(s.asset.id)}" style="padding:6px 11px;border-radius:9px;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.16);color:#34d399;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">⚖️ Cân đối</button>
        </div>
      `;
    }).join('');

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <div style="font-size:14.5px;font-weight:800;">🔄 Đồng bộ Kênh ↔ Tài sản &amp; ⚖️ Cân đối số dư</div>
          <div style="font-size:11.5px;opacity:0.75;">Bấm <strong>Cân đối</strong> cạnh tài khoản để chốt số dư thật. Nếu lệch, app hỏi bạn đưa vào khoản Thu hoặc Chi nào.</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;cursor:pointer;">
            <input id="qas-auto-toggle" type="checkbox" ${autoOn ? 'checked' : ''} /> Tự động cộng/trừ
          </label>
          ${(hiddenZeroCount > 0 && nonZeroStats.length > 0) ? `<button id="qas-expand-btn" type="button" style="padding:6px 10px;border-radius:9px;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.15);color:#34d399;font-size:11.5px;font-weight:700;cursor:pointer;">${panelAssetsExpand ? 'Rút gọn ▴' : `Đầy đủ (${stats.length}) ▾`}</button>` : ''}
          <button id="qas-transfer-btn" type="button" style="padding:6px 10px;border-radius:9px;border:1px solid rgba(56,189,248,0.4);background:rgba(56,189,248,0.12);color:#7dd3fc;font-size:11.5px;font-weight:700;cursor:pointer;">⇄ Chuyển nội bộ</button>
          <button id="qas-sync-btn" type="button" style="padding:6px 10px;border-radius:9px;border:none;background:#10b981;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">🔄 Cập nhật ngay</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:8px;">
        ${rowsHtml}
      </div>
    `;

    panel.querySelector('#qas-auto-toggle').addEventListener('change', (e) => {
      localStorage.setItem(LS_AUTO, e.target.checked ? '1' : '0');
      notify(e.target.checked ? 'Đã bật tự động đồng bộ Kênh ↔ Tài sản.' : 'Đã tạm tắt tự động đồng bộ.', 'info');
    });
    const expBtn = panel.querySelector('#qas-expand-btn');
    if (expBtn) expBtn.addEventListener('click', () => { panelAssetsExpand = !panelAssetsExpand; renderPanel(); });
    panel.querySelector('#qas-transfer-btn').addEventListener('click', openTransferModal);
    panel.querySelector('#qas-sync-btn').addEventListener('click', () => applyComputedToAssets(false));
    panel.querySelectorAll('[data-qas-rec]').forEach((btn) => {
      btn.addEventListener('click', () => openReconcileModal(btn.getAttribute('data-qas-rec')));
    });
  }

  function hook() {
    const orig = window.renderAll;
    if (typeof orig === 'function' && !orig.__assetSyncWrapped) {
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        try {
          if (isAutoSyncOn()) {
            const stats = computeAssetStats();
            let touched = false;
            stats.forEach((s) => {
              if (!s.hasCheckpoint) return;
              const next = Math.round(s.computedValue);
              if (Math.round(Number(s.asset.marketValue) || 0) !== next) {
                s.asset.marketValue = next;
                touched = true;
              }
            });
            if (touched && typeof window.saveAppState === 'function') window.saveAppState();
          }
          renderPanel();
        } catch (_) {}
        return r;
      };
      wrapped.__assetSyncWrapped = true;
      window.renderAll = wrapped;
    }
  }

  function init() {
    hook();
    setTimeout(() => { hook(); renderPanel(); }, 900);
    setTimeout(() => { renderPanel(); }, 1800);
  }

  window.QLTC_ASSET_SYNC = { openReconcileModal, openTransferModal, refresh: renderPanel, syncNow: applyComputedToAssets };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
