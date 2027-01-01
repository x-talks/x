/* Password gate. A stop-gap in the browser: it keeps casual visitors out, it is NOT real protection
   (the pages and the repository stay readable). The page only carries the SHA-256 of the password. */
(function () {
  const root = document.documentElement;
  const hash = root.dataset.gate;
  const KEY = 'access';
  const stored = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  if (!hash || stored() === hash) return;

  root.classList.add('locked'); // hides the whole page before it is painted

  async function sha256(text) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('gate');
    const input = document.getElementById('gate-input');
    const error = document.getElementById('gate-error');
    input.focus();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (await sha256(input.value) === hash) {
        try { localStorage.setItem(KEY, hash); } catch (e) { /* private mode: asked again next time */ }
        root.classList.remove('locked');
        return;
      }
      error.hidden = false;
      input.value = '';
      input.focus();
    });
  });
})();
