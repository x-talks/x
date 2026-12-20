#!/usr/bin/env node
// Creates the DE/EN/TR entries for a YouTube video.
//   node scripts/new-video.js <youtube-url> [--slug s] [--subsection videos|shorts]
//        [--mode art|tech|philosophy] [--lyrics slug] [--title "..."]
// The title is fetched from YouTube's public oEmbed endpoint unless --title is given.
const fs = require('fs');
const path = require('path');

const LANGS = ['de', 'en', 'tr'];

function parseYoutubeId(url) {
  const match = String(url).match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})(?:[^A-Za-z0-9_-]|$)/);
  if (!match) throw new Error(`Not a YouTube video URL: ${url}`);
  return match[1];
}

function slugify(text) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function frontMatter({ title, date, mode, subsection, id, slug, lyrics }) {
  const lines = ['---', `title: ${JSON.stringify(title)}`, `date: ${date}`, `mode: ${mode}`];
  if (lyrics) lines.push(`lyrics: ${lyrics}`);
  lines.push(`subsection: ${subsection}`, 'series: "Video"', `youtube_id: ${JSON.stringify(id)}`, `slug: ${JSON.stringify(slug)}`, '---', '');
  return lines.join('\n');
}

async function fetchTitle(url) {
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error(`oEmbed failed (${res.status}) - pass --title manually`);
  return (await res.json()).title;
}

function parseArgs(argv) {
  const [url, ...rest] = argv;
  const opts = { mode: 'art', subsection: 'videos' };
  for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, '')] = rest[i + 1];
  return { url, opts };
}

async function main() {
  const { url, opts } = parseArgs(process.argv.slice(2));
  if (!url) throw new Error('Usage: node scripts/new-video.js <youtube-url> [--slug s] [--subsection videos|shorts] [--mode art] [--lyrics slug] [--title t]');
  const id = parseYoutubeId(url);
  const title = opts.title || await fetchTitle(`https://www.youtube.com/watch?v=${id}`);
  const slug = opts.slug || slugify(title);
  const content = frontMatter({ title, date: new Date().toISOString().slice(0, 10), mode: opts.mode, subsection: opts.subsection, id, slug, lyrics: opts.lyrics });
  for (const lang of LANGS) {
    const dir = path.join('content', lang, 'youtube');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${slug}.${lang}.md`);
    if (fs.existsSync(file)) throw new Error(`Refusing to overwrite ${file}`);
    fs.writeFileSync(file, content);
    console.log('created', file);
  }
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });

module.exports = { parseYoutubeId, slugify, frontMatter };
