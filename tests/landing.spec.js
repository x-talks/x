// @ts-check
/**
 * The welcome section of the home page: tagline and one tile per rubric
 */
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS, open, switchLanguage } = require('./helpers');

const RUBRICS = ['tech', 'philosophy', 'art', 'about'];
const TEXT = {
  de: { tagline: 'Ich beschäftige mich mit Technik, Philosophie und Kunst', titles: ['TECH', 'PHILOSOPHIE', 'KUNST', 'ÜBER MICH'], tile: ['Technik, Systeme', 'Beobachtungen und Fragen', 'Musik, Songtexte und Tanz', 'Wer hinter mr.sgsz steckt'] },
  en: { tagline: 'I work on technology, philosophy and art', titles: ['TECH', 'PHILOSOPHY', 'ART', 'ABOUT ME'], tile: ['Technology, systems', 'Observations and questions', 'Music, lyrics and dance', 'Who is behind mr.sgsz'] },
  tr: { tagline: 'Teknoloji, felsefe ve sanatla ilgileniyorum', titles: ['TECH', 'FELSEFE', 'SANAT', 'HAKKIMDA'], tile: ['Teknoloji, sistemler', 'Düşünme, dikkat', 'Müzik, şarkı sözleri', 'mr.sgsz\'nin arkasındaki'] },
};
const tile = (page, rubric) => page.locator(`.tile[data-rubric="${rubric}"]`);
const top = async locator => /** @type {number} */ ((await locator.boundingBox())?.y);

test.describe('Content of the welcome section', () => {
  for (const lang of ['de', 'en', 'tr']) {
    test(`${lang}: tagline and four tiles with title, one sentence and a picture`, async ({ page }) => {
      await open(page, LANGS[lang], { introSeen: true, view: 'landing' });
      await expect(page.locator('.welcome-tagline')).toContainText(TEXT[lang].tagline);
      await expect(page.locator('.tile')).toHaveCount(4);
      await expect(page.locator('.tile .tile-title')).toHaveText(TEXT[lang].titles);
      for (const [i, rubric] of RUBRICS.entries()) {
        await expect(tile(page, rubric).locator('.tile-text')).toContainText(TEXT[lang].tile[i]);
        await expect.poll(() => tile(page, rubric).locator('img').evaluate(el => /** @type {HTMLImageElement} */ (el).complete && /** @type {HTMLImageElement} */ (el).naturalWidth), { timeout: 20000 }).toBeGreaterThan(0);
      }
    });
  }

  test('the tiles are real buttons, in the same order as the rubric toggle', async ({ page }) => {
    await open(page, LANGS.de, { introSeen: true, view: 'landing' });
    const order = await page.locator('.tile').evaluateAll(els => els.map(e => e.getAttribute('data-rubric')));
    expect(order).toEqual(RUBRICS);
    expect(await page.locator('.tile').first().evaluate(el => el.tagName)).toBe('BUTTON');
  });

  test('the pictures are small files (each under 100 KB) and decorative', async ({ page, request }) => {
    await open(page, LANGS.en, { introSeen: true, view: 'landing' });
    const sources = await page.locator('.tile img').evaluateAll(imgs => imgs.map(i => /** @type {HTMLImageElement} */ (i).src));
    expect(sources).toHaveLength(4);
    for (const src of sources) expect((await (await request.get(src)).body()).length, src).toBeLessThan(100 * 1024);
    await expect(page.locator('.tile img').first()).toHaveAttribute('alt', '');
  });

  test('the About Me picture is now a small WebP instead of the 536 KB original', async ({ page, request }) => {
    await open(page, LANGS.de, { mode: 'about', introSeen: true, view: 'landing' });
    const src = String(await page.locator('#about-section .profile-image').getAttribute('src'));
    expect(src).toMatch(/\.webp$/);
    expect((await (await request.get(new URL(src, page.url()).toString())).body()).length).toBeLessThan(100 * 1024);
    expect((await request.get(BASE + 'resource/image/profile.png')).status()).toBe(404);
  });
});

test.describe('Where it sits on the page', () => {
  test('order on the start page: tagline, then tiles; the rubric view has no tiles, Latest then banner then sections', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, LANGS.de, { mode: 'art', introSeen: true, view: 'landing' });
    const rule = await page.locator('header').evaluate(el => el.getBoundingClientRect().bottom);
    const tagline = await page.locator('.welcome-tagline').boundingBox();
    expect(tagline && tagline.y + tagline.height <= rule, 'the tagline is above the horizontal rule').toBe(true);
    expect(await top(page.locator('.tiles'))).toBeGreaterThan(rule - 1); // below the rule there are only the tiles
    await tile(page, 'art').click();
    await expect(page.locator('#welcome')).toBeHidden();
    const ys = [await top(page.locator('#latest')), await top(page.locator('.banner-item:visible')), await top(page.locator('#youtube-section'))];
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });

  test('the welcome section is visible without scrolling on a laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.en, { introSeen: true, view: 'landing' });
    await expect(page.locator('.welcome-tagline')).toBeInViewport();
    await expect(page.locator('.tile').first().locator('.tile-title')).toBeInViewport();
  });

  test('it exists only on the home page', async ({ page }) => {
    for (const url of [LYRICS.de, BASE + 'youtube/60-seconds-on-stillness/', BASE + 'blog/']) {
      await open(page, url, { introSeen: true, view: 'landing' });
      await expect(page.locator('#welcome')).toHaveCount(0);
    }
  });
});

test.describe('Using the tiles', () => {
  for (const rubric of RUBRICS) {
    test(`a click on the ${rubric} tile opens that rubric and brings its content into view`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await open(page, LANGS.de, { mode: rubric === 'tech' ? 'art' : 'tech', introSeen: true, view: 'landing' });
      await tile(page, rubric).click();
      await expect(page.locator(`#mode-${rubric}`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.tile:visible')).toHaveCount(0); // the tiles are gone, the rubric bar above says it
      expect(await page.evaluate(() => localStorage.getItem('mode'))).toBe(rubric);
      await expect(page.locator('#mode-toggle')).toBeInViewport();
      await expect(page.locator(rubric === 'about' ? '#about-section h2' : '.banner-item:visible')).toBeInViewport();
      await page.evaluate(() => scrollTo(0, 0)); // scrolling back up shows no tiles
      await expect(page.locator('.tile:visible')).toHaveCount(0);
      await expect(page.locator('.welcome-tagline')).toBeHidden();
    });
  }

  test('exactly one tile is marked active and it follows the rubric toggle in the header', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech', introSeen: true, view: 'landing' });
    for (const rubric of RUBRICS) {
      await page.evaluate(r => switchMode(r), rubric);
      await expect(page.locator('.tile.active')).toHaveCount(1);
      await expect(tile(page, rubric)).toHaveClass(/active/);
    }
  });

  test('the keyboard works: Tab to a tile, Enter opens the rubric', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech', introSeen: true, view: 'landing' });
    await tile(page, 'art').focus();
    expect(await tile(page, 'art').evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
    await page.keyboard.press('Enter');
    await expect(page.locator('#mode-art')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#welcome')).toBeHidden();
    await expect(page.locator('#music-lyrics')).toBeVisible();
  });

  test('the logo returns to the welcome section at the top', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech', introSeen: true, view: 'landing' });
    await tile(page, 'art').click();
    await page.locator('header h1 a').click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(5);
    await expect(page.locator('.welcome-tagline')).toBeInViewport();
  });

  test('it never shows in the rubric view: not with "All", not with a single section, not for ABOUT ME', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    for (const category of ['all', 'dance']) {
      await page.evaluate(c => showCategory(c), category);
      await expect(page.locator('#welcome')).toBeHidden();
    }
    await page.evaluate(() => switchMode('about'));
    await expect(page.locator('#welcome')).toBeHidden();
    await page.locator('header h1 a').click(); // only the logo / name bring the start page back
    await expect(page.locator('#welcome')).toBeVisible();
  });

  test('switching the language keeps the chosen rubric active in the tiles', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'art', introSeen: true, view: 'landing' });
    await switchLanguage(page, 'tr');
    await expect(tile(page, 'art')).toHaveClass(/active/);
    await expect(page.locator('.tile .tile-title').nth(2)).toHaveText('SANAT');
  });
});

test.describe('On every screen', () => {
  for (const [name, width, height, columns] of [['phone', 390, 844, 2], ['small phone', 320, 568, 2], ['tablet', 768, 1024, 4], ['desktop', 1280, 720, 4]]) {
    test(`${name}: ${columns} columns, nothing cut off, no sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page, LANGS.tr, { introSeen: true, view: 'landing' });
      const xs = await page.locator('.tile').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().x)));
      expect(new Set(xs).size, 'columns').toBe(columns);
      for (const t of await page.locator('.tile').all()) {
        const b = /** @type {{x:number,width:number}} */ (await t.boundingBox());
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(width + 0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    });
  }

  test('works in dark mode and all three styles', async ({ page }) => {
    await open(page, LANGS.en, { introSeen: true, view: 'landing', dark: true });
    for (const style of ['swiss', 'magazine', 'editorial']) {
      await page.evaluate(s => setTheme(s), style);
      await expect(page.locator('.tile').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    }
    // tiles fade their background for 0.15 s, so wait for it to settle
    await expect.poll(() => page.locator('.tile').first().evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe('rgb(255, 255, 255)');
  });
});

test.describe('Intro text', () => {
  test('it is small, centred, and in the header above the rule; only on the start page', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, LANGS.de, { introSeen: true, view: 'landing' });
    const t = page.locator('.welcome-tagline');
    const size = await t.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeLessThanOrEqual(16);
    const box = await t.boundingBox();
    expect(box && Math.abs(box.x + box.width / 2 - 640) < 2).toBe(true);
    expect(await t.evaluate(el => !!el.closest('header'))).toBe(true);
    await page.locator('.tile[data-rubric="art"]').click();
    await expect(t).toBeHidden();
    await open(page, LYRICS.de);
    await expect(page.locator('.welcome-tagline')).toHaveCount(0);
  });

  test('it describes the person and the interests, not the list of formats', async ({ page }) => {
    for (const lang of ['de', 'en', 'tr']) {
      await open(page, LANGS[lang], { introSeen: true, view: 'landing' });
      const text = await page.locator('.welcome-tagline').innerText();
      expect(text, lang).not.toMatch(/podcasts?|videos?|videolar/i);
      expect(text.length, lang).toBeGreaterThan(80);
    }
  });
});

test.describe('Tiles all look the same', () => {
  for (const mode of ['tech', 'philosophy', 'art', 'about']) {
    test(`stored rubric ${mode}: no tile is underlined or framed differently`, async ({ page }) => {
      await open(page, LANGS.de, { mode, introSeen: true, view: 'landing' });
      await page.mouse.move(2, 2);
      const looks = await page.locator('.tile').evaluateAll(els => els.map(el => {
        const title = getComputedStyle(el.querySelector('.tile-title'));
        return [title.textDecorationLine, getComputedStyle(el).borderTopColor];
      }));
      for (const look of looks) expect(look).toEqual(looks[0]);
      expect(looks[0][0]).toBe('none');
    });
  }
});
