// @ts-check
/**
 * Nothing is said twice: the series line of an entry is left out where the sub-section heading above it says the same.
 */
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, open } = require('./helpers');

const SUBS = [['de', 'Songtexte', 'Videos'], ['en', 'Lyrics', 'Videos'], ['tr', 'Şarkı Sözleri', 'Videolar']];

for (const [lang, lyricsTitle] of SUBS) {
  test(`${lang}: the lyrics entry has no series line under the "${lyricsTitle}" heading, but the other lines stay`, async ({ page }) => {
    await open(page, LANGS[lang], { mode: 'art' });
    await expect(page.locator('#music-lyrics .sub-title')).toHaveText(lyricsTitle);
    await expect(page.locator('#music-lyrics .entry-tag')).toHaveCount(0);
    await expect(page.locator('#youtube-videos .entry-tag')).toHaveCount(0); // series "Video" under "Videos"
  });
}

test('a series that adds information stays in the lists (series, episode)', async ({ page }) => {
  await open(page, LANGS.de, { mode: 'philosophy' });
  await expect(page.locator('#blog-section .entry-tag').first()).toContainText(/\S/);
  await open(page, LANGS.de, { mode: 'tech' });
  await expect(page.locator('#sources-internet .entry-tag')).toHaveText('Axiome');
});

test('the episode number stays even when the series is left out', async ({ page }) => {
  await open(page, LANGS.de, { mode: 'tech' });
  await expect(page.locator('#youtube-shorts .entry-tag')).toHaveText('#1');
});

test('on the entry page itself the series line stays: there is no heading above it', async ({ page }) => {
  await open(page, LYRICS.de);
  await expect(page.locator('.entry-tag')).toHaveText('Songtexte');
  await open(page, LANGS.de + 'youtube/60-seconds-on-stillness/');
  await expect(page.locator('.entry-tag')).toHaveText('Shorts · #1');
});

test('no entry line repeats the heading above it, in any language and rubric', async ({ page }) => {
  for (const lang of ['de', 'en', 'tr']) {
    for (const mode of ['tech', 'philosophy', 'art']) {
      await open(page, LANGS[lang], { mode });
      const repeated = await page.evaluate(() => Array.from(document.querySelectorAll('.block')).flatMap(block => {
        const title = (block.querySelector('.sub-title')?.textContent || '').trim().toLowerCase();
        return Array.from(block.querySelectorAll('.entry-tag')).map(t => (t.textContent || '').trim().toLowerCase()).filter(t => title && t === title);
      }));
      expect(repeated, `${lang}/${mode}`).toEqual([]);
    }
  }
});
