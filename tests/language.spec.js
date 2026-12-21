// @ts-check
/**
 * Scenario tests — language switching, state, translations
 */
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, skipIntro, open, switchLanguage, watchErrors } = require('./helpers');

test.describe('Intro and language switch', () => {
  test('first visit shows the intro; after skipping, switching language does not replay it', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: false });
    await expect(page.locator('#intro-container')).toBeVisible();
    await skipIntro(page);

    for (const lang of ['en', 'tr', 'de']) {
      await switchLanguage(page, lang);
      await expect(page.locator('#intro-container')).toBeHidden();
      await expect(page.locator('body')).not.toHaveClass(/intro-active/);
    }
  });

  for (const [name, url] of [['de home', LANGS.de], ['en home', LANGS.en], ['tr home', LANGS.tr],
                             ['de entry', LYRICS.de], ['en entry', LYRICS.en], ['tr entry', LYRICS.tr]]) {
    test(`intro can be played and skipped on the ${name} page`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await skipIntro(page);
      await expect(page.locator('body')).not.toHaveClass(/intro-active/);
    });
  }

  test('the intro video is requested from the site root, not relative to the page', async ({ page }) => {
    const requested = [];
    page.on('request', r => { if (r.url().includes('.mp4')) requested.push(new URL(r.url()).pathname); });
    await open(page, LANGS.tr, { introSeen: false });
    await page.click('#play-icon');
    await page.waitForSelector('#skip-intro.visible');
    expect(requested.length).toBeGreaterThan(0);
    for (const path of requested) expect(path).toMatch(/^\/x\/resource\/video\/intro-(de|en|tr)\.mp4$/);
  });

  test('skip button is translated', async ({ page }) => {
    for (const [lang, label] of [['de', 'Überspringen'], ['en', 'Skip'], ['tr', 'Geç']]) {
      await open(page, LANGS[lang], { introSeen: false });
      await page.click('#play-icon');
      await page.waitForSelector('#skip-intro.visible');
      await expect(page.locator('#skip-intro')).toHaveText(label);
    }
  });
});

test.describe('State survives a language switch', () => {
  test('rubric, dark mode and theme persist across de → en → tr → de', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', dark: true, introSeen: false });
    await skipIntro(page);
    await page.locator('.tile[data-rubric="art"]').click();
    await page.evaluate(() => setTheme('swiss'));

    for (const lang of ['en', 'tr', 'de']) {
      await switchLanguage(page, lang);
      await expect(page.locator('#mode-art')).toHaveClass(/active/);
      await expect(page.locator('#lyrics-section')).toBeVisible();
      await expect(page.locator('#blog-section')).toBeHidden();
      await expect(page.locator('body')).toHaveClass(/dark/);
      await expect(page.locator('body')).toHaveClass(/theme-swiss/);
    }
  });

  test('html lang, toggle labels and active language follow the page language', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: false });
    await skipIntro(page);
    const expected = { en: ['en', 'PHILOSOPHY'], tr: ['tr', 'FELSEFE'], de: ['de', 'PHILOSOPHIE'] };
    for (const [lang, [htmlLang, philosophy]] of Object.entries(expected)) {
      await switchLanguage(page, lang);
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(htmlLang);
      await expect(page.locator('#mode-philosophy')).toHaveText(philosophy);
      await expect(page.locator('#lang-switcher a.active')).toHaveAttribute('hreflang', lang);
      await expect(page.locator('#lang-switcher a.active')).toHaveCount(1);
    }
  });

  test('active language is clearly highlighted in light and dark mode', async ({ page }) => {
    for (const dark of [false, true]) {
      await page.addInitScript(d => localStorage.setItem('theme', d ? 'dark' : 'light'), dark);
      await page.goto(LANGS.en, { waitUntil: 'domcontentloaded' });
      const colors = await page.locator('#lang-switcher a').evaluateAll(as => as.map(a => ({
        active: a.classList.contains('active'), color: getComputedStyle(a).color })));
      const active = colors.find(c => c.active);
      const inactive = colors.find(c => !c.active);
      expect(active && inactive && active.color !== inactive.color).toBe(true);
      // on a dark page the active link must not be black
      if (dark) expect(active && active.color).not.toBe('rgb(0, 0, 0)');
    }
  });
});

test.describe('Language switch keeps you on the same page', () => {
  test('lyrics page: de → en → tr lands on the translated lyrics page', async ({ page }) => {
    await open(page, LYRICS.de, { mode: 'art', introSeen: false });
    await skipIntro(page);
    for (const [lang, title] of [['en', 'I have forgiven you'], ['tr', 'Affettim seni'], ['de', 'Ich habe dir verziehen']]) {
      await switchLanguage(page, lang);
      expect(page.url()).toBe(LYRICS[lang]);
      await expect(page.locator('.entry-title')).toHaveText(title);
    }
  });

  test('a page without translation falls back to the other language home, never a 404', async ({ page, request }) => {
    await open(page, LANGS.de + 'blog/the-architecture-of-the-everyday/');
    for (const lang of ['en', 'tr']) {
      const href = await page.getAttribute(`#lang-switcher a[hreflang="${lang}"]`, 'href');
      expect(href).toBe(LANGS[lang]);
      expect((await request.get(String(href))).status()).toBe(200);
    }
  });

  test('every language link on every page type resolves', async ({ page, request }) => {
    const pages = [LANGS.de, LANGS.en, LANGS.tr, LYRICS.de, LYRICS.tr, LANGS.de + 'blog/', LANGS.de + 'podcast/'];
    for (const url of pages) {
      await open(page, url);
      const hrefs = await page.locator('#lang-switcher a').evaluateAll(as => as.map(a => /** @type {HTMLAnchorElement} */ (a).href));
      expect(hrefs).toHaveLength(3);
      for (const href of hrefs) expect((await request.get(href)).status(), `${url} → ${href}`).toBe(200);
    }
  });
});

test.describe('Translations are complete', () => {
  const ENGLISH_UI = ['Skip', 'Who I am', 'Coming soon', 'External link', 'Read the original', 'Observations',
    'Findings', 'Music', 'Lyrics', 'Dance', 'Papers', 'Books', 'Sources', 'About Me', 'Episode', ' read'];
  const UI = '#mode-toggle, #nav-list, .category > h2, .sub-title, .empty-note, .entry-meta, .entry-tag, .format-badge, .entry-link';

  for (const lang of ['de', 'tr']) {
    for (const mode of ['tech', 'philosophy', 'art', 'about']) {
      test(`${lang}/${mode}: no English UI strings leak into the page`, async ({ page }) => {
        await open(page, LANGS[lang], { mode });
        const text = (await page.locator(UI).allInnerTexts()).join('\n');
        for (const word of ENGLISH_UI) expect(text, `"${word}" on ${lang}/${mode}`).not.toContain(word);
      });
    }
  }

  test('about rubric heading is translated', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'about' });
    await expect(page.locator('#about-section .entry-title')).toHaveText('Wer ich bin');
    // EN and TR have no CV page yet
    for (const lang of ['en', 'tr']) {
      await open(page, LANGS[lang], { mode: 'about' });
      await expect(page.locator('#about-section .empty-note')).toBeVisible();
    }
  });

  test('dates use the page language', async ({ page }) => {
    for (const [lang, date] of [['de', '29. November 2026'], ['en', 'November 29, 2026'], ['tr', '29 Kasım 2026']]) {
      await open(page, LANGS[lang], { mode: 'art' });
      await expect(page.locator('#lyrics-section .entry-meta')).toContainText(date);
    }
  });

  test('i18n files define exactly the same keys', async () => {
    const keys = lang => fs.readFileSync(`i18n/${lang}.yaml`, 'utf8').split('\n')
      .map(l => l.match(/^([a-z_]+):/)).filter(Boolean).map(m => m && m[1]).sort();
    expect(keys('de')).toEqual(keys('en'));
    expect(keys('tr')).toEqual(keys('en'));
  });

  test('no errors on any language/rubric combination', async ({ page }) => {
    const errors = watchErrors(page);
    for (const lang of Object.keys(LANGS)) {
      for (const mode of ['tech', 'philosophy', 'art', 'about']) {
        await page.addInitScript(m => localStorage.setItem('mode', m), mode);
        await page.goto(LANGS[lang], { waitUntil: 'load' });
        await page.evaluate(m => switchMode(m), mode);
      }
    }
    expect(errors).toEqual([]);
  });
});
