// @ts-check
/**
 * Cache busting: a browser may keep files for 10 minutes (GitHub Pages sends max-age=600),
 * so a changed CSS/JS file must get a new URL - otherwise a new page can run with old scripts.
 */
const crypto = require('crypto');
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS } = require('./helpers');

const PAGES = [LANGS.de, LANGS.en, LANGS.tr, LYRICS.de, LYRICS.tr];

/** @param {import('@playwright/test').Page} page */
const assetUrls = page => page.evaluate(() => [
  ...[...document.querySelectorAll('link[rel="stylesheet"]')].map(l => /** @type {HTMLLinkElement} */ (l).href),
  ...[...document.scripts].map(s => s.src).filter(src => src.startsWith(location.origin)), // not YouTube's own API script
]);

test.describe('CSS and JS file names change with their content', () => {
  test('every stylesheet and script of every page type is fingerprinted and has an integrity hash', async ({ page }) => {
    for (const url of PAGES) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const urls = await assetUrls(page);
      expect(urls.length, url).toBeGreaterThanOrEqual(3);
      for (const asset of urls) expect(asset, url).toMatch(/\.[0-9a-f]{64}\.(css|js)$/);
      const tags = await page.locator('link[rel="stylesheet"], script[src]').evaluateAll(els =>
        els.filter(e => (e.getAttribute('href') || e.getAttribute('src') || '').startsWith('/x/')).map(e => e.getAttribute('integrity')));
      expect(tags.length, url).toBeGreaterThanOrEqual(3);
      for (const integrity of tags) expect(integrity).toMatch(/^sha256-/);
    }
  });

  test('the hash in each file name really is the hash of the file content', async ({ page, request }) => {
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    for (const asset of await assetUrls(page)) {
      const body = await (await request.get(asset)).body();
      const hash = crypto.createHash('sha256').update(body).digest('hex');
      expect(asset).toContain(`.${hash}.`);
    }
  });

  test('the old fixed file names no longer exist, so nothing can load a stale copy', async ({ request }) => {
    for (const old of ['css/style.css', 'js/script.js', 'js/modes.js', 'js/lightbox.js', 'js/lyrics-sync.js']) {
      expect((await request.get(BASE + old)).status(), old).toBe(404);
    }
  });

  test('every page type loads without errors with the fingerprinted files', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const url of PAGES) await page.goto(url, { waitUntil: 'load' });
    expect(errors).toEqual([]);
  });

  test('the home page works end to end with the hashed files (rubrics, banner, lightbox)', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('mode', 'art'); sessionStorage.setItem('intro-seen', '1'); sessionStorage.setItem('view', 'rubric'); });
    await page.goto(LANGS.en, { waitUntil: 'load' });
    await expect(page.locator('.banner-item:visible')).toHaveCount(1);
    await page.locator('.banner-item:visible').click();
    await expect(page.locator('#banner-lightbox')).toHaveAttribute('open', '');
  });
});
