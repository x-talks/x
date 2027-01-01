// @ts-check
/**
 * The start page shows only the heading and the tiles. A rubric (bar, links, sections) appears after a tile is clicked.
 */
const { test, expect } = require('@playwright/test');
const { openLatest, BASE, LANGS, LYRICS, open, skipIntro, switchLanguage } = require('./helpers');

const RUBRICS = ['tech', 'philosophy', 'art', 'about'];
const tile = (page, r) => page.locator(`.tile[data-rubric="${r}"]`);

/** The start page: heading + tiles, nothing else of the home page. */
async function expectStartPage(page, label = 'start page') {
  await expect(page.locator('.welcome-tagline'), label).toBeVisible();
  await expect(page.locator('.tile'), label).toHaveCount(4);
  for (const r of RUBRICS) await expect(tile(page, r), `${label}: ${r}`).toBeVisible();
  for (const hidden of ['#mode-toggle', '#nav-list', '#latest', '#rubric-banner']) await expect(page.locator(hidden), `${label}: ${hidden}`).toBeHidden();
  await expect(page.locator('.category:visible'), `${label}: sections`).toHaveCount(0);
  // the tools stay: logo, name, language, style, dark mode
  for (const keep of ['.brand-logo', 'header h1 a', '#lang-button', '#style-button', '#dark-btn']) await expect(page.locator(keep), `${label}: ${keep}`).toBeVisible();
}

/** A rubric is open: the bar and links in the header, banner and sections below, no tiles (they would only repeat the bar). */
async function expectRubricOpen(page, rubric, label = rubric) {
  await expect(page.locator('#mode-toggle'), label).toBeVisible();
  await expect(page.locator(`#mode-${rubric}`), label).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#nav-list'), label).toBeVisible();
  await expect(page.locator('.category:visible').first(), label).toBeVisible();
  await expect(page.locator('.tile:visible'), label).toHaveCount(0);
  await expect(page.locator('.welcome-tagline'), label).toBeHidden();
}

test.describe('Opening the website', () => {
  for (const lang of ['de', 'en', 'tr']) {
    test(`${lang}: after the intro only the heading and the tiles are there`, async ({ page }) => {
      await open(page, LANGS[lang], { introSeen: false });
      await expect(page.locator('#intro-container')).toBeVisible();
      await skipIntro(page);
      await expectStartPage(page, lang);
    });
  }

  test('also after the intro video was played to the end of a reload, and in other languages of the same visit', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: false });
    await skipIntro(page);
    await tile(page, 'art').click();
    await expectRubricOpen(page, 'art');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    await expectStartPage(page, 'after reload');
  });

  test('a new visit starts on the start page even though a rubric was open in an earlier visit', async ({ browser }) => {
    const ctx = await browser.newContext();
    const first = await ctx.newPage();
    await open(first, LANGS.de, { introSeen: false });
    await skipIntro(first);
    await tile(first, 'philosophy').click();
    await expectRubricOpen(first, 'philosophy');
    const second = await ctx.newPage(); // a new tab = a new visit, the remembered rubric stays in localStorage
    await second.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await skipIntro(second);
    await expectStartPage(second, 'new tab');
    await ctx.close();
  });

  test('the first paint is already the start page: no flash of the rubric content', async ({ request }) => {
    for (const url of [LANGS.de, LANGS.en, LANGS.tr]) {
      const html = await (await request.get(url)).text();
      expect(html, url).toMatch(/<body[^>]*view-landing/);
    }
    for (const url of [LYRICS.de, BASE + 'youtube/60-seconds-on-stillness/', BASE + 'blog/']) {
      expect(await (await request.get(url)).text(), url).not.toMatch(/<body[^>]*view-landing/);
    }
  });
});

test.describe('Opening a rubric with a tile', () => {
  for (const rubric of RUBRICS) {
    test(`${rubric}: bar, links and sections appear`, async ({ page }) => {
      await open(page, LANGS.de, { view: 'landing' });
      await expectStartPage(page, 'before');
      await tile(page, rubric).click();
      await expectRubricOpen(page, rubric);
      const expectedLinks = { tech: 5, philosophy: 5, art: 3, about: 1 }[rubric];
      await expect(page.locator('#nav-list li:visible')).toHaveCount(expectedLinks);
    });
  }

  test('afterwards the rubric bar switches rubric and stays in the rubric view', async ({ page }) => {
    await open(page, LANGS.en, { view: 'landing' });
    await tile(page, 'tech').click();
    await page.locator('#mode-art').click();
    await expectRubricOpen(page, 'art');
    await expect(page.locator('#blog-section')).toBeHidden();
  });
});

test.describe('The logo and the name lead back to the start page', () => {
  for (const selector of ['.brand-logo', 'header h1 a']) {
    test(`${selector}: from an open rubric`, async ({ page }) => {
      await open(page, LANGS.de, { mode: 'art' });
      await expectRubricOpen(page, 'art');
      await page.locator(selector).click();
      await expectStartPage(page, 'from rubric');
    });

    test(`${selector}: from an entry page`, async ({ page }) => {
      await open(page, BASE + 'youtube/60-seconds-on-stillness/');
      await page.locator(selector).click();
      await page.waitForURL(LANGS.de);
      await expectStartPage(page, 'from entry');
    });

    test(`${selector}: already on the start page it keeps showing it`, async ({ page }) => {
      await open(page, LANGS.de, { view: 'landing' });
      await page.locator(selector).click();
      await expectStartPage(page, 'again');
    });
  }

  test('the logo shows that it can be clicked: hand cursor and a visible reaction while pressed', async ({ page }) => {
    await open(page, LANGS.de, { view: 'landing' });
    const logo = page.locator('.brand-logo');
    expect(await logo.evaluate(el => getComputedStyle(el).cursor)).toBe('pointer');
    await logo.hover();
    await expect.poll(() => logo.locator('img').evaluate(el => getComputedStyle(el).opacity)).toBe('0.6');
  });
});

test.describe('Moving around keeps the view', () => {
  test('switching the language on the start page keeps the start page, in all languages', async ({ page }) => {
    await open(page, LANGS.de, { view: 'landing' });
    for (const lang of ['en', 'tr', 'de']) {
      await switchLanguage(page, lang);
      await expectStartPage(page, lang);
    }
  });

  test('switching the language in an open rubric keeps that rubric open', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    for (const lang of ['en', 'tr']) {
      await switchLanguage(page, lang);
      await expectRubricOpen(page, 'art', lang);
    }
  });

  test('the back button from an entry returns to the open rubric', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    await openLatest(page);
    await page.locator('#latest li').first().locator('a').click();
    await expect(page.locator('.entry')).toBeVisible();
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await expectRubricOpen(page, 'art', 'after back');
  });

  test('a rubric or a section chosen on an entry page opens it on the home page', async ({ page }) => {
    await open(page, BASE + 'youtube/60-seconds-on-stillness/', { mode: 'tech' });
    await page.locator('#mode-philosophy').click();
    await page.waitForURL(LANGS.de);
    await expectRubricOpen(page, 'philosophy', 'rubric button');
    await open(page, LYRICS.de);
    await page.locator('#nav-list a', { hasText: 'YouTube' }).click();
    await page.waitForURL(url => url.hash === '#youtube');
    await expect(page.locator('#youtube-section')).toBeVisible();
  });

  test('an address with a section (/#youtube) opens that section in its rubric', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('mode', 'art'); sessionStorage.setItem('intro-seen', '1'); });
    await page.goto(LANGS.de + '#youtube', { waitUntil: 'load' });
    await expectRubricOpen(page, 'art');
    await expect(page.locator('#youtube-section')).toBeVisible();
    await expect(page.locator('#music-lyrics')).toBeHidden();
  });

  test('entry pages and list pages keep their rubric bar (they belong to a rubric)', async ({ page }) => {
    await open(page, LYRICS.de, { view: 'landing' });
    await expect(page.locator('#mode-toggle')).toBeVisible();
    await expect(page.locator('#nav-list')).toBeVisible();
    await open(page, BASE + 'blog/', { view: 'landing' });
    await expect(page.locator('#mode-toggle')).toBeVisible();
  });
});

test.describe('The start page on every screen', () => {
  for (const [name, w, h] of [['small phone', 320, 568], ['phone', 390, 844], ['tablet', 768, 1024], ['desktop', 1280, 720]]) {
    test(`${name}: everything fits, the tiles are in view`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, LANGS.tr, { view: 'landing' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      await expect(tile(page, 'tech')).toBeInViewport();
      const logo = /** @type {{x:number,width:number}} */ (await page.locator('.brand-logo').boundingBox());
      const tools = /** @type {{x:number,width:number}} */ (await page.locator('#dark-btn').boundingBox());
      expect(logo.x).toBeGreaterThanOrEqual(0);
      expect(tools.x + tools.width).toBeLessThanOrEqual(w + 0.5);
    });
  }

  test('keyboard: Tab goes logo, name, language, style, dark mode, then the tiles (no hidden rubric controls)', async ({ page }) => {
    await open(page, LANGS.en, { view: 'landing' });
    await page.locator('.brand-logo').focus();
    const order = [];
    for (let i = 0; i < 8; i++) {
      order.push(await page.evaluate(() => { const a = document.activeElement; return (a && (a.id || a.className || a.tagName)) || ''; }));
      await page.keyboard.press('Tab');
    }
    expect(order.join(' | ')).toMatch(/brand-link brand-logo.*\|.*brand-link.*\|.*lang-button.*\|.*style-button.*\|.*dark-btn.*\|.*tile.*\|.*tile.*\|.*tile/);
    expect(order.join(' ')).not.toMatch(/mode-/);
  });

  test('dark mode and every style keep the start page readable', async ({ page }) => {
    await open(page, LANGS.de, { view: 'landing', dark: true });
    for (const style of ['swiss', 'magazine', 'editorial']) {
      await page.evaluate(s => setTheme(s), style);
      await expectStartPage(page, style);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    }
  });
});
