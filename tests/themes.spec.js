// @ts-check
/**
 * Everything of the latest rounds works the same in all three styles, light and dark, on a laptop and a phone.
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open, openLatest } = require('./helpers');

const box = async locator => /** @type {{x:number,y:number,width:number,height:number}} */ (await locator.boundingBox());
const SIZES = [['laptop', 1280, 800], ['small phone', 320, 568]];

for (const theme of ['editorial', 'swiss', 'magazine']) {
  for (const dark of [false, true]) {
    for (const [size, width, height] of SIZES) {
      const label = `${theme}${dark ? ' dark' : ''}, ${size}`;

      test(`${label}: start page — centred name, logo and tools in the corners, small intro text above the rule, identical tiles`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, LANGS.de, { mode: 'philosophy', introSeen: true, view: 'landing', dark });
        await page.evaluate(t => setTheme(t), theme);
        await expect(page.locator('.tile')).toHaveCount(4);
        const n = await box(page.locator('header h1 a'));
        expect(Math.abs(n.x + n.width / 2 - width / 2), 'name centred').toBeLessThan(2);
        expect((await box(page.locator('.brand-logo'))).x).toBeLessThan(width / 4);
        const tools = await box(page.locator('.header-tools'));
        expect(tools.x + tools.width).toBeGreaterThan(width * 0.75);
        const rule = await page.locator('header').evaluate(el => el.getBoundingClientRect().bottom);
        const tagline = await box(page.locator('.welcome-tagline'));
        expect(tagline.y + tagline.height, 'tagline above the rule').toBeLessThanOrEqual(rule);
        expect(await page.locator('.welcome-tagline').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeLessThanOrEqual(16);
        expect((await box(page.locator('.tiles'))).y, 'only tiles below the rule').toBeGreaterThan(rule - 1);
        const looks = await page.locator('.tile').evaluateAll(els => els.map(el => [getComputedStyle(el.querySelector('.tile-title')).textDecorationLine, getComputedStyle(el).borderTopColor]));
        for (const look of looks) expect(look).toEqual(looks[0]);
        expect(looks[0][0]).toBe('none');
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      });

      test(`${label}: rubric view — no tiles, centred bar, collapsed Latest, "i" toggles the description, hierarchy and indent`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, LANGS.de, { mode: 'art', introSeen: true, dark });
        await page.evaluate(t => setTheme(t), theme);
        await expect(page.locator('.tile:visible')).toHaveCount(0);
        await expect(page.locator('.welcome-tagline')).toBeHidden();
        for (const sel of ['#mode-toggle', '#nav-list']) {
          const b = await box(page.locator(sel));
          expect(Math.abs(b.x + b.width / 2 - width / 2), sel).toBeLessThan(3);
        }
        // Latest: collapsed with a hint, opens and closes
        expect(await page.locator('#latest').evaluate(el => /** @type {HTMLDetailsElement} */ (el).open)).toBe(false);
        await expect(page.locator('#latest .latest-hint')).toContainText('Ich habe dir verziehen');
        await openLatest(page);
        await expect(page.locator('#latest li').first()).toBeVisible();
        await page.locator('#latest summary').click();
        await expect(page.locator('#latest li').first()).toBeHidden();
        // description behind the "i"
        const info = page.locator('.banner-frame:visible .info-toggle');
        await expect(page.locator('.banner-frame:visible .banner-caption')).toBeHidden();
        await info.click();
        await expect(page.locator('.banner-frame:visible .banner-caption')).toBeVisible();
        const caption = await box(page.locator('.banner-frame:visible .banner-caption'));
        expect(caption.x >= 0 && caption.x + caption.width <= width + 0.5).toBe(true);
        await info.click();
        await expect(page.locator('.banner-frame:visible .banner-caption')).toBeHidden();
        // levels: section title > sub-section > series tag, and the content is indented
        const m = sel => page.locator(sel).first().evaluate(el => { const s = getComputedStyle(el); return { x: el.getBoundingClientRect().x, size: parseFloat(s.fontSize), weight: s.fontWeight === 'bold' ? 700 : Number(s.fontWeight) }; });
        const h2 = await m('#music-section h2');
        const sub = await m('#music-section .sub-title');
        expect(h2.size).toBeGreaterThan(sub.size);
        expect(sub.weight).toBeGreaterThanOrEqual(700);
        expect(sub.x - h2.x).toBeGreaterThanOrEqual(8);
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      });

      test(`${label}: lyrics sit under Music as the last sub-section, indented like the others`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, LANGS.de, { mode: 'art', introSeen: true, dark });
        await page.evaluate(t => setTheme(t), theme);
        const ids = await page.locator('#music-section .block').evaluateAll(els => els.map(e => e.id));
        expect(ids).toEqual(['music-instrumental', 'music-beats', 'music-acapella', 'music-lyrics']);
        const xs = await page.locator('#music-section .block').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().x)));
        expect(new Set(xs).size).toBe(1);
        await expect(page.locator('#music-lyrics .entry-lyrics')).toBeVisible();
        expect(await page.locator('#nav-list li:visible').allTextContents()).toEqual(['YouTube', 'Musik', 'Tanz', 'Alle']);
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      });
    }
  }

  test(`${theme}: the full-screen picture is black and white and its "i" works`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await page.evaluate(t => setTheme(t), theme);
    await page.locator('.banner-item:visible').click();
    expect(await page.locator('#banner-lightbox img').evaluate(i => getComputedStyle(i).filter)).toContain('grayscale(1)');
    await page.locator('.lightbox-info').click();
    await expect(page.locator('.lightbox-caption')).toBeVisible();
    await expect(page.locator('#banner-lightbox')).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(page.locator('#banner-lightbox')).not.toHaveAttribute('open', '');
  });
}
