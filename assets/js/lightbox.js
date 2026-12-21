/* ── Banner picture: click to see it fitted to the whole screen, click anywhere to close ── */
(function () {
  const banner = document.getElementById('rubric-banner');
  const dialog = document.getElementById('banner-lightbox');
  if (!banner || !dialog) return;

  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('.lightbox-caption');

  banner.addEventListener('click', event => {
    const item = event.target.closest('.banner-item');
    if (!item) return;
    image.alt = item.dataset.title;
    caption.querySelector('strong').textContent = item.dataset.title;
    caption.querySelector('span').textContent = item.dataset.text;
    image.src = item.dataset.full; // the large, sharp file is only fetched now
    dialog.showModal();
  });

  dialog.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => image.removeAttribute('src'));
})();
