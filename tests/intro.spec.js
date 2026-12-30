// @ts-check
/**
 * The intro plays on every arrival and reload, but not when moving around inside the site.
 * (Bug report: "where did the intro go? it does not appear when I reload the page")
 */
const { test, expect } = require('@playwright/test');
const { openLatest, BASE, LANGS, LYRICS, skipIntro, switchLanguage } = require('./helpers');

const introVisible = page => expect(page.locator('#intro-container')).toBeVisible();
const introGone = page => expect(page.locator('#intro-container')).toBeHidden();

test.describe('The intro comes back', () => {
  test('a visit by typing the address shows the intro on home and entry pages, in every language', async ({ page }) => {
    for (const url of [LANGS.de, LANGS.en, LANGS.tr, LYRICS.de, BASE + 'youtube/60-seconds-on-stillness/']) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await introVisible(page);
      await expect(page.locator('body')).toHaveClass(/intro-active/);
    }
  });

  test('reloading the page shows the intro again, also after it was skipped', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    await introGone(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await introVisible(page);
    await skipIntro(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await introVisible(page);
  });

  test('arriving from another website (search engine, shared link) shows the intro', async ({ page }) => {
    await page.goto(LYRICS.en, { waitUntil: 'domcontentloaded', referer: 'https://www.google.com/' });
    await introVisible(page);
  });

  test('the intro video can be played after a reload', async ({ page }) => {
    await page.goto(LANGS.tr, { waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.click('#play-icon');
    await page.waitForSelector('#skip-intro.visible');
    await expect(page.locator('#intro-container video')).toHaveCount(1);
  });
});

test.describe('The intro does not get in the way while moving around', () => {
  test('switching the language does not replay it', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    for (const lang of ['en', 'tr', 'de']) {
      await switchLanguage(page, lang);
      await introGone(page);
    }
  });

  test('opening an entry from the Latest list, and the link back, do not replay it', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    await page.locator('.tile[data-rubric="art"]').click();
    await openLatest(page);
    await page.locator('#latest li').first().locator('a').click();
    await expect(page.locator('.entry')).toBeVisible();
    await introGone(page);
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await introGone(page);
  });

  test('choosing a rubric or a section on an entry page (which goes to the home page) does not replay it', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    await page.locator('.tile[data-rubric="art"]').click();
    await openLatest(page);
    await page.locator('#latest li').first().locator('a').click();
    await page.locator('#mode-philosophy').click();
    await page.waitForURL(LANGS.de);
    await introGone(page);
  });

  test('clicking a section link on the home page never touches the intro', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await skipIntro(page);
    await page.locator('.tile[data-rubric="tech"]').click();
    await page.locator('#nav-list a').first().click();
    await introGone(page);
  });

  test('the opt-out hook used by tests still works', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('intro-seen', '1'));
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await introGone(page);
  });
});
