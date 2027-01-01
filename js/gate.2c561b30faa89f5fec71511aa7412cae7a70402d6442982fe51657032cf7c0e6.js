/* Password gate. A stop-gap in the browser: it keeps casual visitors out, it is NOT real protection
   (the pages and the repository stay readable). The page only carries the SHA-256 of the password.
   The form sits below the intro, so it appears when the intro is over; until the password is right the
   page behind it stays visible but cannot be clicked, focused or read by assistive technology (inert). */
(function () {
  const root = document.documentElement;
  const hash = root.dataset.gate;
  const KEY = 'access';
  const stored = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  if (!hash || stored() === hash) return;

  root.classList.add('locked');

  async function sha256(text) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('gate');
    const input = document.getElementById('gate-input');
    const error = document.getElementById('gate-error');
    const page = Array.from(document.body.children).filter(el => !['gate', 'intro-container'].includes(el.id) && el.tagName !== 'SCRIPT');
    page.forEach(el => { el.inert = true; });

    const focusWhenFree = () => { if (!document.body.classList.contains('intro-active')) input.focus(); };
    const watcher = new MutationObserver(focusWhenFree);
    watcher.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    focusWhenFree();

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (await sha256(input.value) === hash) {
        try { localStorage.setItem(KEY, hash); } catch (e) { /* private mode: asked again next time */ }
        watcher.disconnect();
        page.forEach(el => { el.inert = false; });
        root.classList.remove('locked');
        return;
      }
      error.hidden = false;
      input.value = '';
      input.focus();
    });
  });
})();
