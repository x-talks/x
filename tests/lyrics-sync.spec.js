// @ts-check
/**
 * Lyrics scrolling in sync with the music video.
 * The YouTube IFrame API is replaced by a controllable fake, so the sync logic is tested exactly.
 */
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { LANGS, LYRICS } = require('./helpers');

const LABELS = ['0:08', '0:25', '0:47', '1:21', '1:34', '1:51', '2:13'];

/** Serves a fake YT API and an empty player frame; no real YouTube traffic. */
async function openWithFakePlayer(page, url) {
  await page.addInitScript(() => { localStorage.setItem('mode', 'art'); sessionStorage.setItem('intro-seen', '1'); });
  await page.route('**/www.youtube.com/iframe_api', route => route.fulfill({ contentType: 'text/javascript', body: `
    window.YT = { PlayerState: { PLAYING: 1, PAUSED: 2 }, Player: class {
      constructor(el, opts) { window.__player = this; this.events = opts.events; this.t = 0; }
      getCurrentTime() { return this.t; }
      seekTo(s) { this.t = s; }
      playVideo() { this.events.onStateChange({ data: 1 }); }
    } };
    window.onYouTubeIframeAPIReady();` }));
  await page.route('**/youtube-nocookie.com/**', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => /** @type {any} */ (window).__player);
}

/** Pretends the video plays at the given second. */
const playAt = (page, seconds) => page.evaluate(s => {
  const p = /** @type {any} */ (window).__player;
  p.t = s; p.events.onStateChange({ data: 1 });
}, seconds);

test.describe('Time data', () => {
  test('timestamps are one per stanza, increasing, and inside the video length (2:53)', async () => {
    const tr = fs.readFileSync('content/tr/lyrics/affettim-seni.tr.md', 'utf8');
    const times = JSON.parse(String((tr.match(/^timestamps:\s*(\[.*\])/m) || [])[1]));
    const stanzas = tr.split('---\n')[2].trim().split('\n\n');
    expect(times).toHaveLength(stanzas.length);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(new Set(times).size).toBe(times.length);
    expect(times[0]).toBeGreaterThanOrEqual(0);
    expect(times[times.length - 1]).toBeLessThan(173);
  });
});

test.describe('Synced lyrics', () => {
  for (const [lang, url] of Object.entries(LYRICS)) {
    test(`${lang}: player and a time button per stanza`, async ({ page }) => {
      await openWithFakePlayer(page, url);
      await expect(page.locator('#lyrics-player')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/E9IxaEFtZH0\?enablejsapi=1/);
      const buttons = page.locator('.lyrics-time');
      await expect(buttons).toHaveText(LABELS.map(l => `▶ ${l}`));
      await expect(page.locator('.lyrics-stanza')).toHaveCount(7);
      const aria = await buttons.first().getAttribute('aria-label');
      expect(aria).toBe({ de: 'Ab 0:08 abspielen', en: 'Play from 0:08', tr: '0:08 noktasından oynat' }[lang]);
    });
  }

  test('the stanza being sung is highlighted and the rest are dimmed', async ({ page }) => {
    await openWithFakePlayer(page, LYRICS.en);
    await expect(page.locator('.lyrics-stanza.is-current')).toHaveCount(0);

    await playAt(page, 3); // intro, before the first stanza
    await expect(page.locator('.entry-lyrics')).toHaveClass(/is-playing/);
    await expect(page.locator('.lyrics-stanza.is-current')).toHaveCount(0);

    for (const [seconds, index] of [[8, 0], [30, 1], [50, 2], [100, 4], [140, 6], [170, 6]]) {
      await playAt(page, seconds);
      await expect(page.locator('.lyrics-stanza.is-current')).toHaveCount(1);
      await expect(page.locator('.lyrics-stanza').nth(index)).toHaveClass(/is-current/);
    }
    // dimming fades in over 0.3s, so wait for the final value
    await expect.poll(() => page.locator('.lyrics-stanza').first().evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
  });

  test('the current stanza scrolls into view', async ({ page }) => {
    await openWithFakePlayer(page, LYRICS.de);
    await playAt(page, 140);
    await expect(page.locator('.lyrics-stanza').nth(6)).toBeInViewport({ ratio: 0.8 });
  });

  test('pausing removes the dimming but keeps the position', async ({ page }) => {
    await openWithFakePlayer(page, LYRICS.tr);
    await playAt(page, 50);
    await page.evaluate(() => /** @type {any} */ (window).__player.events.onStateChange({ data: 2 }));
    await expect(page.locator('.entry-lyrics')).not.toHaveClass(/is-playing/);
    await expect(page.locator('.lyrics-stanza').nth(2)).toHaveClass(/is-current/);
  });

  test('clicking a time button seeks the video and starts playback', async ({ page }) => {
    await openWithFakePlayer(page, LYRICS.en);
    await page.locator('.lyrics-time').nth(3).click();
    expect(await page.evaluate(() => /** @type {any} */ (window).__player.t)).toBe(81);
    await expect(page.locator('.entry-lyrics')).toHaveClass(/is-playing/);
    await expect(page.locator('.lyrics-stanza').nth(3)).toHaveClass(/is-current/);
  });

  test('time buttons work with the keyboard', async ({ page }) => {
    await openWithFakePlayer(page, LYRICS.de);
    await page.locator('.lyrics-time').nth(1).focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => /** @type {any} */ (window).__player.t)).toBe(25);
  });

  test('works together with the original/translation view', async ({ page }) => {
    await openWithFakePlayer(page, LYRICS.de);
    await page.locator('.lyrics-toggle').click();
    await playAt(page, 100);
    const stanza = page.locator('.lyrics-stanza').nth(4);
    await expect(stanza).toHaveClass(/is-current/);
    await expect(stanza.locator('.lyrics-original')).toBeVisible();
  });
});

test.describe('Where the sync is (not) active', () => {
  test('home page lists have no player, no time buttons and do not load the YouTube API', async ({ page }) => {
    const requested = [];
    page.on('request', r => { if (r.url().includes('iframe_api')) requested.push(r.url()); });
    await page.addInitScript(() => { localStorage.setItem('mode', 'art'); sessionStorage.setItem('intro-seen', '1'); });
    for (const url of Object.values(LANGS)) {
      await page.goto(url, { waitUntil: 'load' });
      await expect(page.locator('#lyrics-player')).toHaveCount(0);
      await expect(page.locator('.lyrics-time')).toHaveCount(0);
    }
    expect(requested).toEqual([]);
  });

  test('the player stays visible while reading further down (sticky) on a phone, without overflow', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
    const page = await ctx.newPage();
    await openWithFakePlayer(page, LYRICS.tr);
    await page.locator('.lyrics-stanza').nth(5).scrollIntoViewIfNeeded();
    const box = await page.locator('.lyrics-player').boundingBox();
    expect(box && box.y >= -1 && box.y < 20).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    await ctx.close();
  });
});
