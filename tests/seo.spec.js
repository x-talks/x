// @ts-check
/**
 * Share cards and SEO: description, canonical, hreflang, Open Graph, Twitter card
 */
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, LYRICS, open } = require('./helpers');

/** @param {import('@playwright/test').Page} page @param {string} selector @param {string} attr */
const attr = (page, selector, attr) => page.locator(selector).first().getAttribute(attr);

const PAGES = [
  ['de home', LANGS.de, 'de_DE'], ['en home', LANGS.en, 'en_US'], ['tr home', LANGS.tr, 'tr_TR'],
  ['de lyrics', LYRICS.de, 'de_DE'], ['en lyrics', LYRICS.en, 'en_US'], ['tr lyrics', LYRICS.tr, 'tr_TR'],
];

test.describe('Share cards', () => {
  for (const [name, url, locale] of PAGES) {
    test(`${name}: description, canonical, Open Graph and Twitter card`, async ({ page }) => {
      await open(page, url);
      expect((await attr(page, 'meta[name="description"]', 'content'))?.length).toBeGreaterThan(20);
      expect(await attr(page, 'link[rel="canonical"]', 'href')).toBe(url);
      expect(await attr(page, 'meta[property="og:url"]', 'content')).toBe(url);
      expect(await attr(page, 'meta[property="og:locale"]', 'content')).toBe(locale);
      expect(await attr(page, 'meta[property="og:title"]', 'content')).toContain('Master Blog');
      expect(await attr(page, 'meta[property="og:description"]', 'content')).toBe(await attr(page, 'meta[name="description"]', 'content'));
      expect(await attr(page, 'meta[name="twitter:card"]', 'content')).toBe('summary_large_image');
      expect(await attr(page, 'meta[property="og:type"]', 'content')).toBe(name.includes('lyrics') ? 'article' : 'website');
    });
  }

  test('share image exists, is a 1200x630 JPEG, and is referenced absolutely', async ({ page, request }) => {
    await open(page, LANGS.en);
    const image = String(await attr(page, 'meta[property="og:image"]', 'content'));
    expect(image).toMatch(/^https?:\/\//);
    expect(await attr(page, 'meta[name="twitter:image"]', 'content')).toBe(image);
    expect(await attr(page, 'meta[property="og:image:width"]', 'content')).toBe('1200');
    expect(await attr(page, 'meta[property="og:image:height"]', 'content')).toBe('630');
    // the dev server serves the same path under the local origin
    const res = await request.get(BASE + 'resource/image/og-card.jpg');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('image/jpeg');
  });

  test('lyrics description is the start of the lyrics in the page language', async ({ page }) => {
    for (const [url, start] of [[LYRICS.de, 'Ich habe dir verziehen'], [LYRICS.en, 'I have forgiven you'], [LYRICS.tr, 'Affettim seni']]) {
      await open(page, url);
      expect(await attr(page, 'meta[name="description"]', 'content')).toContain(start);
    }
  });
});

test.describe('Language alternates', () => {
  test('home and lyrics pages declare de, en, tr and x-default', async ({ page }) => {
    for (const [url, expected] of [[LANGS.tr, LANGS], [LYRICS.en, LYRICS]]) {
      await open(page, url);
      const alts = await page.locator('link[rel="alternate"][hreflang]').evaluateAll(
        links => Object.fromEntries(links.map(l => [l.getAttribute('hreflang'), l.getAttribute('href')])));
      expect(alts).toEqual({ de: expected.de, en: expected.en, tr: expected.tr, 'x-default': expected.de });
    }
  });

  test('a page without translations declares only itself', async ({ page }) => {
    const url = BASE + 'blog/the-architecture-of-the-everyday/';
    await open(page, url);
    const hreflangs = await page.locator('link[rel="alternate"][hreflang]').evaluateAll(l => l.map(x => x.getAttribute('hreflang')));
    expect(hreflangs.sort()).toEqual(['de', 'x-default']);
  });
});
