// @ts-check
/**
 * Can a visitor find things? (Bug report: "where is the video? I can not find it in ART -> YouTube")
 */
const { test, expect } = require('@playwright/test');
const { openLatest, BASE, LANGS, LYRICS, open } = require('./helpers');

const SIZES = [['desktop', 1280, 720], ['phone', 390, 844]];

test.describe('Entry titles in lists lead to the entry', () => {
  test('every listed entry title is a link that opens that entry in its rubric', async ({ page, request }) => {
    for (const mode of ['tech', 'philosophy', 'art']) {
      await open(page, LANGS.de, { mode, introSeen: true });
      await page.evaluate(m => switchMode(m), mode);
      const links = await page.locator('.category .entry:visible .entry-title a').evaluateAll(as => as.map(a => ({ href: /** @type {HTMLAnchorElement} */ (a).href, text: a.textContent })));
      expect(links.length, mode).toBeGreaterThan(0);
      for (const { href } of links) expect((await request.get(href)).status(), href).toBe(200);
    }
  });

  test('clicking the title of the lyrics in ART -> Music -> Lyrics opens its page, still in ART', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    await page.locator('#music-lyrics .entry-title a').click();
    await page.waitForURL(LYRICS.de);
    await expect(page.locator('.entry-title')).toHaveText('Ich habe dir verziehen');
    await expect(page.locator('.entry-title a')).toHaveCount(0); // on its own page the title is plain text
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
  });

  test('titles of lyrics, blog and podcast entries link too, and the home page lists have no dead links', async ({ page }) => {
    for (const [mode, selector] of [['art', '#music-lyrics'], ['philosophy', '#blog-section'], ['tech', '#podcast-section']]) {
      await open(page, LANGS.de, { mode, introSeen: true });
      await page.evaluate(m => switchMode(m), mode);
      await expect(page.locator(`${selector} .entry-title a`).first()).toHaveAttribute('href', /\/x\/[a-z]+\/[a-z0-9-]+\/$/);
    }
  });
});

test.describe('Choosing a section brings it into view', () => {
  for (const [name, width, height] of SIZES) {
    test(`${name}: ART -> "Musik" shows the lyrics title without any scrolling by hand`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, LANGS.de, { mode: 'art', introSeen: true });
      await page.locator('#nav-list a', { hasText: 'Musik' }).click();
      await expect(page.locator('#music-lyrics .entry-title')).toBeInViewport();
      await expect(page.locator('#music-section h2')).toBeInViewport();
    });
  }

  test('every section link of every rubric brings its section and its first content into view', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.de, { mode: 'tech', introSeen: true });
    for (const [mode, ids] of [['tech', ['blog', 'podcast', 'youtube', 'sources']], ['art', ['youtube', 'music', 'dance']]]) {
      await page.evaluate(m => switchMode(m), mode);
      for (const id of ids) {
        await page.evaluate(i => showCategory(i), id);
        await expect(page.locator(`#${id}-section h2`), `${mode}/${id}`).toBeInViewport();
        await expect(page.locator(`#${id}-section .entry-title:visible, #${id}-section .empty-note:visible`).first(), `${mode}/${id} content`).toBeInViewport();
      }
    }
  });

  test('"All" shows the whole rubric again (no section is left hidden)', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    await page.evaluate(() => showCategory('dance'));
    await page.evaluate(() => showCategory('all'));
    for (const id of ['youtube', 'music', 'dance']) await expect(page.locator(`#${id}-section`)).toBeVisible();
  });

  test('a link with a section in the address (/#music) opens that section', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('mode', 'art'); sessionStorage.setItem('intro-seen', '1'); sessionStorage.setItem('view', 'rubric'); });
    await page.goto(LANGS.de + '#music', { waitUntil: 'load' });
    await expect(page.locator('#music-section')).toBeVisible();
    await expect(page.locator('#youtube-section')).toBeHidden();
    await expect(page.locator('#music-lyrics .entry-title')).toBeInViewport();
  });

  test('the Latest list is the quick way: the lyrics are one click from the top of the home page', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    await expect(page.locator('#latest .latest-hint')).toContainText('Ich habe dir verziehen'); // visible without opening
    await openLatest(page);
    await expect(page.locator('#latest li').first()).toContainText('Ich habe dir verziehen');
    await expect(page.locator('#latest li').first()).toBeVisible();
  });
});
