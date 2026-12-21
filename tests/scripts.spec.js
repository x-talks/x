// @ts-check
/**
 * Authoring helpers (no browser)
 */
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { formatLyrics } = require('../scripts/format-lyrics');
const { parseYoutubeId, slugify, frontMatter } = require('../scripts/new-video');

test.describe('format-lyrics', () => {
  test('restores lines and stanzas of the Turkish lyrics exactly as published', async () => {
    const published = fs.readFileSync('content/tr/lyrics/affettim-seni.tr.md', 'utf8').split('---\n')[2].trim();
    const runOn = 'Affettim seni, gel tut ellerimi,Gel de bir sor şu geceleri,Nasıl da titriyor sensiz ellerim,Dayanamıyor gözlerim.   Ah be gülüm,Gel de gül,Kalbime dokun, bir su serp.Sensiz çürümüş zamanım,Kalbime saplanmış sanki kurşun.';
    const [firstStanza, secondStanza] = published.split('\n\n');
    const formatted = formatLyrics(runOn).split('\n\n');
    expect(formatted[0]).toBe(firstStanza);
    // the author joined "Ah be gülüm," and "Gel de gül," into one line (4 lines per stanza); the words are the same
    expect(formatted[1].split(/\s+/)).toEqual(secondStanza.split(/\s+/));
  });

  test('keeps commas inside a line and never changes a word', async () => {
    const out = formatLyrics('Ben çok kez düştüm, her seferinde kalktım,Ama uzanan eller hep yabancıydı, anladım.');
    expect(out).toBe('Ben çok kez düştüm, her seferinde kalktım,\nAma uzanan eller hep yabancıydı, anladım.');
  });

  test('splits before Turkish capitals (Ç, İ, Ş, Ö, Ü, Ğ)', async () => {
    expect(formatLyrics('Bir,Çiçek.İlk,Şarkı?Özlem!Üzgün,Ğ')).toBe('Bir,\nÇiçek.\nİlk,\nŞarkı?\nÖzlem!\nÜzgün,\nĞ');
  });

  test('already formatted text is left alone', async () => {
    expect(formatLyrics('Line one,\nLine two\n\nNext stanza')).toBe('Line one,\nLine two\n\nNext stanza');
  });

  test('handles Windows line endings and surrounding whitespace', async () => {
    expect(formatLyrics('  A,\r\nB  \r\n')).toBe('A,\nB');
  });
});

test.describe('new-video', () => {
  const id = 'E9IxaEFtZH0';
  for (const url of [
    `https://www.youtube.com/watch?v=${id}&list=RDE9IxaEFtZH0&start_radio=1`,
    `https://youtu.be/${id}`, `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/watch?feature=share&v=${id}`,
  ]) {
    test(`extracts the id from ${url.slice(0, 50)}`, async () => expect(parseYoutubeId(url)).toBe(id));
  }

  test('rejects things that are not a YouTube video', async () => {
    expect(() => parseYoutubeId('https://example.com/watch?v=short')).toThrow();
    expect(() => parseYoutubeId('not a url')).toThrow();
  });

  test('slugify handles Turkish letters and symbols', async () => {
    expect(slugify('BLOK3 - AH BE GÜLÜM | AFETTİM SENİ (Created By FEGH,NAPERVA)')).toBe('blok3-ah-be-gulum-afettim-seni-created-by-fegh-naperva');
    expect(slugify('Çok güzel ışık')).toBe('cok-guzel-isik');
  });

  test('front matter matches the entry already on the site', async () => {
    const generated = frontMatter({ title: 'Affettim seni', date: '2026-12-02', mode: 'art', subsection: 'videos', id, slug: 'ah-be-gulum', lyrics: 'affettim-seni' });
    const existing = fs.readFileSync('content/de/youtube/ah-be-gulum.de.md', 'utf8');
    // credits, tags and description are added by hand after the script ran
    const norm = text => text.split('\n').filter(l => /^(title|date|mode|lyrics|subsection|series|youtube_id|slug):/.test(l)).sort().join('\n');
    expect(norm(generated)).toBe(norm(existing));
  });
});
