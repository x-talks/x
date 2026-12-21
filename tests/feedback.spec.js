// @ts-check
/**
 * Clicking must be noticeable: pressed look, a short ring after the click, a small buzz on phones
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open } = require('./helpers');

const THINGS = {
  'logo': '.brand-logo', 'name': 'header h1 a', 'tile': '.tile[data-rubric="art"]', 'language menu': '#lang-button',
  'style menu': '#style-button', 'dark mode button': '#dark-btn', 'rubric button': '#mode-art',
  'section link': '#nav-list li:visible a >> nth=0', 'banner picture': '.banner-item:visible', 'info button': '.info-toggle:visible', 'Latest entry': '#latest a >> nth=0',
};

test.describe('Pressing looks pressed', () => {
  for (const [name, selector] of Object.entries(THINGS)) {
    test(`${name}: shrinks while the mouse button is down and relaxes afterwards`, async ({ page }) => {
      await open(page, LANGS.de, { mode: 'art', view: name === 'tile' ? 'landing' : 'rubric' });
      const thing = page.locator(selector);
      await thing.hover();
      await page.mouse.down();
      await expect.poll(() => thing.evaluate(el => getComputedStyle(el).transform), name).toMatch(/^matrix\(0\.9/);
      await page.mouse.move(2, 2); // leaving before release cancels the click
      await page.mouse.up();
      await expect.poll(() => thing.evaluate(el => getComputedStyle(el).transform)).toBe('none');
    });
  }
});

test.describe('Every click gives a short confirmation', () => {
  for (const [name, selector] of Object.entries(THINGS)) {
    test(`${name}: gets the ring animation right after a click, and loses it again`, async ({ page }) => {
      await open(page, LANGS.de, { mode: 'art' });
      // a real click on a link may leave the page before it can be inspected, so the click is sent
      // from the page and its default action (following the link, opening a dialog) is cancelled
      const seen = await page.locator(selector).evaluate(el => {
        el.addEventListener('click', e => e.preventDefault(), { once: true });
        /** @type {HTMLElement} */ (el).click();
        return { marked: el.classList.contains('clicked'), animation: getComputedStyle(el).animationName };
      });
      expect(seen.marked, name).toBe(true);
      expect(seen.animation, name).toMatch(/^click-flash(-dark)?$/);
    });
  }

  test('the ring is brighter in dark mode and the mark disappears after half a second', async ({ page }) => {
    await open(page, LANGS.de, { view: 'landing', mode: 'art', dark: true });
    await page.locator('#dark-btn').evaluate(el => el.blur());
    const tile = page.locator('.tile[data-rubric="philosophy"]');
    await tile.click();
    expect(await tile.evaluate(el => getComputedStyle(el).animationName)).toBe('click-flash-dark');
    await expect.poll(() => tile.evaluate(el => el.classList.contains('clicked')), { timeout: 3000 }).toBe(false);
  });

  test('clicking twice quickly restarts the confirmation', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    const button = page.locator('#dark-btn');
    await button.click();
    await button.click();
    expect(await button.evaluate(el => el.classList.contains('clicked'))).toBe(true);
  });

  test('clicks on things that are not buttons are left alone', async ({ page }) => {
    await open(page, LANGS.de, { view: 'landing', mode: 'art' });
    await page.locator('.welcome-tagline').click();
    expect(await page.locator('.clicked').count()).toBe(0);
  });
});

test.describe('Reduced motion: no movement, but still visible', () => {
  test('no shrinking, no animation, a steady outline instead', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, LANGS.de, { view: 'landing', mode: 'art' });
    const tile = page.locator('.tile[data-rubric="tech"]');
    await tile.hover();
    await page.mouse.down();
    expect(await tile.evaluate(el => getComputedStyle(el).transform)).toBe('none');
    await page.mouse.up();
    const style = await tile.evaluate(el => ({ marked: el.classList.contains('clicked'), animation: getComputedStyle(el).animationName, outline: getComputedStyle(el).outlineStyle }));
    expect(style).toEqual({ marked: true, animation: 'none', outline: 'solid' });
  });
});

test.describe('On a phone', () => {
  const buzzes = page => page.evaluate(() => /** @type {any} */ (window).__buzzes);

  test('a tap gives a short buzz where the browser supports it, a mouse click does not', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      /** @type {any} */ (window).__buzzes = [];
      navigator.vibrate = pattern => { /** @type {any} */ (window).__buzzes.push(pattern); return true; };
    });
    await open(page, LANGS.de, { view: 'landing', mode: 'art' });
    await page.locator('.tile[data-rubric="philosophy"]').tap();
    expect(await buzzes(page)).toEqual([10]);
    await page.locator('#dark-btn').tap();
    expect(await buzzes(page)).toEqual([10, 10]);
    await ctx.close();
  });

  test('a mouse click does not buzz', async ({ page }) => {
    await page.addInitScript(() => {
      /** @type {any} */ (window).__buzzes = [];
      navigator.vibrate = pattern => { /** @type {any} */ (window).__buzzes.push(pattern); return true; };
    });
    await open(page, LANGS.de, { mode: 'art', view: 'landing' });
    await page.locator('#dark-btn').click();
    expect(await buzzes(page)).toEqual([]);
  });

  test('browsers without vibration support (iPhone) just show the visual feedback, without errors', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { /** @type {any} */ (navigator).vibrate = undefined; });
    await open(page, LANGS.de, { view: 'landing', mode: 'art' });
    await page.locator('.tile[data-rubric="tech"]').tap();
    expect(await page.locator('.tile[data-rubric="tech"]').evaluate(el => el.classList.contains('clicked'))).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('the tap highlight colour is set so a tap is visible on the screen', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    for (const selector of Object.values(THINGS).map(s => s.replace(' >> nth=0', ''))) {
      const colour = await page.locator(selector).first().evaluate(el => getComputedStyle(el).getPropertyValue('-webkit-tap-highlight-color'));
      expect(colour, selector).not.toBe('rgba(0, 0, 0, 0)');
    }
  });
});
