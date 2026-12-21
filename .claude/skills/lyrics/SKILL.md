---
name: lyrics
description: Use when the user types /lyrics or pastes song lyrics to publish. Restores line/stanza breaks, creates the lyrics entry in DE/EN/TR (original + two translations) under ART → Music → Lyrics, and optionally links it to a music video.
---

# /lyrics — publish song lyrics in three languages

Lyrics live in `content/<lang>/lyrics/<slug>.<lang>.md`, one file per language, **same slug**. Look at `content/tr/lyrics/affettim-seni.tr.md` (original) and `content/de/lyrics/affettim-seni.de.md` (translation) as the reference.

## Steps

1. **Collect** (ask only what is missing, one short question at a time):
   - the lyrics text, and its **original language** (de / en / tr)
   - title (default: first line), artist credit (default: `mr.sgsz`, as in the existing lyrics)
   - optional: slug of an existing music video entry under `content/<lang>/youtube/` to link as `video:`
2. **Format the original**: pipe pasted run-on text through `node scripts/format-lyrics.js` (it restores lines at `,.?!` + capital letter and stanzas at triple spaces). Then read the result and fix stanza grouping by hand where the chorus/bridge are obvious. **Never change a word of the original.**
3. **Translate** into the two other languages:
   - same number of stanzas and same number of lines per stanza as the original (the site pairs stanzas side by side and falls back to plain text when counts differ)
   - poetic but faithful; keep wordplay when possible and tell the user where it could not be kept
   - proper international words stay as they are
4. **Write the three files** with this front matter (series is translated: `Lyrics` / `Songtexte` / `Şarkı Sözleri`):
   ```yaml
   ---
   title: "<title in this language>"
   date: <today YYYY-MM-DD, or the date the user gives>
   mode: art
   original_lang: <orig>      # only in the two translation files
   video: <youtube-slug>      # only if linked; add `lyrics: <slug>` to the video entries too
   series: "<Lyrics|Songtexte|Şarkı Sözleri>"
   artist: "<artist>"
   tags: [lyrics]
   slug: "<shared-slug>"
   ---
   ```
   Optional `timestamps: [s1, s2, ...]` (start second of every stanza) goes in the **original** file only; if the song is linked to a video, offer to estimate them from the video length (public watch page) and say clearly they are estimates.
5. **Show the translations to the user and wait for corrections** before committing.
6. **Verify**: `npm test` must pass (stanza pairing is tested for the existing song; for a new song also open the page and check the toggle).
7. Commit as `feat: add lyrics "<title>" (de/en/tr)`. **Do not push until the user confirms.**
