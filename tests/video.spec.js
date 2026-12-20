// @ts-check
/**
 * The music video entry: title, credits, description
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open } = require('./helpers');

const VIDEO = {
  de: { credits: 'Text: mr.sgsz · Beats: Stamp · Stimme: Voice Make Over via ElevenLabs · Video: Creative Labs', description: 'narzisstische junge Frau' },
  en: { credits: 'Lyrics: mr.sgsz · Beats: Stamp · Voice: Voice Make Over via ElevenLabs · Video: Creative Labs', description: 'narcissistic girl' },
  tr: { credits: 'Söz: mr.sgsz · Beats: Stamp · Ses: Voice Make Over via ElevenLabs · Video: Creative Labs', description: 'Narsist bir kızın' },
};

test.describe('Music video entry', () => {
  for (const [lang, expected] of Object.entries(VIDEO)) {
    test(`${lang}: title, credit line and description`, async ({ page }) => {
      await open(page, LANGS[lang], { mode: 'art' });
      const entry = page.locator('#youtube-videos .entry');
      await expect(entry.locator('.entry-title')).toHaveText('Affettim seni');
      await expect(entry.locator('.entry-credits')).toHaveText(expected.credits);
      await expect(entry.locator('.entry-body')).toContainText(expected.description);
      await expect(entry.locator('iframe')).toHaveAttribute('title', 'Affettim seni');
    });
  }

  test('the old YouTube upload title is gone everywhere', async ({ page }) => {
    for (const lang of Object.keys(LANGS)) {
      await open(page, LANGS[lang], { mode: 'art' });
      expect(await page.locator('body').innerText()).not.toContain('BLOK3');
      expect(await page.locator('body').innerText()).not.toContain('FEGH,NAPERVA');
    }
  });

  test('credit line is readable on a small phone', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();
    await open(page, LANGS.tr, { mode: 'art' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    const box = await page.locator('.entry-credits').boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 320).toBe(true);
    await ctx.close();
  });

  test('the video page still links to the lyrics', async ({ page }) => {
    await open(page, LANGS.en + 'youtube/ah-be-gulum/', { mode: 'art' });
    await expect(page.locator('.entry .entry-link')).toContainText('Lyrics');
    await expect(page.locator('.entry-credits')).toBeVisible();
  });
});
