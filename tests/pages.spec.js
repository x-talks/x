// @ts-check
/**
 * Scenario tests — entry pages, navigation between pages, link/asset integrity, mobile
 */
const { test, expect } = require('@playwright/test');
const { BASE, ORIGIN, LANGS, LYRICS, open, watchErrors } = require('./helpers');

const SINGLE_PAGES = [LYRICS.de, LYRICS.en, LYRICS.tr, BASE + 'blog/the-architecture-of-the-everyday/'];
const LIST_PAGES = [BASE + 'blog/', BASE + 'podcast/', BASE + 'youtube/', BASE + 'sources/', BASE + 'lyrics/', BASE + 'en/lyrics/', BASE + 'tr/lyrics/'];

test.describe('Entry pages open from a direct link, whatever rubric was last used', () => {
  for (const mode of ['tech', 'philosophy', 'art', 'about']) {
    test(`lyrics page is readable with stored rubric "${mode}"`, async ({ page }) => {
      await open(page, LYRICS.de, { mode });
      await expect(page.locator('.entry-lyrics')).toBeVisible();
      await expect(page.locator('.entry-lyrics .entry-body')).toContainText('Ich habe dir verziehen');
    });

    test(`blog post is readable with stored rubric "${mode}"`, async ({ page }) => {
      await open(page, SINGLE_PAGES[3], { mode });
      await expect(page.locator('.entry')).toBeVisible();
    });
  }
});

test.describe('Navigating from an entry page', () => {
  test('clicking a rubric goes to the home page in that rubric', async ({ page }) => {
    await open(page, LYRICS.en, { mode: 'art' });
    await page.evaluate(() => selectMode('philosophy'));
    await page.waitForURL(LANGS.en);
    await expect(page.locator('#mode-philosophy')).toHaveClass(/active/);
    await expect(page.locator('#blog-section')).toBeVisible();
    await expect(page.locator('#lyrics-section')).toBeHidden();
  });

  test('clicking a nav section goes home and shows only that section', async ({ page }) => {
    await open(page, LYRICS.tr, { mode: 'art' });
    await page.evaluate(() => showCategory('music'));
    await page.waitForURL(url => url.toString().startsWith(LANGS.tr) && url.hash === '#music');
    await expect(page.locator('#music-section')).toBeVisible();
    await expect(page.locator('#lyrics-section')).toBeHidden();
    await expect(page.locator('#dance-section')).toBeHidden();
  });

  test('"All" from an entry page restores the full rubric', async ({ page }) => {
    await open(page, LYRICS.de, { mode: 'art' });
    await page.evaluate(() => showCategory('all'));
    await page.waitForURL(LANGS.de);
    for (const id of ['youtube', 'music', 'lyrics', 'dance']) await expect(page.locator(`#${id}-section`)).toBeVisible();
  });
});

test.describe('Integrity', () => {
  test('no JS errors or failed requests on home, entry and list pages', async ({ page }) => {
    const errors = watchErrors(page);
    for (const url of [...Object.values(LANGS), ...SINGLE_PAGES, ...LIST_PAGES]) {
      await page.goto(url, { waitUntil: 'load' });
    }
    expect(errors).toEqual([]);
  });

  test('every internal link, image, stylesheet and script resolves', async ({ page, request }) => {
    const seen = new Set();
    const broken = [];
    for (const url of [...Object.values(LANGS), ...SINGLE_PAGES, ...LIST_PAGES]) {
      await page.goto(url, { waitUntil: 'load' });
      const refs = await page.evaluate(() => [
        ...document.querySelectorAll('a[href]'), ...document.querySelectorAll('img[src], script[src]'),
        ...document.querySelectorAll('link[href]'),
      ].map(el => /** @type {any} */ (el).href || /** @type {any} */ (el).src));
      for (const ref of refs) {
        const u = new URL(ref);
        u.hash = '';
        const target = u.toString();
        if (u.origin !== ORIGIN || seen.has(target)) continue;
        seen.add(target);
        const status = (await request.get(target)).status();
        if (status !== 200) broken.push(`${status} ${target} (on ${url})`);
      }
    }
    expect(seen.size).toBeGreaterThan(15);
    expect(broken).toEqual([]);
  });

  test('entry pages carry a title and the right html lang', async ({ page }) => {
    for (const [url, lang] of [[LYRICS.de, 'de'], [LYRICS.en, 'en'], [LYRICS.tr, 'tr']]) {
      await open(page, url);
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang);
      expect(await page.title()).toContain('Master Blog');
    }
  });
});

test.describe('Mobile', () => {
  const sizes = [{ width: 320, height: 568 }, { width: 390, height: 844 }];
  for (const viewport of sizes) {
    for (const lang of Object.keys(LANGS)) {
      test(`${lang} at ${viewport.width}px: header, toggle and language switcher fit`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport });
        const page = await ctx.newPage();
        for (const mode of ['tech', 'art', 'about']) {
          await open(page, LANGS[lang], { mode });
          expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), mode).toBe(false);
        }
        await ctx.close();
      });
    }
  }

  test('hamburger menu opens on a phone and a nav item closes it', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await open(page, LANGS.de, { mode: 'art' });
    await page.evaluate(() => { document.getElementById('intro-container').style.display = 'none'; document.body.classList.remove('intro-active'); });
    await page.click('#nav-toggle');
    await expect(page.locator('#nav-list')).toBeVisible();
    await page.locator('#nav-list a', { hasText: 'Tanz' }).click();
    await expect(page.locator('#dance-section')).toBeVisible();
    await expect(page.locator('#lyrics-section')).toBeHidden();
    await expect(page.locator('#nav-list')).toBeHidden();
    await ctx.close();
  });
});
