/**
 * TC UI Dialogs & Undo Toast (v76)
 * Provides sleek, theme-aware in-app modals & 5-second Undo toasts
 * to replace jarring native browser alert/confirm dialogs.
 */
(function () {
  const STYLE_ID = 'tc-ui-dialogs-style';
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
      .tc-dlg-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10050;
        background: rgba(2, 6, 23, 0.62);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        animation: tcFadeIn 0.14s ease-out;
      }
      .tc-dlg-card {
        width: 100%;
        max-width: 360px;
        border-radius: 18px;
        padding: 18px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.28);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
        font-family: Inter, system-ui, -apple-system, sans-serif;
      }
      html:not(.dark) .tc-dlg-card {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.18);
      }
      .tc-dlg-title {
        font-size: 15px;
        font-weight: 800;
        margin-bottom: 6px;
      }
      .tc-dlg-msg {
        font-size: 13px;
        line-height: 1.5;
        opacity: 0.9;
        white-space: pre-line;
      }
      .tc-dlg-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 16px;
      }
      .tc-dlg-btn {
        border: 0;
        border-radius: 11px;
        padding: 9px 14px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .tc-dlg-cancel {
        background: rgba(148, 163, 184, 0.2);
        color: inherit;
      }
      .tc-dlg-ok {
        background: #0f766e;
        color: #ffffff;
      }
      .tc-dlg-danger {
        background: #e11d48;
        color: #ffffff;
      }
      #tc-undo-toast-wrap {
        position: fixed;
        left: 50%;
        transform: translateX(-50%);
        bottom: calc(92px + env(safe-area-inset-bottom, 0px));
        z-index: 10040;
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: min(calc(100vw - 24px), 380px);
        pointer-events: none;
      }
      .tc-undo-toast {
        pointer-events: auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 11px 14px;
        border-radius: 14px;
        font-size: 13px;
        font-weight: 600;
        color: #f8fafc;
        background: #0f172a;
        border: 1px solid rgba(148, 163, 184, 0.35);
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.38);
      }
      .tc-undo-toast[data-variant="success"] { background: #065f46; border-color: #10b981; }
      .tc-undo-toast[data-variant="error"]   { background: #881337; border-color: #f43f5e; }
      .tc-undo-toast[data-variant="warn"]    { background: #78350f; border-color: #f59e0b; }
      .tc-undo-btn {
        border: 0;
        border-radius: 9px;
        padding: 6px 10px;
        background: #fef08a;
        color: #111827;
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      @keyframes tcFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
    `;
    document.head.appendChild(st);
  }

  function tcConfirm(message, opts = {}) {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'tc-dlg-backdrop';
      const title = opts.title || 'Xác nhận thao tác';
      const okText = opts.okText || 'Đồng ý';
      const cancelText = opts.cancelText || 'Hủy';
      const danger = opts.danger !== false;

      const card = document.createElement('div');
      card.className = 'tc-dlg-card';
      card.innerHTML = `
        <div class="tc-dlg-title"></div>
        <div class="tc-dlg-msg"></div>
        <div class="tc-dlg-actions">
          <button type="button" class="tc-dlg-btn tc-dlg-cancel"></button>
          <button type="button" class="tc-dlg-btn ${danger ? 'tc-dlg-danger' : 'tc-dlg-ok'}"></button>
        </div>
      `;
      card.querySelector('.tc-dlg-title').textContent = title;
      card.querySelector('.tc-dlg-msg').textContent = String(message || '');
      const btnCancel = card.querySelector('.tc-dlg-cancel');
      const btnOk = card.querySelector(danger ? '.tc-dlg-danger' : '.tc-dlg-ok');
      btnCancel.textContent = cancelText;
      btnOk.textContent = okText;

      const cleanup = (val) => {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') cleanup(false);
        else if (e.key === 'Enter') cleanup(true);
      };

      btnCancel.addEventListener('click', () => cleanup(false));
      btnOk.addEventListener('click', () => cleanup(true));
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(false);
      });
      document.addEventListener('keydown', onKey);

      backdrop.appendChild(card);
      document.body.appendChild(backdrop);
      btnOk.focus();
    });
  }

  function tcAlert(message, title = 'Thông báo') {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'tc-dlg-backdrop';
      const card = document.createElement('div');
      card.className = 'tc-dlg-card';
      card.innerHTML = `
        <div class="tc-dlg-title"></div>
        <div class="tc-dlg-msg"></div>
        <div class="tc-dlg-actions">
          <button type="button" class="tc-dlg-btn tc-dlg-ok">Đã hiểu</button>
        </div>
      `;
      card.querySelector('.tc-dlg-title').textContent = title;
      card.querySelector('.tc-dlg-msg').textContent = String(message || '');
      const btnOk = card.querySelector('.tc-dlg-ok');
      const cleanup = () => {
        document.removeEventListener('keydown', onKey);
        backdrop.remove();
        resolve();
      };
      const onKey = (e) => {
        if (e.key === 'Escape' || e.key === 'Enter') cleanup();
      };
      btnOk.addEventListener('click', cleanup);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup();
      });
      document.addEventListener('keydown', onKey);
      backdrop.appendChild(card);
      document.body.appendChild(backdrop);
      btnOk.focus();
    });
  }

  function tcToast(message, variant = 'info', actionLabel = '', onAction = null, durationMs = 5000) {
    let wrap = document.getElementById('tc-undo-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'tc-undo-toast-wrap';
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    toast.className = 'tc-undo-toast';
    toast.setAttribute('data-variant', variant);
    const span = document.createElement('span');
    span.textContent = String(message || '');
    toast.appendChild(span);

    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      toast.remove();
    };

    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tc-undo-btn';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        dismiss();
        try { onAction(); } catch (err) { console.error('[tcToast action]', err); }
      });
      toast.appendChild(btn);
    }

    wrap.appendChild(toast);
    timer = setTimeout(dismiss, durationMs);
    return dismiss;
  }

  window.tcConfirm = tcConfirm;
  window.tcAlert = tcAlert;
  window.tcToast = tcToast;
})();
