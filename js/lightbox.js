/* ── Banner picture: click to see it at original size, click away to close ── */
(function () {
  const banner = document.getElementById('rubric-banner');
  const dialog = document.getElementById('banner-lightbox');
  if (!banner || !dialog) return;

  const image = dialog.querySelector('img');

  banner.addEventListener('click', event => {
    const item = event.target.closest('.banner-item');
    if (!item) return;
    image.alt = item.dataset.title;
    image.src = item.dataset.full; // the large file is only fetched now
    dialog.classList.remove('fit');
    dialog.showModal();
    dialog.querySelector('.lightbox-scroll').scrollTo(0, 0);
  });

  // original size <-> fit to screen
  image.addEventListener('click', () => dialog.classList.toggle('fit'));

  dialog.addEventListener('click', event => {
    const outside = event.target === dialog || event.target.classList.contains('lightbox-scroll');
    if (outside || event.target.closest('.lightbox-close')) dialog.close();
  });

  dialog.addEventListener('close', () => image.removeAttribute('src'));
})();
