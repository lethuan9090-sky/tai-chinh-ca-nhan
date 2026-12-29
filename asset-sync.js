(function () {
  const LS_CP = 'qltc_asset_checkpoints_v1';
  const LS_AUTO = 'qltc_asset_autosync_v1';
  const LS_SYNCED_TX = 'qltc_asset_synced_tx_ids_v1';
  const LS_PNL = 'qltc_realized_pnl_v1';
  let panelAssetsExpand = false;
  let pnlSelectedYear = null;
  let pnlHistoryExpand = false;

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

  function isBankLiquidOnly(asset) {
    const t = normVi(asset && asset.type);
    if (!t.includes('thanh khoan')) return false;
    if (t.includes('tiet kiem') || t.includes('dau tu')) return false;
    return true;
  }

  function isSaveOrInvestCat(cat) {
    const l = normVi(cat || '');
    return l.includes('tiet kiem') || l.includes('(tk)') || l.includes('dau tu') || l.includes('(dtu)');
  }

  // v86: Tìm ngân hàng thanh khoản thứ 2 được nhắc trong nội dung chuyển khoản nội bộ
  function matchCounterBankInNote(tx, sourceAsset, assets, cps) {
    if (!tx || !sourceAsset || !isBankLiquidOnly(sourceAsset)) return null;
    if (isSaveOrInvestCat(tx.category)) return null;
    const noteNorm = normVi(tx.note || '');
    if (!noteNorm || noteNorm.length < 3) return null;
    // Bỏ qua các giao dịch gửi/rút tiết kiệm hoặc đầu tư trong nội dung (giữ nhập tay theo yêu cầu)
    if (noteNorm.includes('tiet kiem') || noteNorm.includes('dau tu') || noteNorm.includes('money pot')) return null;
    const hasTransferHint =
      noteNorm.includes('chuyen tien') ||
      noteNorm.includes('chuyen khoan') ||
      noteNorm.includes('tu ') ||
      noteNorm.includes('den ') ||
      noteNorm.includes('sang ');
    if (!hasTransferHint) return null;

    for (const cand of assets) {
      if (!cand || cand.id === sourceAsset.id) continue;
      if (!isBankLiquidOnly(cand)) continue;
      // Chỉ xét các ngân hàng đang có tiền hoặc đã từng đối chiếu số dư
      if (!(Number(cand.marketValue) > 0) && !(cps && cps[cand.id])) continue;
      const kws = getAssetKeywords(cand).filter((k) => k && k.length >= 3);
      if (kws.some((k) => noteNorm.includes(k))) return cand;
    }
    return null;
  }


  function ensureAutoCheckpoints() {
    const assets = (window.appState && Array.isArray(window.appState.assets)) ? window.appState.assets : [];
    if (!assets.length) return false;
    const cps = getCheckpoints();
    let added = false;
    const nowMs = Date.now();
    const todayIso = (typeof window.vnTodayIso === 'function') ? window.vnTodayIso() : new Date().toISOString().slice(0, 10);
    assets.forEach((a) => {
      if (!a || !a.id || cps[a.id]) return;
      if (!isBankLiquidOnly(a)) return;
      cps[a.id] = {
        openingBalance: Math.round(Number(a.marketValue) || 0),
        anchorTs: nowMs,
        anchorDate: todayIso,
        autoAnchored: true,
      };
      added = true;
    });
    if (added) setCheckpoints(cps);
    return added;
  }

  window.resetAssetCheckpoint = function (assetId, newBalance) {
    if (!assetId) return;
    const cps = getCheckpoints();
    const todayIso = (typeof window.vnTodayIso === 'function') ? window.vnTodayIso() : new Date().toISOString().slice(0, 10);
    cps[assetId] = {
      openingBalance: Math.round(Number(newBalance) || 0),
      anchorTs: Date.now(),
      anchorDate: todayIso,
    };
    setCheckpoints(cps);
  };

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
          } else if (matched && matched.id !== a.id && isBankLiquidOnly(a)) {
            // v86: Tự động tăng/giảm đối ứng cho chuyển khoản nội bộ giữa các ngân hàng đang có tiền
            const counter = matchCounterBankInNote(tx, matched, assets, cps);
            if (counter && counter.id === a.id) {
              // Tránh cộng/trừ đôi nếu ngân hàng đích đã có giao dịch đối ứng cùng ngày + cùng số tiền
              const alreadyBooked = txs.some((other) => {
                if (!other || other.id === tx.id) return false;
                if (other.date !== tx.date) return false;
                if (Math.round(Number(other.amount) || 0) !== Math.round(amt)) return false;
                if (other.type === tx.type) return false;
                const om = matchAssetForAccount(other.account, assets);
                return om && om.id === a.id;
              });
              if (!alreadyBooked) {
                delta += tx.type === 'expense' ? amt : -amt;
                txCount++;
              }
            }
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

  // ---------- REALIZED PNL (TẤT TOÁN TIẾT KIỆM & BÁN ĐẦU TƯ) ----------
  function isSavingType(asset) {
    return normVi(asset && asset.type).includes('tiet kiem');
  }
  function isInvestType(asset) {
    const t = normVi(asset && asset.type);
    return t.includes('dau tu') || (!t.includes('thanh khoan') && !t.includes('tiet kiem'));
  }

  function loadRealizedPnl() {
    const st = window.appState && window.appState.settings;
    if (st && Array.isArray(st.realizedPnl) && st.realizedPnl.length > 0) {
      saveJson(LS_PNL, st.realizedPnl);
      return st.realizedPnl;
    }
    const local = loadJson(LS_PNL, []);
    return Array.isArray(local) ? local : [];
  }

  function saveRealizedPnl(list) {
    saveJson(LS_PNL, list);
    if (window.appState) {
      if (!window.appState.settings) window.appState.settings = {};
      window.appState.settings.realizedPnl = list;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateSettings', { settings: window.appState.settings }, false).catch(() => {});
      }
    }
  }

  function calcHoldingDays(startDate, endDate) {
    if (!startDate || !endDate) return 0;
    const s = Date.parse(startDate + 'T00:00:00+07:00');
    const e = Date.parse(endDate + 'T00:00:00+07:00');
    if (isNaN(s) || isNaN(e) || e <= s) return 0;
    return Math.round((e - s) / 86400000);
  }

  // Smart capital tracker: combines asset.initialValue + matching Tiết kiệm/Đầu tư tx flows - already-sold capital
  function computeTrackedCapital(asset) {
    const txs = (window.appState && Array.isArray(window.appState.transactions)) ? window.appState.transactions : [];
    const pnlList = loadRealizedPnl();
    const isSav = isSavingType(asset);
    const kws = getAssetKeywords(asset);
    const baseInit = Math.max(0, Math.round(Number(asset.initialValue) || 0));

    let addedFromTx = 0;
    let addedCount = 0;
    txs.forEach((tx) => {
      if (!tx || tx.type !== 'expense') return;
      const amt = Math.round(Number(tx.amount) || 0);
      if (amt <= 0) return;
      const cat = normVi(tx.category || '');
      const note = normVi(tx.note || '');
      const acc = normVi(tx.account || '');
      const isSavCat = isSavingCategory(cat);
      const isInvCat = cat.includes('dau tu') || cat === 'dtu' || cat.includes('(dtu)');
      if (isSav && isSavCat) {
        // Count saving tx into the primary saving asset (or if keyword matches)
        const matchKw = kws.some((k) => k.length >= 2 && (note.includes(k) || acc.includes(k)));
        const allSav = ((window.appState && window.appState.assets) || []).filter(isSavingType);
        if (matchKw || allSav.length === 1 || (allSav[0] && allSav[0].id === asset.id)) {
          addedFromTx += amt;
          addedCount++;
        }
      } else if (!isSav && isInvCat) {
        const matchKw = kws.some((k) => k.length >= 2 && (note.includes(k) || acc.includes(k)));
        if (matchKw) {
          addedFromTx += amt;
          addedCount++;
        }
      }
    });

    let soldCost = 0;
    let soldCount = 0;
    pnlList.forEach((r) => {
      if (r && r.assetId === asset.id) {
        soldCost += Math.round(Number(r.cost) || 0);
        soldCount++;
      }
    });

    const totalPutIn = baseInit + addedFromTx;
    const netRemaining = Math.max(0, totalPutIn - soldCost);
    return {
      baseInit,
      addedFromTx,
      addedCount,
      soldCost,
      soldCount,
      totalPutIn,
      netRemaining: netRemaining > 0 ? netRemaining : baseInit,
    };
  }

  function openSettleModal(preselectAssetId) {
    const assets = (window.appState && Array.isArray(window.appState.assets)) ? window.appState.assets : [];
    const srcCandidates = assets.filter((a) => isSavingType(a) || isInvestType(a));
    if (!srcCandidates.length) return notify('Chưa có tài sản Tiết kiệm / Đầu tư nào.', 'warn');
    const destCandidates = assets.filter((a) => !isInvestType(a) || isSavingType(a));
    const finalDest = destCandidates.length ? destCandidates : assets;

    closeModal();
    const now = getVnNow();
    let mode = 'full'; // 'full' | 'partial'
    let userEditedCost = false;

    const wrap = document.createElement('div');
    wrap.id = 'qltc-reconcile-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.75);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:12px;overflow-y:auto;';

    const srcOpts = srcCandidates.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (${esc(a.type)})</option>`).join('');
    const destOpts = finalDest.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (${fmtMoney(a.marketValue)})</option>`).join('');

    wrap.innerHTML = `
      <div style="width:100%;max-width:460px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:18px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,0.45);font-size:12.5px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="font-size:15px;font-weight:800;">💰 Tất toán Tiết kiệm / Bán Đầu tư</div>
          <button id="qsm-close" type="button" style="background:none;border:none;color:#94a3b8;font-size:22px;cursor:pointer;line-height:1;">×</button>
        </div>

        <label style="display:block;font-weight:700;margin-bottom:3px;">1. Chọn tài sản</label>
        <select id="qsm-src" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;margin-bottom:8px;">${srcOpts}</select>

        <div id="qsm-cap-box" style="padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.10);border:1px solid rgba(56,189,248,0.3);margin-bottom:9px;font-size:11.5px;line-height:1.45;"></div>

        <label style="display:block;font-weight:700;margin-bottom:4px;">2. Bạn muốn bán / tất toán như thế nào?</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          <button id="qsm-mode-full" type="button" style="padding:8px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer;">Tất toán / Bán hết</button>
          <button id="qsm-mode-partial" type="button" style="padding:8px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer;">Bán / Rút 1 phần</button>
        </div>

        <div id="qsm-pct-row" style="display:none;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap;">
          <span style="font-size:11px;opacity:0.75;">Chọn nhanh tỷ lệ rút:</span>
          <button type="button" data-qsm-pct="25" style="padding:4px 10px;border-radius:999px;border:1px solid rgba(245,158,11,0.45);background:rgba(245,158,11,0.12);color:#fbbf24;font-size:11px;font-weight:700;cursor:pointer;">25%</button>
          <button type="button" data-qsm-pct="50" style="padding:4px 10px;border-radius:999px;border:1px solid rgba(245,158,11,0.45);background:rgba(245,158,11,0.12);color:#fbbf24;font-size:11px;font-weight:700;cursor:pointer;">50%</button>
          <button type="button" data-qsm-pct="75" style="padding:4px 10px;border-radius:999px;border:1px solid rgba(245,158,11,0.45);background:rgba(245,158,11,0.12);color:#fbbf24;font-size:11px;font-weight:700;cursor:pointer;">75%</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label id="qsm-cost-lbl" style="display:block;font-weight:700;margin-bottom:3px;">Vốn gốc rút ra (₫)</label>
            <input id="qsm-cost" type="text" inputmode="numeric" placeholder="VD: 2.000.000" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;font-weight:800;" />
          </div>
          <div>
            <label style="display:block;font-weight:700;margin-bottom:3px;">Tiền thực nhận về (₫)</label>
            <input id="qsm-proceeds" type="text" inputmode="numeric" placeholder="VD: 2.300.000" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#34d399;font-weight:800;" />
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <label style="display:block;font-weight:700;margin-bottom:3px;">Ngày gửi / mua (tính %/năm)</label>
            <input id="qsm-start" type="date" style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;" />
          </div>
          <div>
            <label style="display:block;font-weight:700;margin-bottom:3px;">Ngày tất toán / bán</label>
            <input id="qsm-end" type="date" value="${now.date}" style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;" />
          </div>
        </div>

        <label style="display:block;font-weight:700;margin-bottom:3px;">3. Chuyển tiền thực nhận vào</label>
        <select id="qsm-dest" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;margin-bottom:8px;">${destOpts}</select>

        <input id="qsm-note" type="text" placeholder="Ghi chú (VD: Bán 50% BTC chốt lời, tất toán sổ 6 tháng...)" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#020617;color:#fff;margin-bottom:9px;" />

        <div id="qsm-preview" style="padding:10px 12px;border-radius:12px;background:rgba(30,41,59,0.75);border:1px solid rgba(148,163,184,0.25);margin-bottom:10px;font-size:11.8px;line-height:1.5;">
          Nhập vốn gốc &amp; số tiền thực nhận để xem Lãi/Lỗ và lãi suất %/năm.
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button id="qsm-cancel" type="button" style="padding:8px 13px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:#cbd5e1;font-weight:700;cursor:pointer;">Hủy</button>
          <button id="qsm-save" type="button" style="padding:8px 16px;border-radius:10px;border:none;background:#10b981;color:#fff;font-weight:800;cursor:pointer;">Lưu &amp; Cộng vào NH</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const srcEl = wrap.querySelector('#qsm-src');
    const capBox = wrap.querySelector('#qsm-cap-box');
    const btnFull = wrap.querySelector('#qsm-mode-full');
    const btnPart = wrap.querySelector('#qsm-mode-partial');
    const pctRow = wrap.querySelector('#qsm-pct-row');
    const costLbl = wrap.querySelector('#qsm-cost-lbl');
    const costEl = wrap.querySelector('#qsm-cost');
    const procEl = wrap.querySelector('#qsm-proceeds');
    const startEl = wrap.querySelector('#qsm-start');
    const endEl = wrap.querySelector('#qsm-end');
    const destEl = wrap.querySelector('#qsm-dest');
    const prevEl = wrap.querySelector('#qsm-preview');

    if (preselectAssetId && srcCandidates.some((x) => x.id === preselectAssetId)) {
      srcEl.value = preselectAssetId;
    }

    const paintModeBtns = () => {
      const onStyle = 'padding:8px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer;border:1px solid #10b981;background:rgba(16,185,129,0.22);color:#34d399;';
      const offStyle = 'padding:8px;border-radius:10px;font-weight:700;font-size:12px;cursor:pointer;border:1px solid rgba(148,163,184,0.3);background:rgba(15,23,42,0.5);color:#cbd5e1;';
      btnFull.style.cssText = mode === 'full' ? onStyle : offStyle;
      btnPart.style.cssText = mode === 'partial' ? onStyle : offStyle;
      pctRow.style.display = mode === 'partial' ? 'flex' : 'none';
      costLbl.textContent = mode === 'partial' ? 'Vốn gốc phần bán (₫)' : 'Tổng vốn gốc (₫)';
    };

    const getCurSrc = () => assets.find((x) => x.id === srcEl.value);

    const renderCapBox = () => {
      const a = getCurSrc();
      if (!a) return;
      const cap = computeTrackedCapital(a);
      const mkt = Math.round(Number(a.marketValue) || 0);
      capBox.innerHTML = `
        <div style="font-weight:800;color:#7dd3fc;margin-bottom:2px;">📒 Theo dõi vốn "${esc(a.name)}"</div>
        <div>Vốn ban đầu: <b>${fmtMoney(cap.baseInit)}</b>${cap.addedFromTx > 0 ? ` • Nạp qua Thu/Chi: <b>+${fmtMoney(cap.addedFromTx)}</b> (${cap.addedCount} lần)` : ''}${cap.soldCost > 0 ? ` • Đã rút trước: <b>-${fmtMoney(cap.soldCost)}</b>` : ''}</div>
        <div style="margin-top:2px;">👉 Vốn đang còn: <strong style="color:#fde047;">${fmtMoney(cap.netRemaining)}</strong> • Giá trị hiện tại: <strong style="color:#34d399;">${fmtMoney(mkt)}</strong></div>
      `;
    };

    const prefillFromAsset = () => {
      const a = getCurSrc();
      if (!a) return;
      userEditedCost = false;
      const cap = computeTrackedCapital(a);
      const mkt = Math.round(Number(a.marketValue) || 0);
      if (mode === 'full') {
        costEl.value = cap.netRemaining > 0 ? cap.netRemaining.toLocaleString('vi-VN') : '';
        procEl.value = mkt > 0 ? mkt.toLocaleString('vi-VN') : '';
      } else {
        const halfCost = Math.round(cap.netRemaining * 0.5);
        const halfMkt = Math.round(mkt * 0.5);
        costEl.value = halfCost > 0 ? halfCost.toLocaleString('vi-VN') : '';
        procEl.value = halfMkt > 0 ? halfMkt.toLocaleString('vi-VN') : '';
      }
      renderCapBox();
      paintModeBtns();
      updatePreview();
    };

    const updatePreview = () => {
      const a = getCurSrc();
      const cap = a ? computeTrackedCapital(a) : { netRemaining: 0 };
      const curMkt = a ? Math.round(Number(a.marketValue) || 0) : 0;
      const cost = parseVnd(costEl.value);
      const proc = parseVnd(procEl.value);
      if (cost <= 0 || proc < 0) {
        prevEl.innerHTML = 'Nhập <strong>Vốn gốc &gt; 0</strong> và <strong>Tiền thực nhận về</strong> để xem kết quả.';
        return;
      }
      const profit = proc - cost;
      const roiPct = (profit / cost) * 100;
      const days = calcHoldingDays(startEl.value, endEl.value);
      const aprPct = days > 0 ? roiPct * (365 / days) : null;
      const color = profit >= 0 ? '#34d399' : '#fb7185';
      const remCost = mode === 'full' ? 0 : Math.max(0, cap.netRemaining - cost);
      const remMkt = mode === 'full' ? 0 : Math.max(0, curMkt - proc);
      const aDest = assets.find((x) => x.id === destEl.value);
      const nextDest = aDest && a && aDest.id !== a.id ? Math.round(Number(aDest.marketValue) || 0) + proc : null;

      prevEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;"><span>${profit >= 0 ? 'Lãi thực tế:' : 'Lỗ thực tế:'}</span><strong style="color:${color};font-size:13.5px;">${profit >= 0 ? '+' : ''}${fmtMoney(profit)} (${profit >= 0 ? '+' : ''}${roiPct.toFixed(2)}%)</strong></div>
        <div style="display:flex;justify-content:space-between;margin-top:2px;"><span>Lãi suất quy đổi năm:</span><strong style="color:${aprPct === null ? '#94a3b8' : color};">${aprPct === null ? 'Nhập ngày gửi/mua để tính' : `${aprPct >= 0 ? '+' : ''}${aprPct.toFixed(2)}% / năm (${days} ng)`}</strong></div>
        <div style="border-top:1px dashed rgba(148,163,184,0.28);margin-top:6px;padding-top:6px;font-size:11px;opacity:0.9;">
          <div>Sau giao dịch — <b>${esc(a ? a.name : '')}</b> còn: vốn <b>${fmtMoney(remCost)}</b> • giá trị <b>${fmtMoney(remMkt)}</b></div>
          ${nextDest !== null ? `<div>Tài khoản <b>${esc(aDest.name)}</b> tăng lên: <b style="color:#38bdf8;">${fmtMoney(nextDest)}</b></div>` : ''}
        </div>
      `;
    };

    btnFull.addEventListener('click', () => { mode = 'full'; prefillFromAsset(); });
    btnPart.addEventListener('click', () => { mode = 'partial'; prefillFromAsset(); });

    wrap.querySelectorAll('[data-qsm-pct]').forEach((b) => b.addEventListener('click', () => {
      const a = getCurSrc();
      if (!a) return;
      const pct = Number(b.getAttribute('data-qsm-pct')) / 100;
      const cap = computeTrackedCapital(a);
      const mkt = Math.round(Number(a.marketValue) || 0);
      userEditedCost = false;
      costEl.value = Math.round(cap.netRemaining * pct).toLocaleString('vi-VN');
      procEl.value = Math.round(mkt * pct).toLocaleString('vi-VN');
      updatePreview();
    }));

    costEl.addEventListener('input', () => { userEditedCost = true; updatePreview(); });
    procEl.addEventListener('input', () => {
      // Auto-calculate proportional cost basis in partial mode when user didn't manually override cost
      if (mode === 'partial' && !userEditedCost) {
        const a = getCurSrc();
        if (a) {
          const cap = computeTrackedCapital(a);
          const mkt = Math.round(Number(a.marketValue) || 0);
          const proc = parseVnd(procEl.value);
          if (mkt > 0 && proc > 0 && cap.netRemaining > 0) {
            const ratio = Math.min(1, proc / mkt);
            costEl.value = Math.round(cap.netRemaining * ratio).toLocaleString('vi-VN');
          }
        }
      }
      updatePreview();
    });

    srcEl.addEventListener('change', prefillFromAsset);
    destEl.addEventListener('change', updatePreview);
    [startEl, endEl].forEach((el) => {
      el.addEventListener('input', updatePreview);
      el.addEventListener('change', updatePreview);
    });
    wrap.querySelector('#qsm-close').addEventListener('click', closeModal);
    wrap.querySelector('#qsm-cancel').addEventListener('click', closeModal);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) closeModal(); });

    wrap.querySelector('#qsm-save').addEventListener('click', () => {
      const aSrc = getCurSrc();
      const aDest = assets.find((x) => x.id === destEl.value);
      if (!aSrc || !aDest) return;
      const cost = parseVnd(costEl.value);
      const proc = parseVnd(procEl.value);
      if (cost <= 0) return notify('Vui lòng nhập Vốn gốc > 0.', 'warn');
      if (proc < 0) return notify('Số tiền thực nhận không hợp lệ.', 'warn');
      const startDate = startEl.value || '';
      const endDate = endEl.value || now.date;
      const days = calcHoldingDays(startDate, endDate);
      const profit = proc - cost;
      const roiPct = (profit / cost) * 100;
      const aprPct = days > 0 ? roiPct * (365 / days) : null;
      const kind = isSavingType(aSrc) ? 'saving' : 'invest';
      const isFull = mode === 'full';
      const note = (wrap.querySelector('#qsm-note')?.value || '').trim();

      const cps = getCheckpoints();
      if (aDest.id !== aSrc.id) {
        const nextDest = Math.round(Number(aDest.marketValue) || 0) + proc;
        aDest.marketValue = nextDest;
        if (cps[aDest.id]) cps[aDest.id] = { openingBalance: nextDest, anchorTs: now.ms, anchorDate: now.date };
      }
      if (isFull) {
        aSrc.initialValue = 0;
        aSrc.marketValue = 0;
      } else {
        const cap = computeTrackedCapital(aSrc);
        aSrc.initialValue = Math.max(0, cap.netRemaining - cost);
        aSrc.marketValue = Math.max(0, Math.round(Number(aSrc.marketValue) || 0) - proc);
      }
      if (cps[aSrc.id]) cps[aSrc.id] = { openingBalance: aSrc.marketValue, anchorTs: now.ms, anchorDate: now.date };
      setCheckpoints(cps);

      const rec = {
        id: `pnl-${Date.now()}`,
        assetId: aSrc.id,
        assetName: aSrc.name,
        kind,
        saleMode: mode,
        cost,
        proceeds: proc,
        profit,
        roiPct: Number(roiPct.toFixed(2)),
        aprPct: aprPct === null ? null : Number(aprPct.toFixed(2)),
        days,
        startDate,
        date: endDate,
        year: Number(endDate.slice(0, 4)) || new Date().getFullYear(),
        destName: aDest.name,
        note: note || (isFull ? 'Tất toán/bán toàn bộ' : 'Bán/rút 1 phần'),
      };
      const all = loadRealizedPnl();
      all.unshift(rec);
      pnlSelectedYear = rec.year;
      saveRealizedPnl(all);

      if (typeof window.postGasAction === 'function') {
        window.postGasAction('updateAssets', { assets: window.appState.assets }, false).catch(() => {});
      }
      if (typeof window.renderAll === 'function') window.renderAll();
      renderPanel();
      closeModal();
      notify(`${isFull ? 'Đã tất toán' : 'Đã bán 1 phần'} ${aSrc.name}: ${profit >= 0 ? 'Lãi +' : 'Lỗ '}${fmtMoney(profit)}${aprPct !== null ? ` (${aprPct.toFixed(1)}%/năm)` : ''} → +${fmtMoney(proc)} vào ${aDest.name}!`, 'success');
    });

    prefillFromAsset();
  }

  function renderPnlSummarySection(parentView) {
    let box = document.getElementById('qltc-realized-pnl-panel');
    if (isSimpleMode()) {
      if (box) box.style.display = 'none';
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.id = 'qltc-realized-pnl-panel';
      box.className = 'rounded-2xl p-4 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 space-y-3';
      const syncPanel = document.getElementById('qltc-asset-sync-panel');
      if (syncPanel && syncPanel.nextSibling) parentView.insertBefore(box, syncPanel.nextSibling);
      else parentView.appendChild(box);
    }
    box.style.display = '';

    const all = loadRealizedPnl();
    const curYear = new Date().getFullYear();
    const yearSet = new Set([curYear, ...all.map((r) => Number(r.year) || curYear)]);
    const years = Array.from(yearSet).sort((a, b) => b - a);
    if (!pnlSelectedYear || !yearSet.has(pnlSelectedYear)) pnlSelectedYear = years[0];

    const list = all.filter((r) => (Number(r.year) || curYear) === pnlSelectedYear);
    let savProfit = 0, savCost = 0, invProfit = 0, invCost = 0;
    let weightedDaysNum = 0, weightedDaysDen = 0;
    list.forEach((r) => {
      const p = Number(r.profit) || 0;
      const c = Number(r.cost) || 0;
      if (r.kind === 'saving') { savProfit += p; savCost += c; }
      else { invProfit += p; invCost += c; }
      if (r.days > 0 && c > 0 && r.aprPct !== null && r.aprPct !== undefined) {
        weightedDaysNum += r.aprPct * c * r.days;
        weightedDaysDen += c * r.days;
      }
    });
    const totalProfit = savProfit + invProfit;
    const totalCost = savCost + invCost;
    const totalRoi = totalCost > 0 ? (totalProfit / totalCost) * 100 : null;
    const avgApr = weightedDaysDen > 0 ? weightedDaysNum / weightedDaysDen : null;

    const shownList = pnlHistoryExpand ? list : list.slice(0, 5);
    const fmtSign = (n) => `${n >= 0 ? '+' : ''}${fmtMoney(n)}`;
    const colorOf = (n) => (n >= 0 ? '#34d399' : '#fb7185');

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <div style="font-size:14.5px;font-weight:800;">📊 Tổng kết Lãi / Lỗ Tiết kiệm &amp; Đầu tư năm ${pnlSelectedYear}</div>
          <div style="font-size:11.5px;opacity:0.75;">Lưu mọi khoản đã tất toán / bán đi, tự tính lãi thực tế &amp; lãi suất quy đổi theo năm (<strong>%/năm</strong>).</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          ${years.map((y) => `<button type="button" data-qpnl-yr="${y}" style="padding:5px 10px;border-radius:999px;border:1px solid ${y === pnlSelectedYear ? '#10b981' : 'rgba(148,163,184,0.35)'};background:${y === pnlSelectedYear ? 'rgba(16,185,129,0.2)' : 'transparent'};color:${y === pnlSelectedYear ? '#34d399' : 'inherit'};font-size:11.5px;font-weight:700;cursor:pointer;">${y}</button>`).join('')}
          <button id="qpnl-add-btn" type="button" style="padding:6px 11px;border-radius:9px;border:none;background:#f59e0b;color:#020617;font-size:11.5px;font-weight:800;cursor:pointer;">💰 Tất toán / Bán</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;">
        <div style="padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.55);border:1px solid rgba(56,189,248,0.28);">
          <div style="font-size:10.5px;opacity:0.72;font-weight:600;">Lãi Tiết kiệm (${pnlSelectedYear})</div>
          <div style="font-size:15px;font-weight:800;color:${colorOf(savProfit)};margin-top:2px;">${fmtSign(savProfit)}</div>
          <div style="font-size:10.5px;opacity:0.65;">Vốn đã tất toán: ${fmtMoney(savCost)}</div>
        </div>
        <div style="padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.55);border:1px solid rgba(168,85,247,0.28);">
          <div style="font-size:10.5px;opacity:0.72;font-weight:600;">Lãi / Lỗ Đầu tư (${pnlSelectedYear})</div>
          <div style="font-size:15px;font-weight:800;color:${colorOf(invProfit)};margin-top:2px;">${fmtSign(invProfit)}</div>
          <div style="font-size:10.5px;opacity:0.65;">Vốn đã bán: ${fmtMoney(invCost)}</div>
        </div>
        <div style="padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.55);border:1px solid ${totalProfit >= 0 ? 'rgba(16,185,129,0.45)' : 'rgba(244,63,94,0.45)'};">
          <div style="font-size:10.5px;opacity:0.72;font-weight:600;">Tổng kết ròng (${pnlSelectedYear})</div>
          <div style="font-size:15px;font-weight:900;color:${colorOf(totalProfit)};margin-top:2px;">${fmtSign(totalProfit)}</div>
          <div style="font-size:10.5px;opacity:0.78;">${avgApr !== null ? `TB ~${avgApr >= 0 ? '+' : ''}${avgApr.toFixed(2)}% / năm` : (totalRoi !== null ? `ROI: ${totalRoi >= 0 ? '+' : ''}${totalRoi.toFixed(2)}%` : 'Chưa có giao dịch')}</div>
        </div>
      </div>

      ${list.length ? `
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${shownList.map((r) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.45);border:1px solid rgba(148,163,184,0.18);font-size:12px;flex-wrap:wrap;">
              <div style="min-width:150px;flex:1;">
                <div style="font-weight:700;">
                  <span style="font-size:10px;padding:2px 6px;border-radius:999px;margin-right:4px;background:${r.kind === 'saving' ? 'rgba(56,189,248,0.18);color:#38bdf8' : 'rgba(168,85,247,0.2);color:#c084fc'};">${r.kind === 'saving' ? 'Tiết kiệm' : 'Đầu tư'}</span>
                  ${esc(r.assetName)}
                </div>
                <div style="font-size:10.5px;opacity:0.68;margin-top:2px;">
                  ${esc(r.date)} • Vốn ${fmtMoney(r.cost)} → Về ${fmtMoney(r.proceeds)} (${esc(r.destName || '')})${r.note ? ` • ${esc(r.note)}` : ''}
                </div>
              </div>
              <div style="text-align:right;font-variant-numeric:tabular-nums;">
                <div style="font-weight:800;color:${colorOf(r.profit)};">${fmtSign(r.profit)}</div>
                <div style="font-size:10.5px;color:${colorOf(r.profit)};opacity:0.9;">${r.aprPct !== null && r.aprPct !== undefined ? `${r.aprPct >= 0 ? '+' : ''}${r.aprPct}%/năm (${r.days} ng)` : `${r.roiPct >= 0 ? '+' : ''}${r.roiPct}%`}</div>
              </div>
              <button type="button" data-qpnl-del="${esc(r.id)}" title="Xóa bản ghi" style="background:none;border:none;color:#94a3b8;font-size:15px;cursor:pointer;padding:2px 5px;">🗑</button>
            </div>
          `).join('')}
        </div>
        ${list.length > 5 ? `<div style="text-align:center;"><button id="qpnl-expand-btn" type="button" style="padding:5px 12px;border-radius:999px;border:1px solid rgba(16,185,129,0.4);background:rgba(16,185,129,0.12);color:#34d399;font-size:11px;font-weight:700;cursor:pointer;">${pnlHistoryExpand ? 'Rút gọn (5) ▴' : `Đầy đủ (${list.length}) ▾`}</button></div>` : ''}
      ` : `<div style="text-align:center;font-size:11.5px;opacity:0.6;padding:8px;">Chưa có khoản tiết kiệm / đầu tư nào tất toán hoặc bán trong năm ${pnlSelectedYear}. Bấm <strong>💰 Tất toán / Bán</strong> để ghi nhận.</div>`}
    `;

    box.querySelectorAll('[data-qpnl-yr]').forEach((b) => b.addEventListener('click', () => {
      pnlSelectedYear = Number(b.getAttribute('data-qpnl-yr'));
      renderPnlSummarySection(parentView);
    }));
    const addBtn = box.querySelector('#qpnl-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => openSettleModal());
    const expPnlBtn = box.querySelector('#qpnl-expand-btn');
    if (expPnlBtn) expPnlBtn.addEventListener('click', () => { pnlHistoryExpand = !pnlHistoryExpand; renderPnlSummarySection(parentView); });
    box.querySelectorAll('[data-qpnl-del]').forEach((b) => b.addEventListener('click', () => {
      const id = b.getAttribute('data-qpnl-del');
      const next = loadRealizedPnl().filter((r) => r.id !== id);
      saveRealizedPnl(next);
      renderPnlSummarySection(parentView);
      notify('Đã xóa bản ghi khỏi bảng tổng kết năm.', 'info');
    }));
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
            <div>${diffBadge}${(isSavingType(s.asset) || isInvestType(s.asset)) ? (() => { const c = computeTrackedCapital(s.asset); return c.netRemaining > 0 ? ` <span style="font-size:10.5px;color:#fde047;opacity:0.9;">• Vốn còn: ${fmtMoney(c.netRemaining)}</span>` : ''; })() : ''}</div>
          </div>
          <div style="font-weight:800;font-size:14px;color:#38bdf8;font-variant-numeric:tabular-nums;">${fmtMoney(s.computedValue)}</div>
          <div style="display:flex;gap:5px;flex-wrap:nowrap;">
            ${(isSavingType(s.asset) || isInvestType(s.asset)) ? `<button type="button" data-qas-settle="${esc(s.asset.id)}" style="padding:6px 9px;border-radius:9px;border:1px solid rgba(245,158,11,0.45);background:rgba(245,158,11,0.16);color:#fbbf24;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">💰 Tất toán/Bán</button>` : ''}
            <button type="button" data-qas-rec="${esc(s.asset.id)}" style="padding:6px 11px;border-radius:9px;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.16);color:#34d399;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">⚖️ Cân đối</button>
          </div>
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
    panel.querySelectorAll('[data-qas-settle]').forEach((btn) => {
      btn.addEventListener('click', () => openSettleModal(btn.getAttribute('data-qas-settle')));
    });
    renderPnlSummarySection(view);
  }

  function hook() {
    const orig = window.renderAll;
    if (typeof orig === 'function' && !orig.__assetSyncWrapped) {
      const wrapped = function (...args) {
        try {
          if (isAutoSyncOn()) {
            ensureAutoCheckpoints();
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
        } catch (_) {}
        const r = orig.apply(this, args);
        try { renderPanel(); } catch (_) {}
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

  window.QLTC_ASSET_SYNC = { openReconcileModal, openTransferModal, openSettleModal, refresh: renderPanel, syncNow: applyComputedToAssets };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
