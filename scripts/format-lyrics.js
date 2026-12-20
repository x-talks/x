#!/usr/bin/env node
// Restores line and stanza breaks in lyrics that were pasted as one run-on line.
//   - three or more spaces  -> stanza break
//   - punctuation (, . ? !) directly followed by a capital letter -> new line
// Usage: node scripts/format-lyrics.js < pasted.txt
const STANZA = '\u0000';

function formatLyrics(raw) {
  const text = raw.replace(/\r\n?/g, '\n').trim();
  if (text.includes('\n')) return text.replace(/\n{3,}/g, '\n\n'); // already formatted
  return text
    .replace(/ {3,}/g, STANZA)
    .replace(/(?<=[,.?!])(?=\p{Lu})/gu, '\n')
    .split(STANZA)
    .map(stanza => stanza.trim())
    .join('\n\n');
}

if (require.main === module) {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => { input += chunk; });
  process.stdin.on('end', () => process.stdout.write(formatLyrics(input) + '\n'));
}

module.exports = { formatLyrics };
