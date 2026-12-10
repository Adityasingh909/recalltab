const GET_PAGE_CONTEXT = 'RECALLTAB_GET_PAGE_CONTEXT';
const SHOW_PAGE_TOAST = 'RECALLTAB_SHOW_PAGE_TOAST';

function getSelectedPageText() {
  const windowSelection = window.getSelection()?.toString()?.trim();
  if (windowSelection) {
    return windowSelection;
  }

  const active = document.activeElement;
  if (
    active &&
    (active.tagName === 'TEXTAREA' ||
      (active.tagName === 'INPUT' &&
        /^(text|search|url|tel|email)$/i.test(active.type || 'text')))
  ) {
    const start = active.selectionStart;
    const end = active.selectionEnd;
    if (typeof start === 'number' && typeof end === 'number' && end > start) {
      return active.value.slice(start, end).trim();
    }
  }

  return '';
}

function showInPageToast(message, variant = 'success') {
  try {
    const existing = document.getElementById('recalltab-toast-host');
    if (existing) existing.remove();

    const host = document.createElement('div');
    host.id = 'recalltab-toast-host';
    host.style.cssText =
      'position:fixed;bottom:20px;right:20px;z-index:2147483647;pointer-events:none;';

    const shadow = host.attachShadow({ mode: 'closed' });
    const pill = document.createElement('div');
    const accent = variant === 'info' ? '#F59E0B' : '#635BFF';

    pill.style.cssText = [
      'display:flex',
      'align-items:center',
      'gap:8px',
      'padding:10px 14px',
      'border-radius:10px',
      'background:#171717',
      'color:#FFFFFF',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'font-size:13px',
      'font-weight:500',
      'box-shadow:0 8px 24px rgba(0,0,0,0.22)',
      'border:1px solid rgba(255,255,255,0.12)',
      'opacity:0',
      'transform:translateY(8px)',
      'transition:opacity 180ms ease,transform 180ms ease',
    ].join(';');

    const dot = document.createElement('span');
    dot.style.cssText = `width:8px;height:8px;border-radius:9999px;background:${accent};flex-shrink:0;`;

    const text = document.createElement('span');
    text.textContent = message;

    pill.appendChild(dot);
    pill.appendChild(text);
    shadow.appendChild(pill);
    document.documentElement.appendChild(host);

    requestAnimationFrame(() => {
      pill.style.opacity = '1';
      pill.style.transform = 'translateY(0)';
    });

    setTimeout(() => {
      pill.style.opacity = '0';
      pill.style.transform = 'translateY(8px)';
      setTimeout(() => host.remove(), 220);
    }, 2400);
  } catch {
    // Ignore DOM errors on atypical documents.
  }
}

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message?.type) return false;

    if (message.type === GET_PAGE_CONTEXT) {
      sendResponse({
        selectedText: getSelectedPageText(),
        title: document.title || '',
        url: window.location.href || '',
      });
      return false;
    }

    if (message.type === SHOW_PAGE_TOAST) {
      showInPageToast(message.message || 'Saved to RecallTab', message.variant);
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });
}
