// @ts-check
/**
 * E2E Tests — Art mode (music / lyrics / dance)
 */

const { test, expect } = require('@playwright/test');

const DE_URL = 'http://localhost:1313/x/';
const TR_URL = 'http://localhost:1313/x/tr/';
const LYRICS_URL = 'http://localhost:1313/x/tr/lyrics/affettim-seni/';

/** @param {import('@playwright/test').Page} page @param {string} mode */
async function openInMode(page, url, mode) {
  await page.addInitScript(m => localStorage.setItem('mode', m), mode);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
}

test.describe('Art mode toggle', () => {
  test('toggle shows TECH / PHILOSOPHY / ART', async ({ page }) => {
    await page.goto(DE_URL, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#mode-toggle .mode-label')).toHaveText(['TECH', 'PHILOSOPHY', 'ART']);
  });

  test('switchMode("art") activates ART and persists it', async ({ page }) => {
    await page.goto(DE_URL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => switchMode('art'));
    await expect(page.locator('#mode-art')).toHaveClass(/active/);
    await expect(page.locator('#mode-tech')).not.toHaveClass(/active/);
    expect(await page.evaluate(() => localStorage.getItem('mode'))).toBe('art');
  });

  test('nav has Music, Lyrics and Dance links', async ({ page }) => {
    await page.goto(DE_URL, { waitUntil: 'domcontentloaded' });
    const nav = page.locator('#nav-list');
    for (const label of ['Music', 'Lyrics', 'Dance']) {
      await expect(nav.getByText(label, { exact: true })).toHaveCount(1);
    }
  });
});

test.describe('Mode-aware nav', () => {
  const links = { Blog: 'tech philosophy', Podcast: 'tech philosophy', YouTube: 'all', Sources: 'tech philosophy',
                  Music: 'art', Lyrics: 'art', Dance: 'art' };

  for (const mode of ['tech', 'philosophy', 'art']) {
    test(`${mode} mode shows only its own nav links`, async ({ page }) => {
      await openInMode(page, DE_URL, mode);
      for (const [label, modes] of Object.entries(links)) {
        const link = page.locator('#nav-list').getByText(label, { exact: true });
        if (modes === 'all' || modes.split(' ').includes(mode)) await expect(link).toBeVisible();
        else await expect(link).toBeHidden();
      }
      await expect(page.locator('#nav-list').getByText('About Me')).toBeVisible();
      await expect(page.locator('#nav-list').getByText('All', { exact: true })).toBeVisible();
    });
  }

  test('"All" in art mode does not bring back tech/philosophy sections', async ({ page }) => {
    await openInMode(page, DE_URL, 'art');
    await page.evaluate(() => showCategory('dance'));
    await expect(page.locator('#lyrics-section')).toBeHidden();
    await page.evaluate(() => showCategory('all'));
    for (const id of ['music', 'lyrics', 'dance']) await expect(page.locator(`#${id}-section`)).toBeVisible();
    for (const id of ['blog', 'podcast', 'youtube', 'references']) await expect(page.locator(`#${id}-section`)).toBeHidden();
  });
});

test.describe('Art sections', () => {
  test('art mode shows Music, Lyrics, Dance and hides tech/philosophy sections', async ({ page }) => {
    await openInMode(page, DE_URL, 'art');
    for (const id of ['music', 'lyrics', 'dance']) {
      await expect(page.locator(`#${id}-section`)).toBeVisible();
    }
    await expect(page.locator('#blog-section')).toBeHidden();
    await expect(page.locator('#podcast-section')).toBeHidden();
  });

  test('empty art sections show a coming-soon note', async ({ page }) => {
    await openInMode(page, DE_URL, 'art');
    await expect(page.locator('#music-section .empty-note')).toHaveText('Coming soon');
    await expect(page.locator('#dance-section .empty-note')).toHaveText('Coming soon');
  });

  test('art sections are hidden in tech and philosophy modes', async ({ page }) => {
    for (const mode of ['tech', 'philosophy']) {
      await openInMode(page, DE_URL, mode);
      for (const id of ['music', 'lyrics', 'dance']) {
        await expect(page.locator(`#${id}-section`)).toBeHidden();
      }
    }
  });
});

test.describe('Lyrics entry', () => {
  test('TR home lists the lyrics in art mode and hides them in tech mode', async ({ page }) => {
    await openInMode(page, TR_URL, 'art');
    const entry = page.locator('#lyrics-section .entry-lyrics');
    await expect(entry).toBeVisible();
    await expect(entry.locator('.entry-title')).toHaveText('Affettim seni');

    await page.evaluate(() => switchMode('tech'));
    await expect(entry).toBeHidden();
  });

  test('TR page hides sections without content and keeps English headings uncorrupted', async ({ page }) => {
    await openInMode(page, TR_URL, 'art');
    for (const id of ['blog', 'podcast', 'youtube', 'references', 'aboutme']) {
      await expect(page.locator(`#${id}-section`)).toBeHidden();
    }
    // lang="tr" would uppercase "Music" as "MUSİC"
    expect(await page.locator('#music-section h2').innerText()).toBe('MUSIC');
  });

  for (const [lang, url, title] of [
    ['de', DE_URL, 'Ich habe dir verziehen'],
    ['en', 'http://localhost:1313/x/en/', 'I have forgiven you'],
    ['tr', TR_URL, 'Affettim seni'],
  ]) {
    test(`${lang}: lyrics are listed with their title and artist credit`, async ({ page }) => {
      await openInMode(page, url, 'art');
      const entry = page.locator('#lyrics-section .entry-lyrics');
      await expect(entry.locator('.entry-title')).toHaveText(title);
      await expect(entry.locator('.entry-meta')).toContainText('mr.sgsz');
    });
  }

  test('lyrics keep their line and stanza structure', async ({ page }) => {
    await openInMode(page, LYRICS_URL, 'art');
    const stanzas = page.locator('.entry-lyrics .entry-body p');
    expect(await stanzas.count()).toBeGreaterThanOrEqual(6);
    await expect(stanzas.first()).toHaveCSS('white-space', 'pre-line');
    expect(await stanzas.first().innerText()).toContain('\n');
  });

  test('lyrics page has no horizontal overflow on a small phone', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();
    await openInMode(page, LYRICS_URL, 'art');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await ctx.close();
  });
});
