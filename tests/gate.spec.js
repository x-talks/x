// @ts-check
/**
 * Password gate (stop-gap until the site moves behind Cloudflare Access): the page stays hidden until the
 * password is entered, in every language and on entry pages. The page only carries the hash, not the password.
 */
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS } = require('./helpers');

test.use({ storageState: { cookies: [], origins: [] } }); // a first-time visitor: no stored access

const PASSWORD = '1234';

test.describe('Password gate', () => {
  test('a first visit shows only the password form, no site content', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'load' });
    await expect(page.locator('#gate')).toBeVisible();
    await expect(page.locator('#gate-input')).toBeFocused();
    for (const hidden of ['header', 'main', '#intro-container']) await expect(page.locator(hidden), hidden).toBeHidden();
  });

  test('a wrong password is refused with a message and the form stays', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'load' });
    await page.locator('#gate-input').fill('nope');
    await page.locator('#gate button').click();
    await expect(page.locator('#gate-error')).toBeVisible();
    await expect(page.locator('#gate-input')).toHaveValue('');
    await expect(page.locator('header')).toBeHidden();
  });

  test('the right password opens the site, and it is remembered for the next visit', async ({ page }) => {
    await page.goto(LANGS.de, { waitUntil: 'load' });
    await page.locator('#gate-input').fill(PASSWORD);
    await page.keyboard.press('Enter');
    await expect(page.locator('#gate')).toBeHidden();
    await expect(page.locator('#intro-container')).toBeVisible(); // the intro follows as before
    await page.goto(LYRICS.de, { waitUntil: 'load' });
    await expect(page.locator('#gate')).toBeHidden();
    await expect(page.locator('main')).toBeVisible();
  });

  for (const [name, url, label] of [['de', LANGS.de, 'Passwort'], ['en', LANGS.en, 'Password'], ['tr', LANGS.tr, 'Şifre'], ['an entry page', LYRICS.de, 'Passwort']]) {
    test(`${name}: gated, in the page language`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'load' });
      await expect(page.locator('#gate label')).toHaveText(label);
      await expect(page.locator('main')).toBeHidden();
    });
  }

  test('the page carries only the hash of the password', async ({ request }) => {
    const html = await (await request.get(BASE)).text();
    expect(html).toMatch(/data-gate="?[0-9a-f]{64}"?[ >]/);
    expect(html).not.toContain(`"${PASSWORD}"`);
  });
});
