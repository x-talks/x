---
name: video
description: Use when the user types /video or gives a YouTube link to publish. Creates the DE/EN/TR YouTube entries (title fetched automatically) under the right rubric and optionally links them to lyrics.
---

# /video — publish a YouTube video

1. **Collect** (ask only what is missing): the YouTube URL; the rubric `mode` (`art` default; `tech` or `philosophy` possible); the sub-section (`videos` default, `shorts` for short clips); optionally the slug of matching lyrics under `content/<lang>/lyrics/` to link as `lyrics:`.
2. **Run** (title is fetched from YouTube's public oEmbed endpoint, nothing else is sent):
   ```bash
   node scripts/new-video.js "<url>" [--mode art] [--subsection videos] [--lyrics <lyrics-slug>] [--slug <slug>] [--title "<title>"]
   ```
   It creates `content/{de,en,tr}/youtube/<slug>.<lang>.md` and refuses to overwrite existing files. Playlist parts of the URL (`list=`, `start_radio=`) are ignored.
3. **If the video belongs to lyrics**, also add `video: <slug>` to the three lyrics files so both pages link to each other.
4. Ask for: the real publication date (the script uses today), a short description (goes in the body, one version per language), and credits. Credits go in the front matter of all three files, translated labels come from `i18n` (`credit_lyrics|beats|voice|video`):
   ```yaml
   credits:
     - {role: lyrics, name: "mr.sgsz"}
     - {role: beats, name: "..."}
   ```
5. **Verify** with `npm test`, then commit as `feat: add video "<title>"`. **Do not push until the user confirms.**
