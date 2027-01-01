// @ts-check
/**
 * "Latest" strip on the home page
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open, skipIntro, openLatest } = require('./helpers');

test.describe('Latest strip', () => {
  test('lists the newest entries across all rubrics, newest first, at most three', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech' });
    await openLatest(page);
    const dates = await page.locator('#latest time').evaluateAll(ts => ts.map(t => t.getAttribute('datetime') || ''));
    expect(dates.length).toBe(3);
    expect([...dates].sort().reverse()).toEqual(dates);
    // the newest items are the ART lyrics and the blog post, even though the visitor is in TECH
    await expect(page.locator('#latest li').first()).toContainText('Ich habe dir verziehen');
    await expect(page.locator('#latest li').nth(1)).toContainText('Über die Natur alltäglicher Phänomene');
  });

  test('EN and TR show their own (fewer) entries in their own language', async ({ page }) => {
    await open(page, LANGS.en);
    await expect(page.locator('#latest h2')).toHaveText('Latest');
    await expect(page.locator('#latest li')).toHaveCount(1);
    await open(page, LANGS.tr);
    await expect(page.locator('#latest h2')).toHaveText('Son eklenenler');
    await openLatest(page);
    await expect(page.locator('#latest li').first()).toContainText('Affettim seni');
  });

  test('each item names its rubric in the page language and its date is localized', async ({ page }) => {
    await open(page, LANGS.de);
    await openLatest(page);
    await expect(page.locator('#latest li').first().locator('.latest-rubric')).toHaveText('KUNST');
    await expect(page.locator('#latest li').first().locator('time')).toHaveText('29.11.2026');
  });

  test('items link to the entry page and it opens', async ({ page }) => {
    await open(page, LANGS.en, { introSeen: false });
    await skipIntro(page);
    await page.locator('.tile[data-rubric="art"]').click();
    await openLatest(page);
    await page.locator('#latest li').first().locator('a').click();
    await expect(page.locator('.entry-title')).toHaveText('I have forgiven you');
  });

  test('strip is hidden in ABOUT ME and when a single section is chosen, and returns with All', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    await expect(page.locator('#latest')).toBeVisible();
    await page.evaluate(() => showCategory('youtube'));
    await expect(page.locator('#latest')).toBeHidden();
    await page.evaluate(() => showCategory('all'));
    await expect(page.locator('#latest')).toBeVisible();
    await page.evaluate(() => switchMode('about'));
    await expect(page.locator('#latest')).toBeHidden();
  });

  test('strip is only on the home page and fits a 320px phone', async ({ browser, page }) => {
    await open(page, LANGS.de + 'lyrics/affettim-seni/');
    await expect(page.locator('#latest')).toHaveCount(0);
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const phone = await ctx.newPage();
    await open(phone, LANGS.tr);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await ctx.close();
  });

  test('it is collapsed at first and the list does not push the photos down', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, LANGS.de, { mode: 'tech' });
    expect(await page.locator('#latest').evaluate(el => /** @type {HTMLDetailsElement} */ (el).open)).toBe(false);
    await expect(page.locator('#latest li').first()).toBeHidden();
    const closed = await page.locator('#latest').boundingBox();
    expect(closed && closed.height).toBeLessThan(70);
    const banner = await page.locator('.banner-item:visible').boundingBox();
    expect(banner && closed && banner.y - (closed.y + closed.height)).toBeLessThan(60);
  });

  test('the hint names the newest entry, in the page language, and follows the language', async ({ page }) => {
    await open(page, LANGS.de);
    await expect(page.locator('#latest .latest-hint')).toHaveText('Neu: Ich habe dir verziehen · 29.11.2026');
    await open(page, LANGS.en);
    await expect(page.locator('#latest .latest-hint')).toContainText('New: I have forgiven you');
    await open(page, LANGS.tr);
    await expect(page.locator('#latest .latest-hint')).toContainText('Yeni: Affettim seni');
  });

  test('a click opens the list, a second click closes it; keyboard works too', async ({ page }) => {
    await open(page, LANGS.de);
    const summary = page.locator('#latest summary');
    await summary.click();
    await expect(page.locator('#latest li')).toHaveCount(3);
    await expect(page.locator('#latest li').first()).toBeVisible();
    await summary.click();
    await expect(page.locator('#latest li').first()).toBeHidden();
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#latest li').first()).toBeVisible();
    await page.keyboard.press('Space');
    await expect(page.locator('#latest li').first()).toBeHidden();
  });

  test('the hint fits on a 320px phone, opened and closed, in dark mode too', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const phone = await ctx.newPage();
    await open(phone, LANGS.tr, { dark: true });
    await phone.locator('#latest summary').click();
    const box = await phone.locator('#latest').boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 320).toBe(true);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await ctx.close();
  });

  test('the hint is not repeated while the list is open', async ({ page }) => {
    await open(page, LANGS.de);
    await expect(page.locator('#latest .latest-hint')).toBeVisible();
    await openLatest(page);
    await expect(page.locator('#latest .latest-hint')).toBeHidden();
    await page.locator('#latest summary').click();
    await expect(page.locator('#latest .latest-hint')).toBeVisible();
  });
});
