// @ts-check
/**
 * The logo and the name "mr.sgsz" lead to the home page
 */
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS, open, switchLanguage } = require('./helpers');

const LINKS = ['header .brand-logo', 'header h1 a'];

test.describe('Logo and name are links to the home page', () => {
  for (const [lang, label] of [['de', 'Startseite'], ['en', 'Home page'], ['tr', 'Ana sayfa']]) {
    test(`${lang}: both are real links to this language's home page, the logo has a translated name`, async ({ page }) => {
      await open(page, LYRICS[lang], { introSeen: true });
      for (const selector of LINKS) await expect(page.locator(selector)).toHaveAttribute('href', new URL(LANGS[lang]).pathname);
      await expect(page.locator('header .brand-logo')).toHaveAttribute('aria-label', label);
      await expect(page.locator('header h1 a')).toHaveText('mr.sgsz');
    });
  }

  test('they look clickable and are big enough to hit on a phone', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true });
    const page = await ctx.newPage();
    await open(page, LANGS.de, { introSeen: true });
    for (const selector of LINKS) {
      expect(await page.locator(selector).evaluate(el => getComputedStyle(el).cursor)).toBe('pointer');
      // fonts and images can still shift the layout a moment after load, so wait for it to settle
      await expect.poll(async () => {
        const box = await page.locator(selector).boundingBox();
        return !!box && box.width >= 32 && box.height >= 24 && box.x >= 0 && box.x + box.width <= 320;
      }, { message: selector }).toBe(true);
    }
    await ctx.close();
  });

  test('both can be reached and used with the keyboard', async ({ page }) => {
    await open(page, LYRICS.en, { introSeen: true });
    await page.locator('header .brand-logo').focus();
    await expect(page.locator('header .brand-logo')).toBeFocused();
    expect(await page.locator('header .brand-logo').evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
    await page.keyboard.press('Tab');
    await expect(page.locator('header h1 a')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL(LANGS.en);
  });
});

test.describe('Going home', () => {
  for (const selector of LINKS) {
    test(`from an entry page, ${selector} opens the start page (no intro replay) and remembers the entry's rubric`, async ({ page }) => {
      await open(page, BASE + 'youtube/ah-be-gulum/', { mode: 'tech' });
      await page.locator(selector).click();
      await page.waitForURL(LANGS.de);
      await expect(page.locator('.tile')).toHaveCount(4);
      await expect(page.locator('#mode-toggle')).toBeHidden(); // the start page shows only heading and tiles
      await expect(page.locator('#lyrics-section')).toBeHidden();
      await expect(page.locator('#intro-container')).toBeHidden();
      await expect(page.locator('.tile[data-rubric="art"]')).toHaveClass(/active/); // the rubric of the entry
    });
  }

  test('from a list page and from every language it stays in that language', async ({ page }) => {
    await open(page, BASE + 'blog/', { introSeen: true });
    await page.locator('header h1 a').click();
    await page.waitForURL(LANGS.de);
    await switchLanguage(page, 'tr');
    await page.locator('header .brand-logo').click();
    await page.waitForURL(LANGS.tr);
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  });

  for (const selector of LINKS) {
    test(`on the home page, ${selector} goes back to the start page (heading and tiles only) without reloading`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await open(page, LANGS.de, { mode: 'art' });
      await page.evaluate(() => { /** @type {any} */ (window).__sameDocument = true; });
      await expect(page.locator('#lyrics-section')).toBeVisible(); // a rubric is open
      await page.evaluate(() => showCategory('dance'));
      await page.evaluate(() => scrollTo(0, 400));
      await page.locator(selector).click();
      await expect(page.locator('.welcome-tagline')).toBeVisible();
      await expect(page.locator('.tile')).toHaveCount(4);
      for (const hidden of ['#mode-toggle', '#nav-list', '#latest', '#rubric-banner', '#youtube-section', '#lyrics-section', '#dance-section']) {
        await expect(page.locator(hidden), hidden).toBeHidden();
      }
      await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
      expect(await page.evaluate(() => /** @type {any} */ (window).__sameDocument)).toBe(true); // the page was not reloaded
      expect(page.url()).toBe(LANGS.de);
    });
  }

  test('a section address (#youtube) is cleaned when going to the start page', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('mode', 'art'); sessionStorage.setItem('intro-seen', '1'); });
    await page.goto(LANGS.de + '#youtube', { waitUntil: 'load' });
    await expect(page.locator('#youtube-section')).toBeVisible();
    await expect(page.locator('#lyrics-section')).toBeHidden();
    await page.locator('header h1 a').click();
    await expect(page.locator('.tile').first()).toBeVisible();
    await expect(page.locator('#youtube-section')).toBeHidden();
    expect(page.url()).toBe(LANGS.de);
  });

  test('works with every style and in dark mode', async ({ page }) => {
    await open(page, LANGS.en, { introSeen: true, dark: true });
    for (const style of ['swiss', 'magazine', 'editorial']) {
      await page.evaluate(s => setTheme(s), style);
      await expect(page.locator('header .brand-logo img')).toBeVisible();
      await expect(page.locator('header h1 a')).toBeVisible();
      await page.locator('header h1 a').click();
      expect(page.url()).toBe(LANGS.en);
    }
  });
});
