(() => {
  const installButtons = document.querySelectorAll('[data-install]');
  const offlineStatus = document.querySelector('[data-offline-status]');
  const installHelp = document.querySelector('#install-help');
  let installPrompt;

  function hideInstall() {
    for (const button of installButtons) button.hidden = true;
  }

  if (!matchMedia('(display-mode: standalone)').matches && !navigator.standalone) {
    for (const button of installButtons) button.hidden = false;
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener('appinstalled', hideInstall);

  for (const button of installButtons) {
    button.addEventListener('click', async () => {
      if (!installPrompt) {
        if (!installHelp.open) installHelp.showModal();
        return;
      }
      try {
        await installPrompt.prompt();
        const result = await installPrompt.userChoice;
        if (result.outcome === 'accepted') hideInstall();
      } catch {
        if (!installHelp.open) installHelp.showModal();
      } finally {
        installPrompt = undefined;
      }
    });
  }

  if (!('serviceWorker' in navigator) || !offlineStatus) return;
  navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'})
    .then(registration => {
      if (!registration.active) {
        offlineStatus.textContent = '缓存离线资料中';
        registration.installing?.addEventListener('statechange', event => {
          if (event.target.state === 'redundant' && !registration.active) {
            offlineStatus.textContent = '联网阅读';
          }
        });
      }
      return navigator.serviceWorker.ready;
    })
    .then(() => { offlineStatus.textContent = '可离线阅读'; })
    .catch(() => { offlineStatus.textContent = '联网阅读'; });
})();
