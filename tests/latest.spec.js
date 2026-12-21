// @ts-check
/**
 * "Latest" strip on the home page
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open, skipIntro } = require('./helpers');

test.describe('Latest strip', () => {
  test('lists the newest entries across all rubrics, newest first, at most three', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech' });
    const dates = await page.locator('#latest time').evaluateAll(ts => ts.map(t => t.getAttribute('datetime') || ''));
    expect(dates.length).toBe(3);
    expect([...dates].sort().reverse()).toEqual(dates);
    // the newest items are the ART video and lyrics, even though the visitor is in TECH
    await expect(page.locator('#latest li').first()).toContainText('Affettim seni');
    await expect(page.locator('#latest li').nth(1)).toContainText('Ich habe dir verziehen');
  });

  test('EN and TR show their own (fewer) entries in their own language', async ({ page }) => {
    await open(page, LANGS.en);
    await expect(page.locator('#latest h2')).toHaveText('Latest');
    await expect(page.locator('#latest li')).toHaveCount(2);
    await open(page, LANGS.tr);
    await expect(page.locator('#latest h2')).toHaveText('Son eklenenler');
    await expect(page.locator('#latest li').nth(1)).toContainText('Affettim seni');
  });

  test('each item names its rubric in the page language and its date is localized', async ({ page }) => {
    await open(page, LANGS.de);
    await expect(page.locator('#latest li').first().locator('.latest-rubric')).toHaveText('KUNST');
    await expect(page.locator('#latest li').first().locator('time')).toHaveText('02.12.2026');
  });

  test('items link to the entry page and it opens', async ({ page }) => {
    await open(page, LANGS.en, { introSeen: false });
    await skipIntro(page);
    await page.locator('.tile[data-rubric="art"]').click();
    await page.locator('#latest li').nth(1).locator('a').click();
    await expect(page.locator('.entry-title')).toHaveText('I have forgiven you');
  });

  test('strip is hidden in ABOUT ME and when a single section is chosen, and returns with All', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    await expect(page.locator('#latest')).toBeVisible();
    await page.evaluate(() => showCategory('dance'));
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
});
