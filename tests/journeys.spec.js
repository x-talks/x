// @ts-check
/**
 * Journeys: wherever you come from, the header must show the rubric of the page you are on.
 * (Bug found by the author: Latest -> music video still showed TECH and the TECH links.)
 */
const { test, expect } = require('@playwright/test');
const { openLatest, BASE, LANGS, LYRICS, open, switchLanguage } = require('./helpers');

const RUBRICS = ['tech', 'philosophy', 'art', 'about'];
// what the section links of each rubric are (German site)
const NAV_DE = {
  tech: ['Blog', 'Podcast', 'YouTube', 'Quellen', 'Alle'],
  philosophy: ['Blog', 'Podcast', 'YouTube', 'Quellen', 'Alle'],
  art: ['YouTube', 'Musik', 'Songtexte', 'Tanz', 'Alle'],
  about: ['Alle'],
};
const ENTRIES = {
  video:   { url: BASE + 'youtube/ah-be-gulum/', rubric: 'art' },
  lyrics:  { url: LYRICS.de, rubric: 'art' },
  blog:    { url: BASE + 'blog/on-the-nature-of-daily-phenomena/', rubric: 'philosophy' },
  podcast: { url: BASE + 'podcast/escaping-the-productivity-trap/', rubric: 'tech' },
  source:  { url: BASE + 'sources/systems-dont-think-people-do/', rubric: 'tech' },
};

/** The header shows exactly this rubric: toggle, section links and the remembered choice. */
async function expectRubric(page, rubric, label = rubric) {
  for (const r of RUBRICS) {
    await expect(page.locator(`#mode-${r}`), `${label}: toggle ${r}`).toHaveAttribute('aria-pressed', String(r === rubric));
  }
  expect(await page.locator('#nav-list li:visible').allTextContents(), `${label}: section links`).toEqual(NAV_DE[rubric]);
  expect(await page.evaluate(() => localStorage.getItem('mode')), `${label}: remembered rubric`).toBe(rubric);
}

test.describe('Coming from the "Latest" list', () => {
  for (const start of RUBRICS.filter(r => r !== 'about')) { // the Latest list is hidden in ABOUT ME by design
    test(`starting in ${start}: every Latest entry opens in its own rubric`, async ({ page }) => {
      await open(page, LANGS.de, { mode: start, introSeen: true });
      await page.evaluate(m => switchMode(m), start); // a previous test iteration may have stored another rubric
      const count = await page.locator('#latest li').count();
      expect(count).toBe(3);
      for (let i = 0; i < count; i++) {
        await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
        await page.evaluate(m => switchMode(m), start);
        await openLatest(page);
        const link = page.locator('#latest li').nth(i).locator('a');
        const expected = (await page.locator('#latest li .latest-rubric').nth(i).textContent())?.trim();
        await link.click();
        await expect(page.locator('.entry')).toBeVisible();
        const entryRubric = await page.locator('.entry').getAttribute('data-mode');
        expect({ KUNST: 'art', PHILOSOPHIE: 'philosophy', TECH: 'tech' }[String(expected).toUpperCase()]).toBe(entryRubric);
        await expectRubric(page, String(entryRubric), `from ${start}, item ${i}`);
      }
    });
  }

  test('the author\'s case: TECH -> Latest -> music video shows ART and the ART links', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech', introSeen: true });
    await openLatest(page);
    await page.locator('#latest li').first().locator('a').click();
    await expect(page.locator('.entry-title')).toHaveText('Affettim seni');
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#mode-tech')).toHaveAttribute('aria-pressed', 'false');
    expect(await page.locator('#nav-list li:visible').allTextContents()).toEqual(['YouTube', 'Music', 'Lyrics', 'Dance', 'All']);
  });

  test('going back to the home page keeps the rubric of the entry you just read', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech', introSeen: true });
    await openLatest(page);
    await page.locator('#latest li').first().locator('a').click();
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lyrics-section')).toBeVisible();
    await expect(page.locator('#blog-section')).toBeHidden();
  });
});

test.describe('Opening an entry directly (link, bookmark, search result)', () => {
  for (const [name, entry] of Object.entries(ENTRIES)) {
    for (const stored of RUBRICS.filter(r => r !== entry.rubric)) {
      test(`${name} (${entry.rubric}) with ${stored} remembered shows ${entry.rubric}`, async ({ page }) => {
        await open(page, entry.url, { mode: stored, introSeen: true });
        await expectRubric(page, entry.rubric, `${name} after ${stored}`);
      });
    }
  }

  test('a first visit without any remembered rubric also gets the entry\'s rubric', async ({ page }) => {
    await page.addInitScript(() => { sessionStorage.setItem('intro-seen', '1'); sessionStorage.setItem('view', 'rubric'); });
    await page.goto(ENTRIES.video.url, { waitUntil: 'domcontentloaded' });
    await expectRubric(page, 'art');
  });
});

test.describe('Moving between entries and pages', () => {
  test('lyrics <-> video links keep ART', async ({ page }) => {
    await open(page, LYRICS.de, { mode: 'tech', introSeen: true });
    await expectRubric(page, 'art', 'lyrics');
    await page.locator('.entry-link').click();
    await expectRubric(page, 'art', 'video');
    await page.locator('.entry-link').click();
    await expectRubric(page, 'art', 'lyrics again');
  });

  test('switching the language on an entry page keeps the entry\'s rubric and links', async ({ page }) => {
    await open(page, ENTRIES.blog.url, { mode: 'art', introSeen: true });
    await expectRubric(page, 'philosophy', 'blog');
    await switchLanguage(page, 'en');
    // no English translation of this blog post exists: we land on the English home page in the same rubric
    await expect(page.locator('#mode-philosophy')).toHaveAttribute('aria-pressed', 'true');
    await open(page, LYRICS.en, { introSeen: true });
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await switchLanguage(page, 'tr');
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.locator('#nav-list li:visible').allTextContents()).toEqual(['YouTube', 'Müzik', 'Şarkı Sözleri', 'Dans', 'Tümü']);
  });

  test('choosing another rubric on an entry page goes home in that rubric', async ({ page }) => {
    await open(page, ENTRIES.video.url, { mode: 'tech', introSeen: true });
    await page.locator('#mode-philosophy').click();
    await page.waitForURL(LANGS.de);
    await expectRubric(page, 'philosophy', 'after choosing PHILOSOPHIE');
    await expect(page.locator('#blog-section')).toBeVisible();
  });

  test('a section link on an entry page goes home showing that section of the entry\'s rubric', async ({ page }) => {
    await open(page, ENTRIES.video.url, { mode: 'tech', introSeen: true });
    await page.locator('#nav-list a', { hasText: 'Tanz' }).click();
    await page.waitForURL(url => url.toString().startsWith(LANGS.de) && url.hash === '#dance');
    await expect(page.locator('#dance-section')).toBeVisible();
    await expect(page.locator('#lyrics-section')).toBeHidden();
    await expectRubric(page, 'art', 'after Tanz');
  });

  test('list pages keep the remembered rubric (they mix rubrics)', async ({ page }) => {
    await open(page, BASE + 'youtube/', { mode: 'philosophy', introSeen: true });
    await expect(page.locator('#mode-philosophy')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('The rubric of a visit survives everything else', () => {
  test('reload on an entry page, style change and dark mode do not change the rubric', async ({ page }) => {
    await open(page, ENTRIES.video.url, { mode: 'tech', introSeen: true });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expectRubric(page, 'art', 'reload');
    await page.locator('#style-button').click();
    await page.locator('#btn-swiss').click();
    await page.locator('#dark-btn').click();
    await expectRubric(page, 'art', 'after style and dark mode');
  });
});
