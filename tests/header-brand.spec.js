// @ts-check
/**
 * Header: the name "mr.sgsz" is centred, the logo is the brand mark in the left corner, the tools sit in the right corner
 */
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, open } = require('./helpers');

const box = async locator => /** @type {{x:number,y:number,width:number,height:number}} */ (await locator.boundingBox());

for (const [name, width, height] of [['laptop', 1280, 800], ['tablet', 768, 1024], ['phone', 390, 844], ['small phone', 320, 568]]) {
  for (const view of ['landing', 'rubric']) {
    test(`${name}, ${view} view: name centred, logo and tools in the corners, nothing overlaps or overflows`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, LANGS.de, { introSeen: true, view });
      await expect.poll(async () => Math.round((await box(page.locator('header h1 a'))).y)).toBeGreaterThan(0);
      const n = await box(page.locator('header h1 a'));
      const logo = await box(page.locator('.brand-logo'));
      const tools = await box(page.locator('.header-tools'));
      expect(Math.abs(n.x + n.width / 2 - width / 2), 'name is centred').toBeLessThan(2);
      expect(logo.x, 'logo at the left edge').toBeLessThan(width / 4);
      expect(tools.x + tools.width, 'tools at the right edge').toBeGreaterThan(width * 0.75);
      const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlaps(n, logo), 'name / logo').toBe(false);
      expect(overlaps(n, tools), 'name / tools').toBe(false);
      expect(overlaps(logo, tools), 'logo / tools').toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      if (view === 'rubric') {
        for (const sel of ['#mode-toggle', '#nav-list']) {
          const b = await box(page.locator(sel));
          expect(Math.abs(b.x + b.width / 2 - width / 2), `${sel} is centred`).toBeLessThan(3);
        }
      }
    });
  }
}

test('name and logo are on the same row on wide screens, logo is still a link home', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, LANGS.en, { introSeen: true });
  const n = await box(page.locator('header h1 a'));
  const logo = await box(page.locator('.brand-logo'));
  expect(Math.abs(n.y + n.height / 2 - (logo.y + logo.height / 2))).toBeLessThan(25);
  await expect(page.locator('.brand-logo')).toHaveAttribute('href', /\/x\/en\/$/);
});

test('entry pages use the same header', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, LYRICS.de);
  const n = await box(page.locator('header h1 a'));
  expect(Math.abs(n.x + n.width / 2 - 640)).toBeLessThan(2);
});
