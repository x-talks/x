// @ts-check
/**
 * Visual hierarchy: section title > sub-section > entry title > entry series tag, with indented content
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open } = require('./helpers');

const metrics = locator => locator.evaluate(el => {
  const s = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  return { x: box.x, size: parseFloat(s.fontSize), weight: Number(s.fontWeight === 'bold' ? 700 : s.fontWeight), color: s.color, family: s.fontFamily, underline: s.borderBottomWidth };
});

test.describe('Levels are visibly different', () => {
  for (const theme of ['editorial', 'swiss', 'magazine']) {
    for (const dark of [false, true]) {
      test(`${theme}${dark ? ' dark' : ''}: sub-section label is bold and stronger than the entry series tag`, async ({ page }) => {
        await open(page, LANGS.de, { mode: 'art', introSeen: true, dark });
        await page.evaluate(t => setTheme(t), theme);
        const sub = await metrics(page.locator('#youtube-section .sub-title').first());
        expect(sub.weight).toBeGreaterThanOrEqual(700);
        expect(sub.size).toBeGreaterThan(11);
        const h2 = await metrics(page.locator('#youtube-section h2'));
        expect(h2.size, 'section title is bigger than the sub-section').toBeGreaterThan(sub.size);
        expect(h2.weight).toBeGreaterThanOrEqual(sub.weight);
        // the sub-section colour is the full text colour, not grey
        expect(sub.color).toBe(dark ? 'rgb(232, 232, 232)' : 'rgb(0, 0, 0)');
        const tag = page.locator('.entry-tag:visible').first();
        if (await tag.count()) {
          const t = await metrics(tag);
          expect(t.weight).toBeLessThan(sub.weight);
          expect(t.size).toBeLessThan(sub.size);
          expect(t.color).not.toBe(sub.color);
          expect(t.underline).toBe('0px'); // no heavy rule that makes it look like a heading
        }
      });
    }
  }

  test('section title, sub-section and entry title use three different looks', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    const h2 = await metrics(page.locator('#youtube-section h2'));
    const sub = await metrics(page.locator('#youtube-section .sub-title').first());
    const title = await metrics(page.locator('#youtube-section .entry-title:visible').first());
    expect(new Set([h2.family + h2.size + h2.weight, sub.family + sub.size + sub.weight, title.family + title.size + title.weight]).size).toBe(3);
    expect(title.family).toContain('Georgia');
  });
});

test.describe('Content is indented under its section', () => {
  test('sub-section label and entries start further right than the section title, with a rule at the left', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    const h2 = await metrics(page.locator('#youtube-section h2'));
    const block = page.locator('#youtube-section .block').first();
    const sub = await metrics(page.locator('#youtube-section .sub-title').first());
    const entry = await metrics(page.locator('#youtube-section .entry:visible').first());
    expect(sub.x - h2.x).toBeGreaterThanOrEqual(10);
    expect(sub.x - h2.x).toBeLessThanOrEqual(40); // minimal
    expect(entry.x).toBeGreaterThanOrEqual(sub.x - 1);
    expect(await block.evaluate(el => getComputedStyle(el).borderLeftWidth)).toBe('2px');
  });

  test('sections without sub-sections are indented the same way', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    const h2 = await metrics(page.locator('#lyrics-section h2'));
    const entry = await metrics(page.locator('#lyrics-section .entry:visible').first());
    expect(entry.x - h2.x).toBeGreaterThanOrEqual(10);
  });

  for (const width of [320, 390, 1280]) {
    test(`${width}px wide: nothing overflows sideways in any rubric, language and theme`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const [lang, mode, theme] of [['de', 'tech', 'swiss'], ['en', 'art', 'magazine'], ['tr', 'philosophy', 'editorial']]) {
        await open(page, LANGS[lang], { mode, introSeen: true });
        await page.evaluate(t => setTheme(t), theme);
        expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `${lang}/${mode}/${theme}`).toBe(false);
      }
    });
  }
});
