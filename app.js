// Shared by all four pages. Only the two explicitly marked lists survive a reload.
window.studyUI = (() => {
  const svg = 'http://www.w3.org/2000/svg';
  function icon(name) {
    const node = document.createElementNS(svg, 'svg');
    const use = document.createElementNS(svg, 'use');
    node.setAttribute('class', 'icon');
    node.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', './icons/ui.svg#' + name);
    node.append(use);
    return node;
  }
  function markedList(key) {
    const name = 'hairdressing:' + key;
    let items = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(name));
      if (Array.isArray(saved)) items = new Set(saved);
    } catch { /* Use a temporary list in private browsing. */ }
    return {
      has: id => items.has(id),
      toggle(id) {
        if (items.has(id)) items.delete(id);
        else items.add(id);
        try {
          localStorage.setItem(name, JSON.stringify([...items]));
        } catch {
          notify('浏览器限制存储，标记仅在本页有效');
        }
        return items.has(id);
      }
    };
  }

  let noticeTimer;
  function notify(message) {
    let notice = document.querySelector('.toast');
    if (!notice) {
      notice = document.createElement('div');
      notice.setAttribute('role', 'status');
      notice.className = 'toast';
      document.body.append(notice);
    }
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 1700);
  }

  const top = document.querySelector('.back-top');
  const search = document.querySelector('input[type="search"]');
  const showTop = () => { top.hidden = scrollY < Math.max(640, innerHeight); };
  addEventListener('scroll', showTop, {passive:true});
  showTop();
  top.addEventListener('click', () => {
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    window.scrollTo({top:0, behavior});
    document.querySelector('.app-brand').focus({preventScroll:true});
  });
  if (search) document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey
        || event.target.matches('input,textarea,select,[contenteditable]')
        || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    search.focus();
    search.select();
  });

  const install = document.querySelector('[data-install]');
  const help = document.querySelector('#install-help');
  let prompt;
  install.hidden = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
  addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    prompt = event;
  });
  addEventListener('appinstalled', () => { install.hidden = true; });
  install.addEventListener('click', async () => {
    if (!prompt) return help.showModal();
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === 'accepted') install.hidden = true;
    } catch {
      help.showModal();
    } finally {
      prompt = undefined;
    }
  });
  for (const modal of document.querySelectorAll('dialog')) {
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (event.clientY < rect.top || event.clientY > rect.bottom ||
          event.clientX < rect.left || event.clientX > rect.right) modal.close();
    });
  }

  const status = document.querySelector('[data-offline-status]');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'})
      .then(registration => {
        if (!registration.active) {
          status.textContent = '缓存中';
          registration.installing?.addEventListener('statechange', event => {
            if (event.target.state === 'redundant' && !registration.active) {
              status.textContent = '联网阅读';
            }
          });
        }
        return navigator.serviceWorker.ready;
      })
      .then(() => {
        status.textContent = '可离线阅读';
        status.parentElement.classList.add('ready');
      })
      .catch(() => { status.textContent = '联网阅读'; });
  }
  return { icon, markedList, notify };
})();
