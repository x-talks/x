// @ts-check
/**
 * E2E Tests — rubrics (TECH / PHILOSOPHY / ART / ABOUT ME), sections, sub-sections
 */

const { test, expect } = require('@playwright/test');

const { BASE } = require('./helpers');
const URLS = { de: BASE, en: BASE + 'en/', tr: BASE + 'tr/' };
const LYRICS_URL = BASE + 'tr/lyrics/affettim-seni/';

const SECTIONS = {
  tech:       ['blog', 'podcast', 'youtube', 'sources'],
  philosophy: ['blog', 'podcast', 'youtube', 'sources'],
  art:        ['youtube', 'music', 'dance'],
  about:      ['about'],
};
const ALL_SECTIONS = ['blog', 'podcast', 'youtube', 'sources', 'music', 'dance', 'about'];

const SUBS = {
  blog: ['observations', 'findings'],
  podcast: ['sessions', 'sources'],
  youtube: ['shorts', 'videos'],
  sources: ['internet', 'papers', 'books'],
  music: ['instrumental', 'beats', 'acapella', 'lyrics'],
};

/** @param {import('@playwright/test').Page} page @param {string} url @param {string} mode */
async function openInMode(page, url, mode) {
  await page.addInitScript(m => { localStorage.setItem('mode', m); sessionStorage.setItem('intro-seen', '1'); sessionStorage.setItem('view', 'rubric'); }, mode);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
}

/** @param {import('@playwright/test').Browser} browser @param {string} url @param {string} mode */
async function overflowsOnSmallPhone(browser, url, mode) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
  const page = await ctx.newPage();
  await openInMode(page, url, mode);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await ctx.close();
  return overflow;
}

test.describe('Rubric toggle', () => {
  test('shows TECH / PHILOSOPHIE / KUNST / ÜBER MICH on the DE site', async ({ page }) => {
    await page.goto(URLS.de, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#mode-toggle .mode-label')).toHaveText(['TECH', 'PHILOSOPHIE', 'KUNST', 'ÜBER MICH']);
  });

  test('switchMode activates and persists the rubric', async ({ page }) => {
    await page.goto(URLS.de, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => switchMode('art'));
    await expect(page.locator('#mode-art')).toHaveClass(/active/);
    await expect(page.locator('#mode-tech')).not.toHaveClass(/active/);
    expect(await page.evaluate(() => localStorage.getItem('mode'))).toBe('art');
  });

  test('toggle fits a 320px phone without horizontal overflow', async ({ browser }) => {
    expect(await overflowsOnSmallPhone(browser, URLS.tr, 'about')).toBe(false);
  });
});

test.describe('Sections per rubric', () => {
  for (const [mode, shown] of Object.entries(SECTIONS)) {
    test(`${mode}: shows exactly its sections`, async ({ page }) => {
      await openInMode(page, URLS.de, mode);
      for (const id of ALL_SECTIONS) {
        const section = page.locator(`#${id}-section`);
        if (shown.includes(id)) await expect(section).toBeVisible();
        else await expect(section).toBeHidden();
      }
    });
  }
});

test.describe('Sub-sections', () => {
  for (const [section, subs] of Object.entries(SUBS)) {
    test(`${section} has sub-sections: ${subs.join(', ')}`, async ({ page }) => {
      await page.goto(URLS.en, { waitUntil: 'domcontentloaded' });
      const ids = await page.locator(`#${section}-section .block`).evaluateAll(els => els.map(e => e.id));
      expect(ids).toEqual(subs.map(s => `${section}-${s}`));
    });
  }

  test('dance has no sub-sections', async ({ page }) => {
    await page.goto(URLS.en, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#dance-section .block')).toHaveCount(1);
    await expect(page.locator('#dance-section .sub-title')).toHaveCount(0);
  });

  test('lyrics are a sub-section of music (last one), not a section of their own', async ({ page }) => {
    for (const [url, title] of [[URLS.de, 'Songtexte'], [URLS.en, 'Lyrics'], [URLS.tr, 'Şarkı Sözleri']]) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#lyrics-section')).toHaveCount(0);
      const subs = page.locator('#music-section .sub-title');
      expect((await subs.last().textContent())?.trim(), url).toBe(title);
      await expect(page.locator('#music-lyrics .entry-lyrics')).toHaveCount(1);
      await expect(page.locator('#music-instrumental .entry-lyrics')).toHaveCount(0);
    }
  });

  test('the lyrics sub-section is indented like the other sub-sections, and a section link to Lyrics does not exist', async ({ page }) => {
    await page.goto(URLS.en, { waitUntil: 'domcontentloaded' });
    const xs = await page.locator('#music-section .block').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().x)));
    expect(new Set(xs).size).toBe(1);
    expect(await page.locator('#nav-list li a').allTextContents()).not.toContain('Lyrics');
  });

  test('empty sub-sections show a coming-soon note, filled ones do not', async ({ page }) => {
    await openInMode(page, URLS.de, 'philosophy');
    await expect(page.locator('#blog-findings .empty-note')).toBeVisible();
    await expect(page.locator('#blog-observations .empty-note')).toBeHidden();
  });

  test('entries only appear in their own rubric', async ({ page }) => {
    await openInMode(page, URLS.de, 'art');
    await expect(page.locator('#blog-section .entry:visible')).toHaveCount(0);
    await expect(page.locator('#music-lyrics .entry:visible')).toHaveCount(1);
  });
});

test.describe('YouTube in ART', () => {
  for (const lang of ['de', 'en', 'tr']) {
    test(`${lang}: the music video is listed under YouTube → Videos`, async ({ page }) => {
      await openInMode(page, URLS[lang], 'art');
      const videos = page.locator('#youtube-videos');
      await expect(videos.locator('.entry')).toHaveCount(1);
      await expect(videos.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/E9IxaEFtZH0$/);
      await expect(videos.locator('.empty-note')).toBeHidden();
      await expect(page.locator('#youtube-shorts .empty-note')).toBeVisible();
    });
  }

  test('the art video does not show up in TECH or PHILOSOPHY', async ({ page }) => {
    for (const mode of ['tech', 'philosophy']) {
      await openInMode(page, URLS.de, mode);
      await expect(page.locator('#youtube-videos .entry:visible')).toHaveCount(0);
      await expect(page.locator('#youtube-videos .empty-note')).toBeVisible();
    }
  });
});

test.describe('Nav and "All"', () => {
  /** @param {import('@playwright/test').Page} page @param {string} mode */
  async function visibleNav(page, mode) {
    await openInMode(page, URLS.en, mode);
    return page.locator('#nav-list li:visible').allTextContents();
  }

  test('TECH nav: Blog, Podcast, YouTube, Sources, All', async ({ page }) => {
    expect(await visibleNav(page, 'tech')).toEqual(['Blog', 'Podcast', 'YouTube', 'Sources', 'All']);
  });

  test('ART nav: YouTube, Music, Lyrics, Dance, All', async ({ page }) => {
    expect(await visibleNav(page, 'art')).toEqual(['YouTube', 'Music', 'Dance', 'All']);
  });

  test('ABOUT ME nav: only All', async ({ page }) => {
    expect(await visibleNav(page, 'about')).toEqual(['All']);
  });

  test('a single section can be picked, and "All" restores the rubric only', async ({ page }) => {
    await openInMode(page, URLS.de, 'art');
    await page.evaluate(() => showCategory('dance'));
    await expect(page.locator('#music-lyrics')).toBeHidden();
    await expect(page.locator('#dance-section')).toBeVisible();
    await page.evaluate(() => showCategory('all'));
    for (const id of SECTIONS.art) await expect(page.locator(`#${id}-section`)).toBeVisible();
    await expect(page.locator('#blog-section')).toBeHidden();
  });

  test('collapsing a section hides its content without leaking other rubrics', async ({ page }) => {
    await openInMode(page, URLS.de, 'art');
    await page.evaluate(() => toggleSection(document.querySelector('#music-section h2')));
    await expect(page.locator('#music-lyrics .entry-lyrics')).toBeHidden();
    await page.evaluate(() => toggleSection(document.querySelector('#music-section h2')));
    await expect(page.locator('#music-lyrics .entry-lyrics')).toBeVisible();
    await expect(page.locator('#blog-section .entry:visible')).toHaveCount(0);
  });
});

test.describe('About Me rubric', () => {
  test('DE shows the CV, EN shows coming soon', async ({ page }) => {
    await openInMode(page, URLS.de, 'about');
    await expect(page.locator('#about-section .entry')).toBeVisible();
    await openInMode(page, URLS.en, 'about');
    await expect(page.locator('#about-section .empty-note')).toBeVisible();
  });
});

test.describe('Translated labels', () => {
  const cases = [
    ['de', 'MUSIK', 'Demnächst', /beobachtungen/i],
    ['en', 'MUSIC', 'Coming soon', /observations/i],
    ['tr', 'MÜZİK', 'Çok yakında', /gözlemler/i],
  ];
  for (const [lang, music, soon, observations] of cases) {
    test(`${lang}: section, sub-section and placeholder labels`, async ({ page }) => {
      await openInMode(page, URLS[String(lang)], 'art');
      expect(await page.locator('#music-section h2').innerText()).toBe(music);
      await expect(page.locator('#music-instrumental .empty-note')).toHaveText(String(soon));
      await page.evaluate(() => switchMode('tech'));
      await expect(page.locator('#blog-observations .sub-title')).toHaveText(observations);
    });
  }
});

test.describe('Lyrics entry', () => {
  for (const [lang, title] of [['de', 'Ich habe dir verziehen'], ['en', 'I have forgiven you'], ['tr', 'Affettim seni']]) {
    test(`${lang}: lyrics listed with title and artist credit`, async ({ page }) => {
      await openInMode(page, URLS[lang], 'art');
      const entry = page.locator('#music-lyrics .entry-lyrics');
      await expect(entry.locator('.entry-title')).toHaveText(title);
      await expect(entry.locator('.entry-meta')).toContainText('mr.sgsz');
    });
  }

  test('lyrics keep their line and stanza structure', async ({ page }) => {
    await openInMode(page, LYRICS_URL, 'art');
    const stanzas = page.locator('.entry-lyrics .entry-body p');
    expect(await stanzas.count()).toBeGreaterThanOrEqual(6);
    await expect(stanzas.first()).toHaveCSS('white-space', 'pre-line');
    expect(await stanzas.first().innerText()).toContain('\n');
  });

  test('lyrics page has no horizontal overflow on a small phone', async ({ browser }) => {
    expect(await overflowsOnSmallPhone(browser, LYRICS_URL, 'art')).toBe(false);
  });
});
