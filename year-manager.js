(function () {
  const LS_PROMPTED = 'qltc_year_rollover_prompted_v1';

  const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
  const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  const MASCOTS = [
    { name: 'Chuột', emoji: '🐭', color: '#38bdf8' },
    { name: 'Trâu', emoji: '🐮', color: '#a3e635' },
    { name: 'Hổ', emoji: '🐯', color: '#fb923c' },
    { name: 'Mèo', emoji: '🐱', color: '#f472b6' },
    { name: 'Rồng', emoji: '🐲', color: '#facc15' },
    { name: 'Rắn', emoji: '🐍', color: '#34d399' },
    { name: 'Ngựa', emoji: '🐎', color: '#f97316' },
    { name: 'Dê', emoji: '🐐', color: '#fde047' },
    { name: 'Khỉ', emoji: '🐒', color: '#fbbf24' },
    { name: 'Gà', emoji: '🐓', color: '#fb7185' },
    { name: 'Chó', emoji: '🐕', color: '#60a5fa' },
    { name: 'Lợn', emoji: '🐖', color: '#f9a8d4' },
  ];

  function getZodiac(year) {
    const y = Number(year) || getVnYear();
    const canIdx = ((y - 4) % 10 + 10) % 10;
    const chiIdx = ((y - 4) % 12 + 12) % 12;
    const m = MASCOTS[chiIdx];
    return {
      year: y,
      canChi: `${CAN[canIdx]} ${CHI[chiIdx]}`,
      name: m.name,
      emoji: m.emoji,
      color: m.color,
    };
  }

  function getVnYear() {
    try {
      const s = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
      }).format(new Date());
      const n = parseInt(s, 10);
      if (n >= 2024 && n <= 2100) return n;
    } catch (_) {}
    return new Date().getFullYear();
  }

  function getActiveYear() {
    const y = Number(window.appState && window.appState.settings && window.appState.settings.year);
    return (y >= 2020 && y <= 2100) ? y : getVnYear();
  }

  function getAvailableYears() {
    const set = new Set([getActiveYear(), getVnYear()]);
    const txs = (window.appState && Array.isArray(window.appState.transactions))
      ? window.appState.transactions
      : [];
    txs.forEach((tx) => {
      const m = String(tx.date || '').match(/^(\d{4})-/);
      if (m) {
        const y = parseInt(m[1], 10);
        if (y >= 2020 && y <= 2100) set.add(y);
      }
      const mVn = String(tx.date || '').match(/\/(\d{4})$/);
      if (mVn) {
        const y = parseInt(mVn[1], 10);
        if (y >= 2020 && y <= 2100) set.add(y);
      }
    });
    return Array.from(set).sort((a, b) => b - a);
  }

  function notify(msg, type = 'info') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function applyYearChange(newYear, goToGoals = false) {
    if (!window.appState) return;
    if (!window.appState.settings) window.appState.settings = {};
    const prevYear = String(window.appState.settings.year || (newYear - 1));
    window.appState.settings.year = Number(newYear);

    // Clone previous year's goals if the new year has no goal entry yet
    if (window.appState.settings.goalsByYear && typeof window.appState.settings.goalsByYear === 'object') {
      const ny = String(newYear);
      if (!window.appState.settings.goalsByYear[ny] && window.appState.settings.goalsByYear[prevYear]) {
        window.appState.settings.goalsByYear[ny] = JSON.parse(JSON.stringify(window.appState.settings.goalsByYear[prevYear]));
      }
    }

    const sYearInp = document.getElementById('s-year');
    if (sYearInp) sYearInp.value = String(newYear);

    if (typeof window.saveAppState === 'function') window.saveAppState();
    if (typeof window.postGasAction === 'function') {
      window.postGasAction('updateSettings', { settings: window.appState.settings }, false).catch(() => {});
    }
    if (typeof window.renderAll === 'function') window.renderAll();

    const z = getZodiac(newYear);
    renderYearBadge();

    if (goToGoals) {
      if (typeof window.switchView === 'function') window.switchView('assets');
      setTimeout(() => {
        const target = document.getElementById('s-year') || document.getElementById('view-assets');
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 250);
      notify(`${z.emoji} Đã chuyển sang năm ${newYear} (${z.canChi}). Mời bạn cập nhật mục tiêu & hạn mức!`, 'success');
    } else {
      notify(`${z.emoji} Đã chuyển sang năm ${newYear} (${z.canChi}).`, 'success');
    }
  }

  // ---------- NEW YEAR WELCOME MODAL ----------
  function closeRolloverModal() {
    const el = document.getElementById('qltc-newyear-modal');
    if (el) el.remove();
  }

  function showRolloverModal(newYear) {
    if (document.getElementById('qltc-newyear-modal')) return;
    const z = getZodiac(newYear);
    const oldYear = getActiveYear();

    const wrap = document.createElement('div');
    wrap.id = 'qltc-newyear-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(2,6,23,0.78);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;';

    wrap.innerHTML = `
      <div style="width:100%;max-width:440px;background:linear-gradient(160deg,#0f172a 0%,#1e1b4b 100%);color:#f8fafc;border:1.5px solid ${z.color}66;border-radius:22px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,0.55);text-align:center;">
        <div style="font-size:56px;line-height:1.1;margin-bottom:8px;filter:drop-shadow(0 6px 14px ${z.color}55);">${z.emoji}</div>
        <div style="font-size:19px;font-weight:900;color:${z.color};margin-bottom:6px;">
          Chúc mừng năm mới ${newYear}!
        </div>
        <div style="font-size:13px;opacity:0.88;margin-bottom:14px;">
          Năm <strong>${z.canChi}</strong> (linh vật <strong>${z.name}</strong>) đã đến.<br/>
          Dữ liệu năm <strong>${oldYear}</strong> vẫn được lưu trữ đầy đủ để xem lại lịch sử bất cứ lúc nào.
        </div>
        <div style="padding:12px;border-radius:14px;background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.25);font-size:12.5px;margin-bottom:16px;">
          Bạn có muốn cập nhật lại <strong>mục tiêu năm</strong> và <strong>hạn mức chi tiêu</strong> cho năm <strong>${newYear}</strong> không?
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button id="qny-yes" type="button" style="width:100%;padding:11px 14px;border-radius:12px;border:none;background:${z.color};color:#0f172a;font-size:13.5px;font-weight:900;cursor:pointer;">
            ✏️ Có, vào cập nhật mục tiêu &amp; hạn mức
          </button>
          <button id="qny-no" type="button" style="width:100%;padding:10px 14px;border-radius:12px;border:1px solid rgba(148,163,184,0.4);background:rgba(30,41,59,0.6);color:#f8fafc;font-size:13px;font-weight:700;cursor:pointer;">
            Giữ nguyên thông số &amp; tự chuyển sang năm ${newYear}
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const markPrompted = () => {
      try { localStorage.setItem(LS_PROMPTED, String(newYear)); } catch (_) {}
    };

    wrap.querySelector('#qny-yes').addEventListener('click', () => {
      markPrompted();
      closeRolloverModal();
      applyYearChange(newYear, true);
    });
    wrap.querySelector('#qny-no').addEventListener('click', () => {
      markPrompted();
      closeRolloverModal();
      applyYearChange(newYear, false);
    });
  }

  function checkAutoYearRollover() {
    if (!window.appState || !window.appState.settings) return;
    const vnYear = getVnYear();
    const activeYear = getActiveYear();
    if (vnYear <= activeYear) return;
    let prompted = '';
    try { prompted = localStorage.getItem(LS_PROMPTED) || ''; } catch (_) {}
    if (prompted === String(vnYear)) return;
    showRolloverModal(vnYear);
  }

  // ---------- ZODIAC MASCOT & HISTORY YEAR SWITCHER ----------
  function renderYearBadge() {
    const host = document.getElementById('select-month');
    if (!host || !host.parentNode) return;

    const activeYear = getActiveYear();
    const z = getZodiac(activeYear);
    const years = getAvailableYears();

    let bar = document.getElementById('qltc-year-switcher');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'qltc-year-switcher';
      bar.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:3px 9px 3px 7px;border-radius:999px;border:1px solid rgba(148,163,184,0.32);background:rgba(15,23,42,0.55);font-size:12px;font-weight:700;white-space:nowrap;';
      host.parentNode.insertBefore(bar, host);
    }

    bar.style.borderColor = `${z.color}66`;
    const opts = years.map((y) => {
      const zy = getZodiac(y);
      return `<option value="${y}" ${y === activeYear ? 'selected' : ''}>${y} (${zy.canChi})</option>`;
    }).join('');

    bar.innerHTML = `
      <span title="Linh vật năm ${z.year}: ${z.canChi} (${z.name})" style="font-size:16px;line-height:1;">${z.emoji}</span>
      <select id="qltc-year-select" aria-label="Chọn năm lịch sử" style="background:transparent;color:${z.color};border:none;font-size:12px;font-weight:800;cursor:pointer;outline:none;padding-right:2px;">
        ${opts}
      </select>
    `;

    const sel = bar.querySelector('#qltc-year-select');
    if (sel) {
      sel.addEventListener('change', (e) => {
        const picked = parseInt(e.target.value, 10);
        if (picked && picked !== getActiveYear()) {
          applyYearChange(picked, false);
        }
      });
    }
  }

  function hook() {
    const orig = window.renderAll;
    if (typeof orig === 'function' && !orig.__yearMgrWrapped) {
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        try { renderYearBadge(); } catch (_) {}
        return r;
      };
      wrapped.__yearMgrWrapped = true;
      window.renderAll = wrapped;
    }
  }

  function init() {
    hook();
    setTimeout(() => {
      hook();
      renderYearBadge();
      checkAutoYearRollover();
    }, 1100);
    setTimeout(() => {
      renderYearBadge();
      checkAutoYearRollover();
    }, 2400);
  }

  window.QLTC_YEAR_MGR = {
    getZodiac,
    getActiveYear,
    getVnYear,
    switchYear: applyYearChange,
    previewNewYear: showRolloverModal,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
