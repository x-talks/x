// @ts-check
/**
 * Rubric banner photos
 */
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, open } = require('./helpers');

const BANNER = {
  tech: /solvay-1927_hu_.*\.webp$/,
  philosophy: /school-of-athens_hu_.*\.webp$/,
};

test.describe('Rubric banner', () => {
  for (const [mode, file] of Object.entries(BANNER)) {
    test(`${mode}: shows its photo, fully loaded and decorative`, async ({ page }) => {
      await open(page, LANGS.en, { mode });
      const visible = page.locator('#rubric-banner img:visible');
      await expect(visible).toHaveCount(1);
      expect(await visible.getAttribute('src')).toMatch(file);
      await expect(page.locator('#rubric-banner')).toHaveAttribute('aria-hidden', 'true');
      await expect(visible).toHaveAttribute('alt', '');
      await expect.poll(() => visible.evaluate(img => /** @type {HTMLImageElement} */ (img).complete && /** @type {HTMLImageElement} */ (img).naturalWidth)).toBeGreaterThan(0);
    });
  }

  for (const mode of ['art', 'about']) {
    test(`${mode}: no banner`, async ({ page }) => {
      await open(page, LANGS.en, { mode });
      await expect(page.locator('#rubric-banner')).toBeHidden();
    });
  }

  test('banner follows the rubric switch and only the active photo is downloaded', async ({ page }) => {
    const photos = [];
    page.on('request', r => { if (r.url().endsWith('.webp') && r.url().includes('_hu_')) photos.push(r.url()); });
    await open(page, LANGS.de, { mode: 'tech' });
    await page.waitForLoadState('load');
    await expect.poll(() => photos.filter(u => /solvay/.test(u)).length).toBe(1);
    expect(photos.filter(u => /athens/.test(u))).toHaveLength(0);

    await page.evaluate(() => switchMode('philosophy'));
    await expect(page.locator('#rubric-banner img:visible')).toHaveAttribute('src', BANNER.philosophy);
    await expect.poll(() => photos.filter(u => /athens/.test(u)).length).toBe(1);
  });

  test('photos are optimized: each is smaller than 400 KB', async ({ page, request }) => {
    await open(page, LANGS.en, { mode: 'tech' });
    const sources = await page.locator('#rubric-banner img').evaluateAll(imgs => imgs.map(i => /** @type {HTMLImageElement} */ (i).src));
    expect(sources).toHaveLength(2);
    for (const src of sources) {
      const res = await request.get(src);
      expect(res.status()).toBe(200);
      expect((await res.body()).length, src).toBeLessThan(400 * 1024);
    }
  });

  test('banner is only on the home page and stays inside the viewport on a phone', async ({ browser, page }) => {
    await open(page, LYRICS.en, { mode: 'tech' });
    await expect(page.locator('#rubric-banner')).toHaveCount(0);

    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const phone = await ctx.newPage();
    await open(phone, LANGS.tr, { mode: 'philosophy' });
    expect(await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    const box = await phone.locator('#rubric-banner').boundingBox();
    expect(box && box.height > 50 && box.height < 120).toBe(true);
    await ctx.close();
  });

  test('banner is grayscale in light and darker in dark mode', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech' });
    expect(await page.locator('#rubric-banner img:visible').evaluate(i => getComputedStyle(i).filter)).toContain('grayscale(1)');
    await page.evaluate(() => toggleDark());
    expect(await page.locator('#rubric-banner img:visible').evaluate(i => getComputedStyle(i).filter)).toContain('brightness');
  });
});
