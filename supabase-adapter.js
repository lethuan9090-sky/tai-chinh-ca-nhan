(function () {
  const cfg = window.SUPABASE_CONFIG || {};
  const url = String(cfg.SUPABASE_URL || '').trim();
  const key = String(cfg.SUPABASE_ANON_KEY || '').trim();

  const isConfigured =
    !!window.supabase &&
    url.startsWith('https://') &&
    !url.includes('DAN_PROJECT_URL') &&
    key.length > 20 &&
    !key.includes('DAN_ANON_PUBLIC_KEY');

  if (!isConfigured) {
    window.SUPABASE_ADAPTER = { enabled: false };
    return;
  }

  const client = window.supabase.createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  let currentUser = null;
  let realtimeChannel = null;
  let realtimeDebounce = null;
  let authReady = false;

  function genTxId(type) {
    const prefix = type === 'income' ? 'thu_' : 'chi_';
    return prefix + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  function formatNowTs() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function toDbTx(tx, userId) {
    const type = tx.type === 'income' ? 'income' : 'expense';
    return {
      id: String(tx.id || genTxId(type)),
      user_id: userId,
      type,
      timestamp: String(tx.timestamp || formatNowTs()),
      date: String(tx.date || ''),
      account: String(tx.account || ''),
      category: String(tx.category || ''),
      amount: Math.round(Number(tx.amount) || 0),
      note: String(tx.note || ''),
      score: String(tx.score || '')
    };
  }

  function fromDbTx(row) {
    return {
      id: row.id,
      type: row.type,
      timestamp: row.timestamp || '',
      date: row.date || '',
      account: row.account || '',
      category: row.category || '',
      amount: Number(row.amount) || 0,
      note: row.note || '',
      score: row.score || ''
    };
  }

  function buildDemoPayload(userId) {
    const year = new Date().getFullYear();
    const pad = (n) => String(n).padStart(2, '0');
    const txs = [];
    for (let m = 1; m <= 12; m++) {
      const mm = pad(m);
      txs.push(toDbTx({ id: `demo_thu_luong_${year}_${mm}`, type: 'income', date: `${year}-${mm}-05`, account: 'BIDV', category: 'Lương', amount: 15000000, note: 'Lương tháng ' + m }, userId));
      txs.push(toDbTx({ id: `demo_thu_phu_${year}_${mm}`, type: 'income', date: `${year}-${mm}-18`, account: 'VCB', category: 'Thu nhập phụ', amount: 5000000, note: 'Thu nhập tay trái tháng ' + m }, userId));
      txs.push(toDbTx({ id: `demo_chi_nha_${year}_${mm}`, type: 'expense', date: `${year}-${mm}-06`, account: 'BIDV', category: 'Nhà ở', amount: 4500000, note: 'Tiền nhà & điện nước T' + m }, userId));
      txs.push(toDbTx({ id: `demo_chi_an_${year}_${mm}`, type: 'expense', date: `${year}-${mm}-15`, account: 'Tiền mặt', category: 'Ăn uống', amount: 3500000, note: 'Ăn uống sinh hoạt T' + m }, userId));
      txs.push(toDbTx({ id: `demo_chi_dl_${year}_${mm}`, type: 'expense', date: `${year}-${mm}-22`, account: 'VCB', category: 'Di chuyển', amount: 800000, note: 'Xăng xe, đi lại T' + m }, userId));
    }
    const demoSettings = {
      year,
      targetAccumulation: 20000000,
      sideGoal: 10000000,
      baseNetWorth: 146000000,
      assets: [
        { name: 'Tiền mặt', initialValue: 3500000, marketValue: 3500000 },
        { name: 'BIDV', initialValue: 18500000, marketValue: 18500000 },
        { name: 'VCB', initialValue: 12000000, marketValue: 12000000 },
        { name: 'STK NH', initialValue: 55000000, marketValue: 55000000 },
        { name: 'Vàng/Bạc', initialValue: 22000000, marketValue: 22000000 },
        { name: 'VPS', initialValue: 35000000, marketValue: 35000000 }
      ]
    };
    return { txs, demoSettings };
  }

  function injectAuthUI() {
    if (document.getElementById('sb-auth-overlay')) return;
    const style = document.createElement('style');
    style.textContent = `
      #sb-auth-overlay {
        position: fixed; inset: 0; z-index: 99999;
        display: flex; align-items: center; justify-content: center;
        background: radial-gradient(circle at top, #0a2d3d 0%, #04131c 70%);
        padding: 16px; font-family: system-ui, -apple-system, sans-serif;
      }
      #sb-auth-card {
        width: 100%; max-width: 400px; border-radius: 22px;
        background: rgba(6, 31, 43, 0.96);
        border: 1px solid rgba(45, 212, 191, 0.25);
        box-shadow: 0 24px 64px rgba(0,0,0,0.65);
        padding: 28px 24px; color: #e6f6f9;
      }
      .sb-btn-google {
        width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px;
        background: #ffffff; color: #0f172a; font-weight: 700; font-size: 14px;
        padding: 12px 16px; border-radius: 12px; border: none; cursor: pointer;
        transition: transform 0.12s ease, opacity 0.12s ease;
      }
      .sb-btn-google:hover { opacity: 0.94; transform: translateY(-1px); }
      .sb-input {
        width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px;
        background: #04131c; border: 1px solid rgba(148,163,184,0.28);
        color: #f8fafc; font-size: 13px; margin-bottom: 10px; outline: none;
      }
      .sb-input:focus { border-color: #2dd4bf; }
      .sb-btn-sec {
        width: 100%; padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(45,212,191,0.45);
        background: rgba(20,184,166,0.16); color: #5eead4; font-weight: 600; font-size: 13px; cursor: pointer;
      }
      .sb-btn-sec:hover { background: rgba(20,184,166,0.25); }
      #sb-user-pill {
        display: none !important; position: fixed; right: 10px; bottom: 78px; z-index: 9000;
        align-items: center; gap: 6px;
        background: rgba(6,31,43,0.92); border: 1px solid rgba(45,212,191,0.3);
        color: #ccfbf1; font-size: 11px; padding: 5px 8px; border-radius: 999px;
        backdrop-filter: blur(8px);
      }
      #sb-user-email { display: none; }
      @media (min-width: 768px) {
        #sb-user-pill { bottom: 16px; right: 14px; padding: 6px 10px; gap: 8px; }
        #sb-user-email { display: inline; }
      }
      #sb-user-pill button {
        background: rgba(244,63,94,0.2); border: 1px solid rgba(244,63,94,0.4);
        color: #fda4af; border-radius: 999px; padding: 2px 8px; font-size: 11px; cursor: pointer;
      }
    `;
    document.head.appendChild(style);

    const overlay = document.createElement('div');
    overlay.id = 'sb-auth-overlay';
    overlay.innerHTML = `
      <div id="sb-auth-card">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">
          <div style="width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,#10b981,#06b6d4);display:flex;align-items:center;justify-content:center;font-size:20px;">💎</div>
          <div>
            <div style="font-size:18px;font-weight:800;letter-spacing:-0.01em;">Tài Chính Cá Nhân</div>
            <div style="font-size:12px;color:#94a3b8;">Dữ liệu riêng tư • Đồng bộ mọi thiết bị</div>
          </div>
        </div>
        <p style="font-size:13px;line-height:1.5;color:#cbd5e1;margin:0 0 16px;">
          Đăng nhập bằng tài khoản riêng của bạn. Dữ liệu thu chi được khóa riêng theo từng người — không ai khác xem được.
        </p>
        <button id="sb-btn-google" class="sb-btn-google" type="button">
          <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4c-7.7 0-14.4 4.3-17.7 10.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.2C29.4 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.3 5.2C37.1 39 44 34 44 24c0-1.2-.1-2.4-.4-3.5z"/></svg>
          Đăng nhập với Google
        </button>
        <div style="display:flex;align-items:center;gap:10px;margin:16px 0;color:#64748b;font-size:11px;">
          <div style="flex:1;height:1px;background:rgba(148,163,184,0.2);"></div>
          <span>hoặc dùng Email</span>
          <div style="flex:1;height:1px;background:rgba(148,163,184,0.2);"></div>
        </div>
        <form id="sb-email-form">
          <input id="sb-email-input" class="sb-input" type="email" placeholder="Email của bạn" required />
          <input id="sb-pass-input" class="sb-input" type="password" placeholder="Mật khẩu (tối thiểu 6 ký tự)" minlength="6" required />
          <div style="display:flex;gap:8px;">
            <button id="sb-btn-signin" class="sb-btn-sec" type="submit">Đăng nhập</button>
            <button id="sb-btn-signup" class="sb-btn-sec" type="button" style="background:transparent;color:#94a3b8;border-color:rgba(148,163,184,0.35);">Đăng ký mới</button>
          </div>
        </form>
        <div id="sb-auth-msg" style="margin-top:12px;font-size:12px;color:#fca5a5;min-height:18px;"></div>
        <div style="margin-top:14px;padding:10px 12px;border-radius:12px;background:rgba(16,185,129,0.09);border:1px solid rgba(16,185,129,0.28);font-size:11.5px;line-height:1.5;color:#d1fae5;">
          <div style="font-weight:800;color:#34d399;margin-bottom:4px;">🔒 Cam kết bảo mật 3 KHÔNG</div>
          <div>• <b>Không</b> hỏi mật khẩu ngân hàng, số thẻ, CVV hay mã OTP.</div>
          <div>• <b>Không</b> thể rút hay chuyển tiền — chỉ là sổ ghi chép thu/chi cá nhân.</div>
          <div>• <b>Không</b> bắt buộc kết nối Gmail hay đọc thông báo (bạn có thể nhập tay 100%).</div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const pill = document.createElement('div');
    pill.id = 'sb-user-pill';
    pill.innerHTML = `<span id="sb-user-email"></span><button id="sb-btn-logout" type="button">Thoát</button>`;
    document.body.appendChild(pill);

    const msgEl = document.getElementById('sb-auth-msg');
    const setMsg = (txt, ok = false) => {
      msgEl.style.color = ok ? '#6ee7b7' : '#fca5a5';
      msgEl.textContent = txt || '';
    };

    document.getElementById('sb-btn-google').addEventListener('click', async () => {
      setMsg('Đang chuyển sang đăng nhập Google...', true);
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + window.location.pathname }
      });
      if (error) setMsg('Lỗi đăng nhập Google: ' + error.message);
    });

    document.getElementById('sb-email-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('sb-email-input').value.trim();
      const password = document.getElementById('sb-pass-input').value;
      setMsg('Đang đăng nhập...', true);
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) setMsg('Đăng nhập thất bại: ' + error.message);
    });

    document.getElementById('sb-btn-signup').addEventListener('click', async () => {
      const email = document.getElementById('sb-email-input').value.trim();
      const password = document.getElementById('sb-pass-input').value;
      if (!email || password.length < 6) return setMsg('Nhập email hợp lệ và mật khẩu từ 6 ký tự.');
      setMsg('Đang tạo tài khoản...', true);
      const { error } = await client.auth.signUp({ email, password });
      if (error) setMsg('Đăng ký thất bại: ' + error.message);
      else setMsg('Đã đăng ký! Kiểm tra email xác nhận (hoặc đăng nhập ngay nếu tắt Confirm Email).', true);
    });

    document.getElementById('sb-btn-logout').addEventListener('click', async () => {
      clearLocalAppData();
      await client.auth.signOut();
      window.location.reload();
    });
  }

  function updateAuthUI() {
    const overlay = document.getElementById('sb-auth-overlay');
    const pill = document.getElementById('sb-user-pill');
    const emailEl = document.getElementById('sb-user-email');
    if (currentUser) {
      if (overlay) overlay.style.display = 'none';
      if (pill) pill.style.display = 'none';
      if (emailEl) emailEl.textContent = currentUser.email || 'Đã đăng nhập';
      mountMenuLogout();
    } else {
      if (overlay) overlay.style.display = 'flex';
      if (pill) pill.style.display = 'none';
    }
  }

  function mountMenuLogout() {
    const slot = document.getElementById('qltc-menu-extras');
    if (!slot || document.getElementById('qltc-menu-logout-wrap')) return;
    const wrap = document.createElement('div');
    wrap.id = 'qltc-menu-logout-wrap';
    wrap.className = 'pt-1.5 mt-1.5 border-t border-slate-200 dark:border-slate-800 space-y-1';
    const emailTxt = currentUser && currentUser.email ? currentUser.email : '';
    wrap.innerHTML = `
      <div class="px-3 text-[10px] text-slate-400 truncate">${emailTxt}</div>
      <button id="qltc-menu-logout-btn" type="button" class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition text-left cursor-pointer">
        <span>⎋</span><span>Đăng xuất</span>
      </button>
    `;
    wrap.style.order = '9'; slot.appendChild(wrap);
    wrap.querySelector('#qltc-menu-logout-btn').addEventListener('click', async () => {
      if (!confirm('Bạn muốn đăng xuất khỏi tài khoản này?')) return;
      clearLocalAppData();
      await client.auth.signOut();
      window.location.reload();
    });
  }

  function startRealtime() {
    if (!currentUser) return;
    if (realtimeChannel) {
      try { client.removeChannel(realtimeChannel); } catch (_) {}
      realtimeChannel = null;
    }
    realtimeChannel = client
      .channel('qltc-sync-' + currentUser.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter: `user_id=eq.${currentUser.id}` }, schedulePull)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_profiles', filter: `user_id=eq.${currentUser.id}` }, schedulePull)
      .subscribe();
  }

  function schedulePull() {
    clearTimeout(realtimeDebounce);
    realtimeDebounce = setTimeout(() => {
      if (typeof window.fetchGasSnapshot === 'function') {
        window.fetchGasSnapshot(false, true);
      }
    }, 600);
  }

  async function fetchSnapshot() {
    if (!currentUser) throw new Error('Chưa đăng nhập');
    const [profRes, txRes] = await Promise.all([
      client.from('user_profiles').select('settings, updated_at').eq('user_id', currentUser.id).maybeSingle(),
      client.from('transactions').select('*').eq('user_id', currentUser.id).order('date', { ascending: false })
    ]);
    if (profRes.error) throw profRes.error;
    if (txRes.error) throw txRes.error;

    const settings = (profRes.data && profRes.data.settings) ? { ...profRes.data.settings } : {};
    settings.userEmail = currentUser.email || settings.userEmail || '';

    return {
      updatedAt: (profRes.data && profRes.data.updated_at) || new Date().toISOString(),
      settings,
      transactions: (txRes.data || []).map(fromDbTx)
    };
  }

  async function mergeSettings(partial) {
    if (!currentUser) throw new Error('Chưa đăng nhập');
    const profRes = await client.from('user_profiles').select('settings').eq('user_id', currentUser.id).maybeSingle();
    if (profRes.error) throw profRes.error;
    const merged = { ...((profRes.data && profRes.data.settings) || {}), ...partial };
    const { error } = await client.from('user_profiles').upsert({
      user_id: currentUser.id,
      settings: merged
    }, { onConflict: 'user_id' });
    if (error) throw error;
    return merged;
  }


  // --- v76 Offline Queue, Timeout & Auto-Retry ---
  const OFFLINE_QUEUE_KEY = 'qltc_offline_queue_v1';
  const QUEUEABLE_ACTIONS = new Set([
    'addTransaction', 'updateTransaction', 'deleteTransaction',
    'updateSettings', 'updateAssets', 'updateCategories',
    'updateBudgets', 'updateRecurring'
  ]);
  let flushingQueue = false;

  function readQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeQueue(arr) {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(arr.slice(-100)));
    } catch (_) {}
    renderOfflinePill();
  }

  function enqueueAction(action, extraPayload) {
    const q = readQueue();
    q.push({
      qid: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action,
      extraPayload: extraPayload || {},
      userId: currentUser ? currentUser.id : null,
      ts: Date.now()
    });
    writeQueue(q);
    if (typeof window.tcToast === 'function') {
      window.tcToast(`Mất mạng — đã lưu tạm (${q.length} mục chờ đồng bộ)`, 'warn');
    }
  }

  function isNetworkError(err) {
    if (!navigator.onLine) return true;
    const msg = String((err && err.message) || err || '').toLowerCase();
    return msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('network') || msg.includes('timeout') || msg.includes('load failed');
  }

  function withTimeout(promise, ms = 12000) {
    let timer;
    const t = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Request timeout after ' + ms + 'ms')), ms);
    });
    return Promise.race([promise, t]).finally(() => clearTimeout(timer));
  }

  function renderOfflinePill() {
    let pill = document.getElementById('tc-offline-sync-pill');
    const q = readQueue();
    const isOff = !navigator.onLine;
    if (!isOff && q.length === 0) {
      if (pill) pill.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement('button');
      pill.id = 'tc-offline-sync-pill';
      pill.type = 'button';
      pill.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:10030;border:0;border-radius:999px;padding:6px 12px;font-size:11.5px;font-weight:800;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,0.3);cursor:pointer;display:flex;align-items:center;gap:6px;';
      pill.addEventListener('click', () => {
        if (navigator.onLine) flushOfflineQueue(true);
        else if (typeof window.tcToast === 'function') window.tcToast('Thiết bị đang ngoại tuyến — có mạng app sẽ tự đồng bộ.', 'warn');
      });
      document.body.appendChild(pill);
    }
    if (isOff) {
      pill.style.background = '#b45309';
      pill.textContent = q.length > 0 ? `Ngoại tuyến • ${q.length} mục chờ gửi` : 'Đang ngoại tuyến';
    } else {
      pill.style.background = '#0f766e';
      pill.textContent = flushingQueue ? `Đang đồng bộ ${q.length} mục...` : `Đồng bộ lại (${q.length} mục)`;
    }
  }

  async function execActionDirect(action, extraPayload = {}) {
    if (action === 'addTransaction') {
      const row = toDbTx(extraPayload.transaction || {}, currentUser.id);
      const { error } = await withTimeout(client.from('transactions').upsert(row, { onConflict: 'user_id,id' }));
      if (error) throw error;
      return;
    }
    if (action === 'updateTransaction') {
      const tx = extraPayload.transaction || {};
      if (!tx.id) throw new Error('Thiếu ID giao dịch');
      const row = toDbTx(tx, currentUser.id);
      const { error } = await withTimeout(client.from('transactions').upsert(row, { onConflict: 'user_id,id' }));
      if (error) throw error;
      return;
    }
    if (action === 'deleteTransaction') {
      const id = extraPayload.id || (extraPayload.transaction && extraPayload.transaction.id);
      if (!id) throw new Error('Thiếu ID giao dịch');
      const { error } = await withTimeout(client.from('transactions').delete().eq('user_id', currentUser.id).eq('id', String(id)));
      if (error) throw error;
      return;
    }
    if (action === 'updateSettings') {
      await withTimeout(mergeSettings(extraPayload.settings || extraPayload || {}));
      return;
    }
    if (action === 'updateAssets') {
      await withTimeout(mergeSettings({ assets: extraPayload.assets || [] }));
      return;
    }
    if (action === 'updateCategories') {
      await withTimeout(mergeSettings({
        expenseCategories: extraPayload.expenseCategories,
        incomeCategories: extraPayload.incomeCategories
      }));
      return;
    }
    if (action === 'updateBudgets') {
      await withTimeout(mergeSettings({ categoryBudgets: extraPayload.categoryBudgets || {} }));
      return;
    }
    if (action === 'updateRecurring') {
      await withTimeout(mergeSettings({ recurringTemplates: extraPayload.recurringTemplates || [] }));
      return;
    }
  }

  async function flushOfflineQueue(notify = false) {
    if (flushingQueue || !currentUser || !navigator.onLine) {
      renderOfflinePill();
      return { flushed: 0, remaining: readQueue().length };
    }
    const q = readQueue();
    if (q.length === 0) {
      renderOfflinePill();
      return { flushed: 0, remaining: 0 };
    }
    flushingQueue = true;
    renderOfflinePill();
    let flushed = 0;
    const remaining = [];
    for (let i = 0; i < q.length; i++) {
      const item = q[i];
      if (item.userId && item.userId !== currentUser.id) {
        remaining.push(item);
        continue;
      }
      try {
        await execActionDirect(item.action, item.extraPayload);
        flushed++;
      } catch (err) {
        if (isNetworkError(err)) {
          remaining.push(...q.slice(i));
          break;
        }
        console.warn('[TC offline queue dropped invalid item]', item.action, err);
      }
    }
    flushingQueue = false;
    writeQueue(remaining);
    if (flushed > 0) {
      if (typeof window.tcToast === 'function' && (notify || remaining.length === 0)) {
        window.tcToast(`Đã đồng bộ ${flushed} mục ngoại tuyến lên đám mây.`, 'success');
      }
      if (typeof window.fetchGasSnapshot === 'function') {
        try { window.fetchGasSnapshot(false, false); } catch (_) {}
      }
    }
    return { flushed, remaining: remaining.length };
  }

  window.addEventListener('online', () => {
    renderOfflinePill();
    flushOfflineQueue(true);
  });
  window.addEventListener('offline', () => renderOfflinePill());
  window.TC_OFFLINE = {
    getCount: () => readQueue().length,
    getQueue: readQueue,
    flush: flushOfflineQueue
  };

  async function handleAction(action, extraPayload = {}) {
    if (!currentUser) throw new Error('Vui lòng đăng nhập trước');
    if (QUEUEABLE_ACTIONS.has(action)) {
      if (!navigator.onLine) {
        enqueueAction(action, extraPayload);
        return null;
      }
      try {
        await execActionDirect(action, extraPayload);
        return await withTimeout(fetchSnapshot(), 12000);
      } catch (err) {
        if (isNetworkError(err)) {
          enqueueAction(action, extraPayload);
          return null;
        }
        throw err;
      }
    }

    if (action === 'addTransaction') {
      const tx = extraPayload.transaction || {};
      const row = toDbTx(tx, currentUser.id);
      const { error } = await client.from('transactions').upsert(row, { onConflict: 'user_id,id' });
      if (error) throw error;
      return await fetchSnapshot();
    }

    if (action === 'updateTransaction') {
      const tx = extraPayload.transaction || {};
      if (!tx.id) throw new Error('Thiếu ID giao dịch');
      const row = toDbTx(tx, currentUser.id);
      const { error } = await client.from('transactions').upsert(row, { onConflict: 'user_id,id' });
      if (error) throw error;
      return await fetchSnapshot();
    }

    if (action === 'deleteTransaction') {
      const id = extraPayload.id || (extraPayload.transaction && extraPayload.transaction.id);
      if (!id) throw new Error('Thiếu ID giao dịch');
      const { error } = await client.from('transactions').delete().eq('user_id', currentUser.id).eq('id', String(id));
      if (error) throw error;
      return await fetchSnapshot();
    }

    if (action === 'clearTransactions') {
      const { error } = await client.from('transactions').delete().eq('user_id', currentUser.id);
      if (error) throw error;
      return await fetchSnapshot();
    }

    if (action === 'clearAllData') {
      await client.from('transactions').delete().eq('user_id', currentUser.id);
      await client.from('user_profiles').upsert({ user_id: currentUser.id, settings: {} }, { onConflict: 'user_id' });
      return await fetchSnapshot();
    }

    if (action === 'seedDemoData') {
      const { txs, demoSettings } = buildDemoPayload(currentUser.id);
      await client.from('transactions').delete().eq('user_id', currentUser.id);
      const { error: txErr } = await client.from('transactions').insert(txs);
      if (txErr) throw txErr;
      await mergeSettings(demoSettings);
      return await fetchSnapshot();
    }

    if (action === 'updateSettings') {
      await mergeSettings(extraPayload.settings || extraPayload || {});
      return await fetchSnapshot();
    }

    if (action === 'updateAssets') {
      await mergeSettings({ assets: extraPayload.assets || [] });
      return await fetchSnapshot();
    }

    if (action === 'updateCategories') {
      await mergeSettings({
        expenseCategories: extraPayload.expenseCategories,
        incomeCategories: extraPayload.incomeCategories
      });
      return await fetchSnapshot();
    }

    if (action === 'updateBudgets') {
      await mergeSettings({ categoryBudgets: extraPayload.categoryBudgets || {} });
      return await fetchSnapshot();
    }

    if (action === 'updateRecurring') {
      await mergeSettings({ recurringTemplates: extraPayload.recurringTemplates || [] });
      return await fetchSnapshot();
    }

    throw new Error(`Tính năng "${action}" chỉ hỗ trợ trên Google Apps Script (bản Supabase độc lập không cần thao tác này).`);
  }

  function clearLocalAppData() {
    try {
      const shouldClear = (k) => !!k && (k.startsWith('qltc_') || k.startsWith('tc_') || k.startsWith('tai_chinh_') || k === 'appState');
      const wipeStore = (store) => {
        if (!store) return;
        const keys = [];
        for (let i = 0; i < store.length; i++) {
          const k = store.key(i);
          if (shouldClear(k)) keys.push(k);
        }
        keys.forEach((k) => { try { store.removeItem(k); } catch (_) {} });
      };
      wipeStore(window.localStorage);
      wipeStore(window.sessionStorage);
    } catch (_) {}
  }

  function ensureAccountIsolation(user) {
    if (!user || !user.id) return;
    try {
      const lastUid = localStorage.getItem('qltc_last_uid') || '';
      if (lastUid && lastUid !== user.id) {
        clearLocalAppData();
      }
      localStorage.setItem('qltc_last_uid', user.id);
    } catch (_) {}
  }

  async function init() {
    injectAuthUI();
    const { data } = await client.auth.getSession();
    currentUser = data && data.session ? data.session.user : null;
    if (currentUser) ensureAccountIsolation(currentUser);
    authReady = true;
    updateAuthUI();

    renderOfflinePill();
    if (currentUser) {
      startRealtime();
      flushOfflineQueue(false);
      if (typeof window.fetchGasSnapshot === 'function') {
        window.fetchGasSnapshot(false, false);
      }
    }

    client.auth.onAuthStateChange((_event, session) => {
      const prevId = currentUser ? currentUser.id : null;
      currentUser = session ? session.user : null;
      if (currentUser) ensureAccountIsolation(currentUser);
      updateAuthUI();
      if (currentUser && currentUser.id !== prevId) {
        startRealtime();
        flushOfflineQueue(true);
        if (typeof window.fetchGasSnapshot === 'function') {
          window.fetchGasSnapshot(true, false);
        }
      }
    });
  }

  window.SUPABASE_ADAPTER = {
    enabled: true,
    isReady: () => authReady,
    getUser: () => currentUser,
    getClient: () => client,
    fetchSnapshot,
    handleAction
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
