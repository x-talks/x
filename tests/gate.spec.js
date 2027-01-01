// @ts-check
/**
 * Password gate (stop-gap until the site moves behind Cloudflare Access): the page stays hidden until the
 * password is entered, in every language and on entry pages. The page only carries the hash, not the password.
 */
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS, skipIntro } = require('./helpers');

test.use({ storageState: { cookies: [], origins: [] } }); // a first-time visitor: no stored access

const PASSWORD = '1234';

/** Plays nothing, just dismisses the intro the way a visitor does. */
const afterIntro = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await skipIntro(page); };

test.describe('Password gate', () => {
  test('the intro comes first, the password form only after it', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'load' });
    await expect(page.locator('#intro-container')).toBeVisible();
    const z = await page.evaluate(() => ({ intro: Number(getComputedStyle(document.getElementById('intro-container')).zIndex), gate: Number(getComputedStyle(document.getElementById('gate')).zIndex) }));
    expect(z.intro).toBeGreaterThan(z.gate);
    await skipIntro(page);
    await expect(page.locator('#gate')).toBeVisible();
    await expect(page.locator('#gate-input')).toBeFocused();
  });

  test('start page: the four tiles stay visible behind the form, but nothing can be opened', async ({ page }) => {
    await afterIntro(page, LANGS.de);
    await expect(page.locator('.tile')).toHaveCount(4);
    for (const tile of await page.locator('.tile').all()) await expect(tile).toBeVisible();
    const box = await page.locator('.tile[data-rubric="tech"]').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('#mode-toggle')).toBeHidden(); // still the start page
    expect(await page.evaluate(() => /** @type {any} */ (document.querySelector('main')).inert)).toBe(true);
  });

  test('a wrong password is refused with a message and the form stays', async ({ page }) => {
    await afterIntro(page, LANGS.de);
    await page.locator('#gate-input').fill('nope');
    await page.locator('#gate button').click();
    await expect(page.locator('#gate-error')).toBeVisible();
    await expect(page.locator('#gate-input')).toHaveValue('');
    await expect(page.locator('#mode-toggle')).toBeHidden();
  });

  test('the right password unlocks the start page at once, and it is remembered', async ({ page }) => {
    await afterIntro(page, LANGS.de);
    await page.locator('#gate-input').fill(PASSWORD);
    await page.keyboard.press('Enter');
    await expect(page.locator('#gate')).toBeHidden();
    await page.locator('.tile[data-rubric="tech"]').click();
    await expect(page.locator('#mode-toggle')).toBeVisible();
    await page.goto(LYRICS.de, { waitUntil: 'load' });
    await expect(page.locator('#gate')).toBeHidden();
    await expect(page.locator('main')).toBeVisible();
  });

  test('entry pages: after the intro the content is covered completely, not just dimmed', async ({ page }) => {
    await afterIntro(page, LYRICS.de);
    await expect(page.locator('#gate')).toBeVisible();
    await expect(page.locator('#gate')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    expect(await page.evaluate(() => /** @type {any} */ (document.querySelector('main')).inert)).toBe(true);
  });

  for (const [name, url, label] of [['de', LANGS.de, 'Passwort'], ['en', LANGS.en, 'Password'], ['tr', LANGS.tr, 'Şifre'], ['an entry page', LYRICS.de, 'Passwort']]) {
    test(`${name}: gated, in the page language`, async ({ page }) => {
      await afterIntro(page, url);
      await expect(page.locator('#gate label')).toHaveText(label);
    });
  }

  test('the page carries only the hash of the password', async ({ request }) => {
    const html = await (await request.get(BASE)).text();
    expect(html).toMatch(/data-gate="?[0-9a-f]{64}"?[ >]/);
    expect(html).not.toContain(`"${PASSWORD}"`);
  });
});
