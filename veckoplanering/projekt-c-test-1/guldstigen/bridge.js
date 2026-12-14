// One message channel and independent pending requests per embedded instance.
export function connectBridge(onSnapshot) {
  let seq = 0;
  const channel = 'guldstigen-v1',
    pending = new Map();
  const post = (type, detail = {}) => parent.postMessage({
    channel,
    type,
    ...detail
  }, location.origin);
  function request(operation, fields) {
    return new Promise((resolve, reject) => {
      const id = ++seq,
        timer = setTimeout(() => {
          pending.delete(id);
          reject(Error('Inget svar från Veckovyn. Hämta listan igen innan du försöker på nytt.'));
        }, 85000);
      pending.set(id, {
        resolve,
        reject,
        timer
      });
      post('change', {
        id,
        operation,
        ...fields
      });
    });
  }
  window.addEventListener('message', e => {
    const m = e.data;
    if (e.origin !== location.origin || e.source !== parent || m?.channel !== channel) return;
    if (m.type === 'snapshot') onSnapshot(m);
    if (m.type === 'result') {
      const p = pending.get(m.id);
      if (!p) return;
      clearTimeout(p.timer);
      pending.delete(m.id);
      if (m.error) p.reject(Error(m.error));else p.resolve(m.value);
    }
  });
  // Let Veckovyn own scrolling once the frame fits the complete list.
  const main = document.querySelector('main');
  const root = document.documentElement;
  main.style.display = 'flow-root'; // include first/last child margins
  let lastHeight = 0;
  function reportHeight() {
    const height = Math.ceil(Math.max(main.getBoundingClientRect().height, main.scrollHeight)) + 2;
    const available = root.clientHeight;
    if (!available || height <= 2) {
      lastHeight = 0;
      return;
    }
    // Keep a scrollable fallback if the host cannot resize the frame.
    const overflow = available >= height - 2 ? 'hidden' : 'auto';
    if (root.style.overflowY !== overflow) root.style.overflowY = overflow;
    if (height !== lastHeight) {
      lastHeight = height;
      post('height', { height });
    }
  }
  new ResizeObserver(reportHeight).observe(main);
  window.addEventListener('resize', reportHeight);
  window.addEventListener('pageshow', reportHeight);
  post('ready');
  reportHeight();
  return request;
}
