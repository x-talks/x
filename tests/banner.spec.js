// @ts-check
/**
 * Rubric banner pictures and the full-size lightbox
 */
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS, open } = require('./helpers');

// pictures are fetched over a real network when the suite runs against the live site
test.describe.configure({ timeout: 45_000 });
const PICTURE_WAIT = { timeout: 20_000 };

const BANNERS = {
  tech:       { natural: [3178, 2249] },
  philosophy: { natural: [3697, 2414] },
  art:        { natural: [1493, 640] },
};
// caption title and a word that must appear in the explanation, per language
const CAPTIONS = {
  en: { tech: ['The Solvay Conference, Brussels 1927', 'Einstein'], philosophy: ['The School of Athens, Raphael (1509–1511)', 'Plato'], art: ['Joan Miró, wall mosaic', 'music and dance'] },
  de: { tech: ['Die Solvay-Konferenz, Brüssel 1927', 'Einstein'], philosophy: ['Die Schule von Athen, Raffael (1509–1511)', 'Platon'], art: ['Joan Miró, Wandmosaik', 'Musik und Tanz'] },
  tr: { tech: ['Solvay Konferansı, Brüksel 1927', 'Einstein'], philosophy: ['Atina Okulu, Rafael (1509–1511)', 'Platon'], art: ['Joan Miró, duvar mozaiği', 'müzik ve dans'] },
};
const item = page => page.locator('.banner-item:visible');

/** Share of the picture's height that is visible inside the cropped banner (1 = whole picture). */
const visibleShare = page => page.locator('.banner-item:visible img').evaluate(img => {
  const box = img.getBoundingClientRect();
  const el = /** @type {HTMLImageElement} */ (img);
  const scale = Math.max(box.width / el.naturalWidth, box.height / el.naturalHeight);
  return box.height / (el.naturalHeight * scale);
});

test.describe('Rubric banner', () => {
  for (const [mode, info] of Object.entries(BANNERS)) {
    test(`${mode}: shows its own picture as a labelled button`, async ({ page }) => {
      await open(page, LANGS.en, { mode, introSeen: true });
      await expect(item(page)).toHaveCount(1);
      await expect(item(page)).toHaveAttribute('aria-label', `Click to enlarge: ${CAPTIONS.en[mode][0]}`);
      await expect(page.locator('.banner-item:visible img')).toHaveAttribute('alt', '');
      await expect.poll(() => item(page).locator('img').evaluate(i => /** @type {HTMLImageElement} */ (i).complete && /** @type {HTMLImageElement} */ (i).naturalWidth), PICTURE_WAIT).toBeGreaterThan(0);
    });
  }

  test('about me has no banner', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'about', introSeen: true });
    await expect(page.locator('#rubric-banner')).toBeHidden();
  });

  test('banner follows the rubric switch', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'tech', introSeen: true });
    for (const [mode, info] of Object.entries(BANNERS)) {
      await page.evaluate(m => switchMode(m), mode);
      await expect(item(page)).toHaveCount(1);
      await expect(item(page)).toHaveAttribute('data-title', CAPTIONS.de[mode][0]);
    }
  });

  test('on desktop more of each picture is visible than the old thin strip (>= 40%)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.en, { mode: 'tech', introSeen: true });
    for (const mode of Object.keys(BANNERS)) {
      await page.evaluate(m => switchMode(m), mode);
      await expect.poll(() => visibleShare(page), mode).toBeGreaterThanOrEqual(0.4);
      const box = await item(page).boundingBox();
      expect(box && box.height).toBeGreaterThanOrEqual(300);
      expect(box && box.width / box.height).toBeLessThan(4);
    }
  });

  test('on a phone the banner stays compact and inside the viewport', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await open(page, LANGS.tr, { mode: 'art', introSeen: true });
    const box = await item(page).boundingBox();
    expect(box && box.height >= 160 && box.height <= 420).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await ctx.close();
  });

  test('pictures are grayscale in the banner (dark mode darker)', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    expect(await item(page).locator('img').evaluate(i => getComputedStyle(i).filter)).toContain('grayscale(1)');
    await page.evaluate(() => toggleDark());
    expect(await item(page).locator('img').evaluate(i => getComputedStyle(i).filter)).toContain('brightness');
  });

  test('hint is translated', async ({ page }) => {
    for (const [lang, text] of [['de', 'Zum Vergrößern klicken'], ['en', 'Click to enlarge'], ['tr', 'Büyütmek için tıkla']]) {
      await open(page, LANGS[lang], { mode: 'art', introSeen: true });
      await expect(item(page).locator('.banner-hint')).toContainText(text);
    }
  });

  test('banner pictures shown by default are small files; the big ones wait for a click', async ({ page, request }) => {
    const images = [];
    page.on('request', r => { if (r.url().endsWith('.webp')) images.push(r.url()); });
    await open(page, LANGS.en, { mode: 'philosophy', introSeen: true });
    await page.waitForLoadState('load');
    const full = String(await item(page).getAttribute('data-full'));
    const small = String(await item(page).locator('img').getAttribute('src'));
    expect(images.some(u => u.endsWith(small.split('/').pop() || ''))).toBe(true);
    expect(images.some(u => u.endsWith(full.split('/').pop() || ''))).toBe(false);
    expect((await (await request.get(new URL(small, page.url()).toString())).body()).length).toBeLessThan(400 * 1024);
  });

  test('banner and lightbox exist only on the home page', async ({ page }) => {
    await open(page, LYRICS.en, { mode: 'art', introSeen: true });
    await expect(page.locator('#rubric-banner')).toHaveCount(0);
    await expect(page.locator('#banner-lightbox')).toHaveCount(0);
    await expect(page.locator('script[src*="/js/lightbox."]')).toHaveCount(0);
  });
});

test.describe('Picture descriptions behind an "i"', () => {
  const frame = page => page.locator('.banner-frame:visible');
  const info = page => frame(page).locator('.info-toggle');
  const caption = page => frame(page).locator('.banner-caption');

  for (const lang of ['en', 'de', 'tr']) {
    test(`${lang}: hidden at first; the "i" shows title and explanation, a second click hides them`, async ({ page }) => {
      await open(page, LANGS[lang], { mode: 'tech', introSeen: true });
      for (const [mode, [title, keyword]] of Object.entries(CAPTIONS[lang])) {
        await page.evaluate(m => switchMode(m), mode);
        await expect(info(page), mode).toHaveAttribute('aria-expanded', 'false');
        await expect(caption(page), mode).toBeHidden();
        await info(page).click();
        await expect(info(page)).toHaveAttribute('aria-expanded', 'true');
        await expect(caption(page).locator('strong')).toHaveText(title);
        await expect(caption(page)).toContainText(keyword);
        expect((await caption(page).innerText()).length, `${lang}/${mode} explanation`).toBeGreaterThan(120);
        await info(page).click();
        await expect(info(page)).toHaveAttribute('aria-expanded', 'false');
        await expect(caption(page)).toBeHidden();
      }
    });
  }

  test('the "i" is a real button inside the picture area, named in the language, and wired to its description', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.de, { mode: 'art', introSeen: true });
    expect(await info(page).evaluate(el => el.tagName)).toBe('BUTTON');
    await expect(info(page)).toHaveAttribute('aria-label', /^Beschreibung ein- oder ausblenden: /);
    const id = await info(page).getAttribute('aria-controls');
    expect(await caption(page).getAttribute('id')).toBe(id);
    const b = await info(page).boundingBox();
    const p = await item(page).boundingBox();
    expect(b && p && b.x >= p.x && b.x + b.width <= p.x + p.width && b.y >= p.y && b.y + b.height <= p.y + p.height).toBe(true);
    expect(b && b.width >= 28 && b.height >= 28).toBe(true);
  });

  test('keyboard: Tab reaches the "i", Enter and Space toggle it; clicking it does not open the full-screen view', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech', introSeen: true });
    await info(page).focus();
    await page.keyboard.press('Enter');
    await expect(caption(page)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(caption(page)).toBeHidden();
    await expect(page.locator('#banner-lightbox')).not.toHaveAttribute('open', '');
  });

  test('the description sits below its picture once opened; only the active rubric has one', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await info(page).click();
    await expect(page.locator('.banner-caption:visible')).toHaveCount(1);
    const picture = await item(page).boundingBox();
    const box = await caption(page).boundingBox();
    expect(picture && box && box.y >= picture.y + picture.height - 1 && box.y - (picture.y + picture.height) < 40).toBe(true);
  });

  test('about me shows no picture, no "i" and no description', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'about', introSeen: true });
    await expect(page.locator('.info-toggle:visible')).toHaveCount(0);
    await expect(page.locator('.banner-caption:visible')).toHaveCount(0);
  });

  test('on a small phone the "i" and the opened description fit without overflow', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();
    for (const mode of Object.keys(BANNERS)) {
      await open(page, LANGS.tr, { mode, introSeen: true });
      await info(page).click();
      const box = await caption(page).boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 320, mode).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), mode).toBe(false);
    }
    await ctx.close();
  });

  test('dark mode: the "i" stays visible and readable', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech', introSeen: true, dark: true });
    await info(page).click();
    const colours = await info(page).evaluate(el => { const s = getComputedStyle(el); return [s.color, s.backgroundColor]; });
    expect(colours[0]).not.toBe(colours[1]);
  });
});

test.describe('Descriptions in the full-screen view', () => {
  const dialog = page => page.locator('#banner-lightbox');
  const caption = page => page.locator('.lightbox-caption');
  const info = page => page.locator('.lightbox-info');

  test('the full-screen view starts with the picture only; the "i" shows and hides the description without closing', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, LANGS.de, { mode: 'philosophy', introSeen: true });
    await item(page).click();
    await expect(info(page)).toBeVisible();
    await expect(info(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(caption(page)).toBeHidden();
    await info(page).click();
    await expect(dialog(page)).toHaveAttribute('open', '');
    await expect(info(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(caption(page).locator('strong')).toHaveText(CAPTIONS.de.philosophy[0]);
    await expect(caption(page).locator('span')).toContainText('Platon');
    expect(await caption(page).evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
    await info(page).click();
    await expect(caption(page)).toBeHidden();
    await expect(dialog(page)).toHaveAttribute('open', '');
    await page.mouse.click(640, 360); // anywhere else still closes
    await expect(dialog(page)).not.toHaveAttribute('open', '');
  });

  test('every time it opens the description is hidden again, and the next picture brings its own text', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'tech', introSeen: true });
    await item(page).click();
    await info(page).click();
    await expect(caption(page).locator('strong')).toHaveText(CAPTIONS.en.tech[0]);
    await page.keyboard.press('Escape');
    await page.evaluate(() => switchMode('art'));
    await item(page).click();
    await expect(caption(page)).toBeHidden();
    await info(page).click();
    await expect(caption(page).locator('strong')).toHaveText(CAPTIONS.en.art[0]);
  });

  test('keyboard: the "i" is focusable and Escape closes the view', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).click();
    await info(page).focus();
    await page.keyboard.press('Enter');
    await expect(caption(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).not.toHaveAttribute('open', '');
  });

  test('on a phone in landscape the "i" and the close button do not overlap, and only the title shows', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).click();
    await info(page).click();
    await expect(page.locator('.lightbox-caption strong')).toBeVisible();
    await expect(page.locator('.lightbox-caption span')).toBeHidden();
    const a = await info(page).boundingBox();
    const b = await page.locator('.lightbox-close').boundingBox();
    expect(a && b && (a.x + a.width <= b.x || b.x + b.width <= a.x)).toBe(true);
  });
});

test.describe('Lightbox fits the screen', () => {
  const dialog = page => page.locator('#banner-lightbox');
  const shown = page => dialog(page).locator('img');
  const VIEWPORTS = [
    ['desktop', 1280, 720], ['large 4K screen', 2560, 1440], ['tablet portrait', 768, 1024],
    ['tablet landscape', 1024, 768], ['phone portrait', 390, 844], ['phone landscape', 844, 390], ['small phone', 320, 568],
  ];

  /** Where the picture is actually drawn (object-fit: contain inside the image box) and how big the screen is. */
  const drawn = page => shown(page).evaluate(img => {
    const el = /** @type {HTMLImageElement} */ (img);
    const box = el.getBoundingClientRect();
    const scale = Math.min(box.width / el.naturalWidth, box.height / el.naturalHeight);
    const width = el.naturalWidth * scale;
    const height = el.naturalHeight * scale;
    return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height,
      vw: window.innerWidth, vh: window.innerHeight, ratio: el.naturalWidth / el.naturalHeight };
  });

  /** Opens the banner of a rubric and waits until the sharp, full-resolution picture is there. */
  async function openLightbox(page, mode) {
    await open(page, LANGS.en, { mode, introSeen: true });
    await page.evaluate(m => switchMode(m), mode); // the stored rubric of an earlier call must not decide which picture opens
    await item(page).click();
    await expect(dialog(page)).toHaveAttribute('open', '');
    await expect.poll(() => shown(page).evaluate(i => /** @type {HTMLImageElement} */ (i).complete && /** @type {HTMLImageElement} */ (i).naturalWidth), PICTURE_WAIT).toBe(BANNERS[mode].natural[0]);
  }

  /** The picture is completely on screen, as large as the screen allows, undistorted, with nothing to scroll. */
  async function expectFitsScreen(page, label) {
    const d = await drawn(page);
    expect(d.left, `${label} left`).toBeGreaterThanOrEqual(-0.5);
    expect(d.top, `${label} top`).toBeGreaterThanOrEqual(-0.5);
    expect(d.left + d.width, `${label} right`).toBeLessThanOrEqual(d.vw + 0.5);
    expect(d.top + d.height, `${label} bottom`).toBeLessThanOrEqual(d.vh + 0.5);
    expect(Math.max(d.width / d.vw, d.height / d.vh), `${label} uses the screen`).toBeGreaterThanOrEqual(0.985);
    expect(Math.abs(d.width / d.height - d.ratio), `${label} aspect ratio`).toBeLessThan(0.01);
    const scrolls = await dialog(page).evaluate(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    expect(scrolls, `${label} needs scrolling`).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  }

  for (const [name, width, height] of VIEWPORTS) {
    test(`${name} (${width}x${height}): every picture opens complete on the whole screen, no scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const mode of Object.keys(BANNERS)) {
        await openLightbox(page, mode);
        await expectFitsScreen(page, `${name}/${mode}`);
        await page.keyboard.press('Escape');
        await expect(dialog(page)).not.toHaveAttribute('open', '');
      }
    });
  }

  test('it is the sharp full-resolution file, not the small banner picture', async ({ page }) => {
    for (const [mode, info] of Object.entries(BANNERS)) {
      await openLightbox(page, mode);
      await expect(shown(page)).toHaveAttribute('alt', CAPTIONS.en[mode][0]);
      expect(await shown(page).evaluate(i => /** @type {HTMLImageElement} */ (i).naturalHeight)).toBe(info.natural[1]);
      await page.keyboard.press('Escape');
    }
  });

  test('turning the phone or resizing the window keeps the picture fitted', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openLightbox(page, 'philosophy');
    await expectFitsScreen(page, 'portrait');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => (await drawn(page)).vw).toBe(844);
    await expectFitsScreen(page, 'landscape');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await expect.poll(async () => (await drawn(page)).vw).toBe(1920);
    await expectFitsScreen(page, 'desktop');
  });

  test('a small picture is enlarged to use a big screen', async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 });
    await openLightbox(page, 'art'); // 1493 x 640 original
    const d = await drawn(page);
    expect(d.width).toBeGreaterThan(2500);
  });

  test('the big file is only requested after the click', async ({ page }) => {
    const requested = [];
    page.on('request', r => { if (r.url().endsWith('.webp')) requested.push(r.url()); });
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    const full = String(await item(page).getAttribute('data-full'));
    await page.waitForLoadState('load');
    expect(requested.filter(u => u.endsWith(full.split('/').pop() || ''))).toHaveLength(0);
    await item(page).click();
    await expect.poll(() => requested.filter(u => u.endsWith(full.split('/').pop() || '')).length).toBe(1);
  });

  for (const mode of Object.keys(BANNERS)) {
    test(`${mode}: the picture stays black and white in the lightbox, also in dark mode`, async ({ page }) => {
      await openLightbox(page, mode);
      expect(await shown(page).evaluate(i => getComputedStyle(i).filter)).toContain('grayscale(1)');
      await page.keyboard.press('Escape');
      await page.evaluate(() => document.body.classList.add('dark'));
      await item(page).click();
      expect(await shown(page).evaluate(i => getComputedStyle(i).filter)).toContain('grayscale(1)');
    });
  }

  test('a click anywhere closes it: on the picture, on the edge, on the close button, or Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openLightbox(page, 'art');
    await shown(page).click();
    await expect(dialog(page)).not.toHaveAttribute('open', '');

    await item(page).click();
    await page.mouse.click(5, 5);
    await expect(dialog(page)).not.toHaveAttribute('open', '');

    await item(page).click();
    await dialog(page).locator('.lightbox-close').click();
    await expect(dialog(page)).not.toHaveAttribute('open', '');

    await item(page).click();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).not.toHaveAttribute('open', '');
  });

  test('closing returns focus to the picture and frees the big image', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(item(page)).toBeFocused();
    await expect(shown(page)).not.toHaveAttribute('src'); // the browser fires `close` asynchronously
  });

  test('the page behind does not scroll while it is open', async ({ page }) => {
    await open(page, LANGS.en, { mode: 'art', introSeen: true });
    await item(page).click();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');
  });

  test('the close button stays reachable on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await openLightbox(page, 'philosophy');
    await expect(page.locator('.lightbox-close')).toBeInViewport();
  });
});
