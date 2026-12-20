// @ts-check
/**
 * Lyrics: original next to translation, links between lyrics and music video
 */
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS, open } = require('./helpers');

const TOGGLE = '.entry-lyrics .lyrics-toggle';

test.describe('Original next to translation', () => {
  for (const [lang, show, hide] of [['de', 'Original zeigen (Türkçe)', 'Original ausblenden'], ['en', 'Show original (Türkçe)', 'Hide original']]) {
    test(`${lang}: toggle shows the Turkish original beside each stanza`, async ({ page }) => {
      await open(page, LYRICS[lang], { mode: 'art', introSeen: true });
      const toggle = page.locator(TOGGLE);
      await expect(toggle).toHaveText(show);
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('.lyrics-original').first()).toBeHidden();

      await toggle.click();
      await expect(toggle).toHaveText(hide);
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      const first = page.locator('.lyrics-row').first();
      await expect(first.locator('.lyrics-original')).toBeVisible();
      await expect(first.locator('.lyrics-original')).toContainText('Affettim seni, gel tut ellerimi');
      await expect(first.locator('.lyrics-original')).toHaveAttribute('lang', 'tr');

      const [a, b] = await Promise.all([first.locator('p').first().boundingBox(), first.locator('.lyrics-original').boundingBox()]);
      expect(a && b && Math.abs(a.y - b.y) < 2 && b.x > a.x).toBe(true); // same row, original on the right

      await toggle.click();
      await expect(page.locator('.lyrics-original').first()).toBeHidden();
      await expect(toggle).toHaveText(show);
    });

    test(`${lang}: every stanza is paired with the matching original stanza`, async ({ page }) => {
      await open(page, LYRICS[lang], { mode: 'art', introSeen: true });
      const rows = await page.locator('.lyrics-row').evaluateAll(rs => rs.map(r => r.querySelectorAll('p').length));
      expect(rows.length).toBeGreaterThanOrEqual(6);
      expect(rows.every(n => n === 2)).toBe(true);
      const original = await page.locator('.lyrics-original').evaluateAll(ps => ps.map(p => /** @type {HTMLElement} */ (p).textContent));
      await open(page, LYRICS.tr, { mode: 'art', introSeen: true });
      const turkish = await page.locator('.entry-lyrics .entry-body p').evaluateAll(ps => ps.map(p => p.textContent));
      expect(original).toEqual(turkish);
    });
  }

  test('the Turkish original itself has no toggle', async ({ page }) => {
    await open(page, LYRICS.tr, { mode: 'art', introSeen: true });
    await expect(page.locator(TOGGLE)).toHaveCount(0);
    await expect(page.locator('.lyrics-original')).toHaveCount(0);
  });

  test('the toggle also works on the home page list', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await page.locator(TOGGLE).click();
    await expect(page.locator('#lyrics-section .lyrics-original').first()).toBeVisible();
  });

  test('on a phone the original stacks below its stanza without overflow', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await open(page, LYRICS.de, { mode: 'art', introSeen: true });
    await page.locator(TOGGLE).click();
    const first = page.locator('.lyrics-row').first();
    const [a, b] = await Promise.all([first.locator('p').first().boundingBox(), first.locator('.lyrics-original').boundingBox()]);
    expect(a && b && b.y > a.y && Math.abs(b.x - a.x) < 2).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await ctx.close();
  });
});

test.describe('Lyrics and music video are linked', () => {
  for (const lang of ['de', 'en', 'tr']) {
    test(`${lang}: lyrics → video → lyrics`, async ({ page, request }) => {
      await open(page, LYRICS[lang], { mode: 'art', introSeen: true });
      const listen = page.locator('.entry-lyrics .entry-link');
      await expect(listen).toHaveCount(1);
      const href = String(await listen.getAttribute('href'));
      expect(href).toContain('/youtube/ah-be-gulum/');
      expect((await request.get(new URL(href, page.url()).toString())).status()).toBe(200);

      await listen.click();
      await expect(page.locator('.entry-embed')).toHaveAttribute('src', /E9IxaEFtZH0/);
      const back = page.locator('.entry .entry-link');
      await expect(back).toHaveCount(1);
      await back.click();
      expect(page.url()).toBe(LYRICS[lang]);
    });
  }

  test('link labels are translated', async ({ page }) => {
    for (const [lang, label] of [['de', 'Anhören'], ['en', 'Listen'], ['tr', 'Dinle']]) {
      await open(page, LYRICS[lang]);
      await expect(page.locator('.entry-lyrics .entry-link')).toContainText(label);
    }
  });

  test('music video entry exists in all languages under the same slug', async ({ request }) => {
    for (const path of ['youtube/ah-be-gulum/', 'en/youtube/ah-be-gulum/', 'tr/youtube/ah-be-gulum/']) {
      expect((await request.get(BASE + path)).status(), path).toBe(200);
    }
  });
});
