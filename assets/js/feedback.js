/* ── Click feedback: whatever can be clicked visibly reacts, and on phones also physically ── */
(function () {
  const CLICKABLE = [
    '.brand-link', '.tile', '.menu-button', '.menu-list a', '.menu-list button', '.mode-label', '#nav-list a',
    '#dark-btn', '.banner-item', '.lyrics-time', '.lyrics-toggle', '#latest summary', '#latest a', '.entry-title a', '.entry-link',
    'section h2 button', '.lightbox-close', '.info-toggle', '#skip-intro', '#gate button',
  ].join(',');

  document.addEventListener('click', event => {
    const target = event.target.closest(CLICKABLE);
    if (!target) return;
    target.classList.remove('clicked');
    void target.offsetWidth; // restart the animation when clicked again quickly
    target.classList.add('clicked');
    setTimeout(() => target.classList.remove('clicked'), 500);
    if (event.pointerType === 'touch' && navigator.vibrate) navigator.vibrate(10);
  }, true); // capture: also when another handler stops the event
})();
