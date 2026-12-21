// @ts-check
/**
 * Header: section links directly under the rubric, language and style menus
 */
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, open, switchLanguage } = require('./helpers');

const SIZES = [['desktop', 1280, 720], ['tablet', 768, 1024], ['phone', 390, 844], ['small phone', 320, 568]];
const box = async locator => /** @type {{x:number,y:number,width:number,height:number}} */ (await locator.boundingBox());

test.describe('Header layout', () => {
  for (const [name, width, height] of SIZES) {
    test(`${name}: section links sit directly under the rubric, left-aligned with it`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const mode of ['tech', 'art', 'about']) {
        await open(page, LANGS.de, { mode, introSeen: true });
        await page.evaluate(m => switchMode(m), mode);
        // fonts and images can still shift the layout a moment after load, so wait for it to settle
        await expect.poll(async () => {
          const toggle = await box(page.locator('#mode-toggle'));
          const list = await box(page.locator('#nav-list'));
          return {
            sameLeftEdge: Math.abs(list.x - toggle.x) <= 2,
            belowRubric: list.y >= toggle.y + toggle.height - 1,
            directlyBelow: list.y - (toggle.y + toggle.height) < 40,
          };
        }, { message: `${name}/${mode}` }).toEqual({ sameLeftEdge: true, belowRubric: true, directlyBelow: true });
      }
    });
  }

  test('desktop: the links are in the upper left part, not in the middle or on the right', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.de, { mode: 'philosophy', introSeen: true });
    const last = await box(page.locator('#nav-list li:visible').last());
    expect(last.x + last.width).toBeLessThan(1280 * 0.6);
  });

  test('desktop: language, style and dark mode are together in the upper right corner', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.de, { introSeen: true });
    for (const id of ['#lang-button', '#style-button', '#dark-btn']) {
      const b = await box(page.locator(id));
      expect(b.x + b.width, id).toBeGreaterThan(1280 * 0.6);
      expect(b.y, id).toBeLessThan(80);
    }
    expect((await box(page.locator('#dark-btn'))).x + (await box(page.locator('#dark-btn'))).width).toBeGreaterThan(1280 - 60);
  });

  for (const [name, width, height] of SIZES.slice(2)) {
    test(`${name}: all header controls stay inside the screen`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, LANGS.tr, { mode: 'art', introSeen: true });
      for (const id of ['#lang-button', '#style-button', '#dark-btn', '#mode-toggle', '#nav-list']) {
        const b = await box(page.locator(id));
        expect(b.x, id).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, id).toBeLessThanOrEqual(width + 0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    });
  }

  test('the old hamburger button and the black style bar are gone', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true });
    await expect(page.locator('#nav-toggle')).toHaveCount(0);
    await expect(page.locator('#theme-bar')).toHaveCount(0);
    expect((await box(page.locator('header'))).y).toBeLessThan(5);
  });
});

test.describe('Language menu', () => {
  for (const [lang, code, label] of [['de', 'DE ▾', 'Sprache: Deutsch'], ['en', 'EN ▾', 'Language: English'], ['tr', 'TR ▾', 'Dil: Türkçe']]) {
    test(`${lang}: closed by default, shows the current language, translated label`, async ({ page }) => {
      await open(page, LANGS[lang], { introSeen: true });
      await expect(page.locator('#lang-button')).toHaveText(code);
      await expect(page.locator('#lang-button')).toHaveAttribute('aria-label', label);
      await expect(page.locator('#lang-button')).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#lang-list')).toBeHidden();
    });
  }

  test('opens with all three languages and marks the current one', async ({ page }) => {
    await open(page, LANGS.en, { introSeen: true });
    await page.locator('#lang-button').click();
    await expect(page.locator('#lang-button')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#lang-list a')).toHaveText(['Deutsch', 'English', 'Türkçe']);
    await expect(page.locator('#lang-list a[aria-current="true"]')).toHaveText('English');
  });

  test('closes with Escape (focus returns to the button), a click outside, and a second click', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true });
    await page.locator('#lang-button').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lang-list')).toBeHidden();
    await expect(page.locator('#lang-button')).toBeFocused();

    await page.locator('#lang-button').click();
    await page.locator('header').click({ position: { x: 640, y: 4 } }); // outside the menu (not the banner picture, which opens the lightbox)
    await expect(page.locator('#lang-list')).toBeHidden();

    await page.locator('#lang-button').click();
    await page.locator('#lang-button').click();
    await expect(page.locator('#lang-list')).toBeHidden();
  });

  test('works with the keyboard: Enter opens, Tab reaches the languages, Enter switches', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true });
    await page.locator('#lang-button').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#lang-list')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('#lang-list a').first()).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // English
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('the open list stays inside a small phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, LANGS.tr, { introSeen: true });
    await page.locator('#lang-button').click();
    const list = await box(page.locator('#lang-list'));
    expect(list.x).toBeGreaterThanOrEqual(0);
    expect(list.x + list.width).toBeLessThanOrEqual(320);
  });

  test('choosing a language lands on the translated page and the menu is closed there', async ({ page }) => {
    await open(page, LYRICS.de, { introSeen: true });
    await switchLanguage(page, 'tr');
    expect(page.url()).toBe(LYRICS.tr);
    await expect(page.locator('#lang-list')).toBeHidden();
  });
});

test.describe('Style menu', () => {
  test('shows the current style, closed by default, translated name', async ({ page }) => {
    for (const [lang, label] of [['de', 'Stil'], ['en', 'Style'], ['tr', 'Stil']]) {
      await open(page, LANGS[lang], { introSeen: true });
      await expect(page.locator('#style-button')).toHaveText('Editorial ▾');
      await expect(page.locator('#style-button')).toHaveAttribute('aria-label', label);
      await expect(page.locator('#style-list')).toBeHidden();
    }
  });

  test('lists Editorial, Swiss and Magazine; choosing one applies it and closes the menu', async ({ page }) => {
    await open(page, LANGS.en, { introSeen: true });
    await page.locator('#style-button').click();
    await expect(page.locator('#style-list button')).toHaveText(['Editorial', 'Swiss', 'Magazine']);
    await page.locator('#btn-swiss').click();
    await expect(page.locator('body')).toHaveClass(/theme-swiss/);
    await expect(page.locator('#style-button')).toHaveText('Swiss ▾');
    await expect(page.locator('#style-list')).toBeHidden();
    await page.locator('#style-button').click();
    await expect(page.locator('#btn-swiss')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#btn-editorial')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#btn-magazine').click();
    await expect(page.locator('body')).toHaveClass(/theme-magazine/);
    await expect(page.locator('body')).not.toHaveClass(/theme-swiss/);
    await expect(page.locator('#style-button')).toHaveText('Magazine ▾');
    await page.locator('#style-button').click();
    await page.locator('#btn-editorial').click();
    await expect(page.locator('body')).not.toHaveClass(/theme-(swiss|magazine)/);
  });

  test('the style survives a reload and a language switch', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true });
    await page.locator('#style-button').click();
    await page.locator('#btn-magazine').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveClass(/theme-magazine/);
    await expect(page.locator('#style-button')).toHaveText('Magazine ▾');
    await switchLanguage(page, 'tr');
    await expect(page.locator('body')).toHaveClass(/theme-magazine/);
    await expect(page.locator('#style-button')).toHaveText('Magazine ▾');
  });

  test('an unknown stored style falls back to Editorial instead of breaking the page', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('theme-style', 'nonsense'));
    await open(page, LANGS.de, { introSeen: true });
    await expect(page.locator('#style-button')).toHaveText('Editorial ▾');
    expect(errors).toEqual([]);
  });

  test('only one menu is open at a time', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true });
    await page.locator('#lang-button').click();
    await page.locator('#style-button').click();
    await expect(page.locator('#lang-list')).toBeHidden();
    await expect(page.locator('#style-list')).toBeVisible();
    await page.locator('#lang-button').click();
    await expect(page.locator('#style-list')).toBeHidden();
  });

  test('Escape closes it and returns focus; keyboard can choose a style', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true });
    await page.locator('#style-button').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await expect(page.locator('#style-button')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab'); // Swiss
    await page.keyboard.press('Enter');
    await expect(page.locator('body')).toHaveClass(/theme-swiss/);
  });

  test('all three styles work together with dark mode and keep the header usable', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true, dark: true });
    for (const style of ['swiss', 'magazine', 'editorial']) {
      await page.evaluate(s => setTheme(s), style);
      await expect(page.locator('body')).toHaveClass(/dark/);
      for (const id of ['#lang-button', '#style-button', '#dark-btn']) await expect(page.locator(id)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    }
  });
});
