/* ── Banner picture: click to see it fitted to the whole screen, click anywhere to close ── */
(function () {
  const banner = document.getElementById('rubric-banner');
  const dialog = document.getElementById('banner-lightbox');
  if (!banner || !dialog) return;

  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('.lightbox-caption');

  // The "i" button shows or hides a description; a second click hides it again
  function toggleInfo(button, target) {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    target.hidden = !open;
  }

  banner.addEventListener('click', event => {
    const info = event.target.closest('.info-toggle');
    if (info) { toggleInfo(info, document.getElementById(info.getAttribute('aria-controls'))); return; }
    const item = event.target.closest('.banner-item');
    if (!item) return;
    image.alt = item.dataset.title;
    caption.querySelector('strong').textContent = item.dataset.title;
    caption.querySelector('span').textContent = item.dataset.text;
    toggleInfoOff();
    image.src = item.dataset.full; // the large, sharp file is only fetched now
    dialog.showModal();
  });

  const lightboxInfo = dialog.querySelector('.lightbox-info');
  function toggleInfoOff() { lightboxInfo.setAttribute('aria-expanded', 'false'); caption.hidden = true; }

  dialog.addEventListener('click', event => {
    if (event.target.closest('.lightbox-info')) { toggleInfo(lightboxInfo, caption); return; } // does not close
    dialog.close();
  });
  dialog.addEventListener('close', () => image.removeAttribute('src'));
})();
