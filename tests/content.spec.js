// @ts-check
/**
 * Content hygiene: no dead placeholders, language of entries, intro video quality
 */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { BASE, LANGS, open } = require('./helpers');

/** All Markdown files under content/ */
function contentFiles(dir = 'content') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? contentFiles(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []);
}

test.describe('No dead placeholders', () => {
  test('front matter has no "#" links, no meme video id and no empty media fields', async () => {
    for (const file of contentFiles()) {
      const text = fs.readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/^(url|audio_url|video_url):\s*"?#"?\s*$/m);
      expect(text, file).not.toContain('dQw4w9WgXcQ');
      expect(text, file).not.toMatch(/^(url|audio_url|video_url|youtube_id):\s*(""|'')?\s*$/m);
    }
  });

  test('rendered pages contain no audio player or link that points nowhere', async ({ page }) => {
    for (const url of [LANGS.de, BASE + 'podcast/', BASE + 'sources/']) {
      await open(page, url, { mode: 'tech' });
      await expect(page.locator('audio source[src="#"]')).toHaveCount(0);
      await expect(page.locator('.entry-link[href="#"]')).toHaveCount(0);
    }
  });

  test('every embedded YouTube video has a real 11-character id', async ({ page }) => {
    for (const lang of Object.keys(LANGS)) {
      await open(page, LANGS[lang], { mode: 'art' });
      const srcs = await page.locator('iframe.entry-embed').evaluateAll(f => f.map(x => x.getAttribute('src') || ''));
      for (const src of srcs) expect(src).toMatch(/youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/);
    }
  });
});

test.describe('Entries are in their page language', () => {
  test('German placeholder entries are German', async ({ page }) => {
    await open(page, LANGS.de, { mode: 'philosophy' });
    const titles = (await page.locator('.entry-title').allTextContents()).join(' | ');
    expect(titles).toContain('Die Architektur des Alltäglichen');
    expect(titles).toContain('Über die Natur alltäglicher Phänomene');
    expect(titles).not.toMatch(/\b(the|of|on)\b/i);
    await open(page, LANGS.de, { mode: 'tech' });
    const tech = (await page.locator('.entry-title').allTextContents()).join(' | ');
    expect(tech).toContain('Der Produktivitätsfalle entkommen');
    expect(tech).toContain('Systeme denken nicht');
  });
});

test.describe('Intro video', () => {
  const FILE = 'static/resource/video/intro-de.mp4';

  test('is small enough for mobile data and streams before it is fully downloaded', async () => {
    expect(fs.statSync(FILE).size).toBeLessThan(5 * 1024 * 1024);
    const head = fs.readFileSync(FILE).subarray(0, 64 * 1024);
    const moov = head.indexOf('moov');
    expect(moov, 'moov atom must be at the start (faststart)').toBeGreaterThan(-1);
    const mdat = fs.readFileSync(FILE).indexOf('mdat');
    expect(moov).toBeLessThan(mdat);
  });

  test('the browser can read it: portrait 364x640, about a minute long', async ({ page }) => {
    await open(page, LANGS.de);
    const info = await page.evaluate(src => new Promise(resolve => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => resolve({ w: v.videoWidth, h: v.videoHeight, d: v.duration });
      v.onerror = () => resolve({ error: true });
      v.src = src;
    }), BASE + 'resource/video/intro-de.mp4');
    expect(info).toMatchObject({ w: 364, h: 640 });
    expect(/** @type {any} */ (info).d).toBeGreaterThan(55);
    expect(/** @type {any} */ (info).d).toBeLessThan(62);
  });
});
