// @ts-check
/**
 * Accessibility and system preferences
 */
const { test, expect } = require('@playwright/test');
const { LANGS, open } = require('./helpers');

test.describe('Keyboard access', () => {
  test('rubric toggle consists of real buttons with aria-pressed', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    const buttons = page.locator('#mode-toggle button.mode-label');
    await expect(buttons).toHaveCount(4);
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#mode-tech')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a rubric can be chosen with Tab / Enter alone', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech' });
    await page.focus('#mode-philosophy');
    await page.keyboard.press('Tab');
    await expect(page.locator('#mode-art')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lyrics-section')).toBeVisible();
    await expect(page.locator('#blog-section')).toBeHidden();
  });

  test('section headings are buttons that collapse with Enter and Space', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art' });
    const heading = page.locator('#lyrics-section h2 button');
    await heading.focus();
    await expect(heading).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Enter');
    await expect(heading).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#lyrics-section .entry-lyrics')).toBeHidden();
    await page.keyboard.press('Space');
    await expect(heading).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#lyrics-section .entry-lyrics')).toBeVisible();
  });

  test('focused controls show a visible outline', async ({ page }) => {
    await open(page, LANGS.de);
    await page.focus('#mode-tech');
    await page.keyboard.press('Tab');
    await expect(page.locator('#mode-philosophy')).toBeFocused();
    expect(await page.locator('#mode-philosophy').evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
  });
});

test.describe('System preferences', () => {
  test('follows the system dark mode when nothing is stored', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveClass(/dark/);
    await ctx.close();
  });

  test('a stored choice wins over the system setting', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('theme', 'light'));
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toHaveClass(/dark/);
    await ctx.close();
  });

  test('light system setting stays light', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    await page.goto(LANGS.de, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toHaveClass(/dark/);
    await ctx.close();
  });
});
