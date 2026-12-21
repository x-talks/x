// @ts-check
const { expect } = require('@playwright/test');

// Local dev server by default; BASE_URL=https://x-talks.github.io/x/ runs the suite against the live site
const BASE = process.env.BASE_URL || 'http://localhost:1313/x/';
const ORIGIN = new URL(BASE).origin;
const LANGS = { de: BASE, en: BASE + 'en/', tr: BASE + 'tr/' };
const LYRICS = { de: BASE + 'lyrics/affettim-seni/', en: BASE + 'en/lyrics/affettim-seni/', tr: BASE + 'tr/lyrics/affettim-seni/' };

/** Real user flow: press play, then skip. Leaves the intro dismissed for the session. */
async function skipIntro(page) {
  await page.click('#play-icon');
  await page.waitForSelector('#skip-intro.visible');
  await page.click('#skip-intro');
  await expect(page.locator('#intro-container')).toBeHidden();
}

/** Opens a URL with a stored rubric (optionally dark theme, intro already skipped) before any script runs. */
async function open(page, url, { mode = 'tech', dark = false, introSeen = true, view = 'rubric' } = {}) {
  await page.addInitScript(([m, d, seen, v]) => {
    if (!localStorage.getItem('mode')) localStorage.setItem('mode', m);
    if (d && !localStorage.getItem('theme')) localStorage.setItem('theme', 'dark');
    if (seen) sessionStorage.setItem('intro-seen', '1'); // opt-out hook: no intro, so the test can click the page
    if (v && !sessionStorage.getItem('view')) sessionStorage.setItem('view', v); // only the first page of a tab: later pages set it themselves; 'rubric': a rubric is open (the start page shows only the tiles); null: untouched
  }, [mode, dark, introSeen, view]);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
}

/** Clicks a language link in the header and waits until the new language page is shown. */
async function switchLanguage(page, lang) {
  await page.click('#lang-button'); // the languages live in a menu
  await page.click(`#lang-list a[hreflang="${lang}"]`);
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await page.waitForLoadState('domcontentloaded');
}

/** Collects JS errors and failed requests of our own origin so a test can assert there were none. */
function watchErrors(page) {
  /** @type {string[]} */
  const errors = [];
  const ours = url => url.startsWith(ORIGIN);
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && ours(m.location().url || BASE)) errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => {
    if (ours(r.url()) && r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push('requestfailed: ' + r.url());
  });
  page.on('response', r => { if (ours(r.url()) && r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  return errors;
}

/** The Latest list is collapsed at first: open it (if it is not open already). */
async function openLatest(page) {
  if (!(await page.locator('#latest').evaluate(el => /** @type {HTMLDetailsElement} */ (el).open))) await page.locator('#latest summary').click();
}

module.exports = { openLatest, BASE, ORIGIN, LANGS, LYRICS, skipIntro, open, switchLanguage, watchErrors };
