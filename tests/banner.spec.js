// @ts-check
/**
 * Rubric banner pictures and the full-size lightbox
 */
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, open } = require('./helpers');

// pictures are fetched over a real network when the suite runs against the live site
test.describe.configure({ timeout: 45_000 });
const PICTURE_WAIT = { timeout: 20_000 };

const BANNERS = {
  tech:       { title: 'Solvay Conference, 1927',       natural: [3178, 2249] },
  philosophy: { title: 'Raphael, The School of Athens', natural: [3697, 2414] },
  art:        { title: 'Joan Miró, wall mosaic',        natural: [1493, 640] },
};
const item = page => page.locator('.banner-item:visible');

/** Share of the picture's height that is visible inside the cropped banner (1 = whole picture). */
const visibleShare = page => page.locator('.banner-item:visible img').evaluate(img => {
  const box = img.getBoundingClientRect();
  const el = /** @type {HTMLImageElement} */ (img);
  const scale = Math.max(box.width / el.naturalWidth, box.height / el.naturalHeight);
  return box.height / (el.naturalHeight * scale);
});

test.describe('Rubric banner', () => {
  for (const [mode, info] of Object.entries(BANNERS)) {
    test(`${mode}: shows its own picture as a labelled button`, async ({ page }) => {
      await open(page, LANGS.en, { mode, introSeen: true });
      await expect(item(page)).toHaveCount(1);
      await expect(item(page)).toHaveAttribute('aria-label', `Click to enlarge: ${info.title}`);
      await expect(page.locator('.banner-item:visible img')).toHaveAttribute('alt', '');
      await expect.poll(() => item(page).locator('img').evaluate(i => /** @type {HTMLImageElement} */ (i).complete && /** @type {HTMLImageElement} */ (i).naturalWidth), PICTURE_WAIT).toBeGreaterThan(0);
    });
  }

  test('about me has no banner', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'about', introSeen: true });
    await expect(page.locator('#rubric-banner')).toBeHidden();
  });

  test('banner follows the rubric switch', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech', introSeen: true });
    for (const [mode, info] of Object.entries(BANNERS)) {
      await page.evaluate(m => switchMode(m), mode);
      await expect(item(page)).toHaveCount(1);
      await expect(item(page)).toHaveAttribute('data-title', info.title);
    }
  });

  test('on desktop more of each picture is visible than the old thin strip (>= 40%)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.en, { mode: 'tech', introSeen: true });
    for (const mode of Object.keys(BANNERS)) {
      await page.evaluate(m => switchMode(m), mode);
      await expect.poll(() => visibleShare(page), mode).toBeGreaterThanOrEqual(0.4);
      const box = await item(page).boundingBox();
      expect(box && box.height).toBeGreaterThanOrEqual(300);
      expect(box && box.width / box.height).toBeLessThan(4);
    }
  });

  test('on a phone the banner stays compact and inside the viewport', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await open(page, LANGS.tr, { mode: 'art', introSeen: true });
    const box = await item(page).boundingBox();
    expect(box && box.height >= 160 && box.height <= 420).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await ctx.close();
  });

  test('pictures are grayscale in the banner (dark mode darker)', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    expect(await item(page).locator('img').evaluate(i => getComputedStyle(i).filter)).toContain('grayscale(1)');
    await page.evaluate(() => toggleDark());
    expect(await item(page).locator('img').evaluate(i => getComputedStyle(i).filter)).toContain('brightness');
  });

  test('hint is translated', async ({ page }) => {
    for (const [lang, text] of [['de', 'Zum Vergrößern klicken'], ['en', 'Click to enlarge'], ['tr', 'Büyütmek için tıkla']]) {
      await open(page, LANGS[lang], { mode: 'art', introSeen: true });
      await expect(item(page).locator('.banner-hint')).toContainText(text);
    }
  });

  test('banner pictures shown by default are small files; the big ones wait for a click', async ({ page, request }) => {
    const images = [];
    page.on('request', r => { if (r.url().endsWith('.webp')) images.push(r.url()); });
    await open(page, LANGS.en, { mode: 'philosophy', introSeen: true });
    await page.waitForLoadState('load');
    const full = String(await item(page).getAttribute('data-full'));
    const small = String(await item(page).locator('img').getAttribute('src'));
    expect(images.some(u => u.endsWith(small.split('/').pop() || ''))).toBe(true);
    expect(images.some(u => u.endsWith(full.split('/').pop() || ''))).toBe(false);
    expect((await (await request.get(new URL(small, page.url()).toString())).body()).length).toBeLessThan(400 * 1024);
  });

  test('banner and lightbox exist only on the home page', async ({ page }) => {
    await open(page, LYRICS.en, { mode: 'art', introSeen: true });
    await expect(page.locator('#rubric-banner')).toHaveCount(0);
    await expect(page.locator('#banner-lightbox')).toHaveCount(0);
    await expect(page.locator('script[src*="/js/lightbox."]')).toHaveCount(0);
  });
});

test.describe('Full-size lightbox', () => {
  const dialog = page => page.locator('#banner-lightbox');
  const shown = page => dialog(page).locator('img');

  test('click opens the picture at its original size', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech', introSeen: true });
    for (const [mode, info] of Object.entries(BANNERS)) {
      await page.evaluate(m => switchMode(m), mode);
      await item(page).click();
      await expect(dialog(page)).toHaveAttribute('open', '');
      await expect(shown(page)).toHaveAttribute('alt', info.title);
      await expect.poll(() => shown(page).evaluate(i => /** @type {HTMLImageElement} */ (i).naturalWidth), { message: mode, ...PICTURE_WAIT }).toBe(info.natural[0]);
      const box = await shown(page).boundingBox();
      expect(box && Math.round(box.width), `${mode} width`).toBe(info.natural[0]);
      expect(box && Math.round(box.height), `${mode} height`).toBe(info.natural[1]);
      await page.keyboard.press('Escape');
    }
  });

  test('the big file is only requested after the click', async ({ page }) => {
    const requested = [];
    page.on('request', r => { if (r.url().endsWith('.webp')) requested.push(r.url()); });
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    const full = String(await item(page).getAttribute('data-full'));
    await page.waitForLoadState('load');
    expect(requested.filter(u => u.endsWith(full.split('/').pop() || ''))).toHaveLength(0);
    await item(page).click();
    await expect.poll(() => requested.filter(u => u.endsWith(full.split('/').pop() || '')).length).toBe(1);
  });

  test('the picture keeps its colours in the lightbox', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).click();
    expect(await shown(page).evaluate(i => getComputedStyle(i).filter)).toBe('none');
  });

  test('clicking the picture toggles between original size and fit to screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.en, { mode: 'philosophy', introSeen: true });
    await item(page).click();
    await expect.poll(() => shown(page).evaluate(i => /** @type {HTMLImageElement} */ (i).complete), PICTURE_WAIT).toBe(true);
    await shown(page).click();
    await expect(dialog(page)).toHaveClass(/fit/);
    const fit = await shown(page).boundingBox();
    expect(fit && fit.width <= 1280 && fit.height <= 720).toBe(true);
    await shown(page).click();
    await expect(dialog(page)).not.toHaveClass(/fit/);
    await expect.poll(async () => (await shown(page).boundingBox())?.width, PICTURE_WAIT).toBeGreaterThan(3000); // layout follows the class change
  });

  test('can be clicked away: Escape, the close button, and the empty area around the picture', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    await item(page).click();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).not.toHaveAttribute('open', '');

    await item(page).click();
    await dialog(page).locator('.lightbox-close').click();
    await expect(dialog(page)).not.toHaveAttribute('open', '');

    await item(page).click();
    await shown(page).click(); // fit to screen leaves empty space above and below
    await page.mouse.click(640, 6);
    await expect(dialog(page)).not.toHaveAttribute('open', '');
  });

  test('closing returns focus to the picture and frees the big image', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(item(page)).toBeFocused();
    await expect(shown(page)).not.toHaveAttribute('src'); // the browser fires `close` asynchronously
  });

  test('the page behind does not scroll while the lightbox is open', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).click();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');
  });

  test('on a phone a large picture can be panned and the close button stays reachable', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await open(page, LANGS.de, { mode: 'philosophy', introSeen: true });
    await item(page).click();
    await expect.poll(() => shown(page).evaluate(i => /** @type {HTMLImageElement} */ (i).complete), PICTURE_WAIT).toBe(true);
    expect(await page.locator('.lightbox-scroll').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(page.locator('.lightbox-close')).toBeInViewport();
    await page.locator('.lightbox-close').click();
    await expect(dialog(page)).not.toHaveAttribute('open', '');
    await ctx.close();
  });
});
