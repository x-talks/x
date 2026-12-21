# Authoring Guide

This guide explains how to write and publish a new article on mr.sgsz.

---

## How to write a new article

### 1. Write your text in German

Write freely — no template, no structure required. Use any tool you like:
- Apple Notes, Notion, Word
- Voice memo → transcribe
- Directly in a message to Claude

Your text can be raw thoughts, a draft, or a finished piece. The pipeline handles structuring.

### 2. Open Claude Code in this project

```bash
cd ~/My_X/x
claude
```

### 3. Trigger the article pipeline

Type `/article` and paste your German text:

```
/article

[paste your German text here]
```

### 4. Answer the mode question

Claude will ask: **TECH oder PHILOSOPHY?**

- **TECH** — technology, career, systems, tools, work
- **PHILOSOPHY** — mindset, worldview, observations, meaning

### 5. Complete the structure dialogue

Claude extracts 5 sections from your text and asks targeted questions in German for any gaps. Answer one at a time. The dialogue ends when all 5 sections are solid.

The 5 sections:
1. **Hook** — one striking sentence naming the phenomenon
2. **Context** — why this matters now
3. **Core argument** — your main thesis
4. **Exploration** — examples, stories, evidence
5. **So what** — what should the reader take away

### 6. Confirm the structure

Claude shows you the extracted structure. Say **ja** to proceed.

### 7. Claude generates and commits 3 language versions

- `content/de/blog/[slug].de.md` — German (your voice)
- `content/en/blog/[slug].en.md` — English (culturally adapted)
- `content/tr/blog/[slug].tr.md` — Turkish (culturally adapted)

### 8. Push to publish

```bash
git push
```

GitHub Actions deploys automatically. Live in ~2 minutes at https://x-talks.github.io/x/

---

## Rubrics, sections and sub-sections

The header toggle has four rubrics. Every entry belongs to exactly one, set via `mode:` in the front matter.

| Rubric (`mode:`) | Sections |
|---|---|
| `tech`, `philosophy` (same structure) | Blog, Podcast, YouTube, Sources |
| `art` | YouTube, Music (with Instrumental, Beats, Acapella, **Lyrics**), Dance |
| `about` | About Me (the CV page) |

Sections with sub-sections need a matching `subsection:` in the front matter. The build fails with a clear error if it is missing or unknown.

| Section | `subsection:` |
|---|---|
| blog | `observations`, `findings` |
| podcast | `sessions`, `sources` |
| youtube | `shorts`, `videos` |
| sources | `internet`, `papers`, `books` |
| music | `instrumental`, `beats`, `acapella` |
| lyrics | none (stays `content/<lang>/lyrics/`; shown as the last sub-section of Music, see `parent: music` in `data/structure.yaml`) |
| dance | none |

The structure (rubrics, sections, sub-sections) lives in `data/structure.yaml`; the labels per language in `i18n/{de,en,tr}.yaml`. Every rubric also has an "All" nav item that lists all of its sections.

The pipeline sets `mode` from your Step 4 answer and asks for the Blog sub-section.

---

## Lyrics and videos

- `/lyrics` — paste lyrics in any language; it restores line/stanza breaks (`scripts/format-lyrics.js`), creates the original plus two translations under ART → Lyrics, and links a music video if you give one. You review the translations before anything is committed.
- `/video` — give a YouTube URL; it creates the DE/EN/TR entries under ART → YouTube → Videos (`scripts/new-video.js`, title via YouTube oEmbed).
- A lyrics file with `original_lang: tr` shows a "Show original" toggle; `video: <slug>` on lyrics and `lyrics: <slug>` on the video link the two pages.
- **Synced lyrics:** put `timestamps: [8, 25, 47, ...]` (start second of each stanza, one number per stanza) in the **original-language** lyrics file. The lyrics page then shows the video, highlights and scrolls to the stanza being sung, and every stanza has a time button that jumps there; the translations reuse the same times. The values for "Affettim seni" are the author's timing (9 stanzas of 4 lines); to correct one, change that number in the original file (the time buttons make checking easy).
- Music entries: `audio_url`, `duration`, `artist`, `subsection: instrumental|beats|acapella` (player + download link). Dance entries: `youtube_id` or `video_url`, optional `track: <music-slug>`.

## Content types

Articles go in `content/de/blog/`. The same pipeline applies to other content types with minor variations:
- Podcast entries → `content/de/podcast/`
- YouTube entries → `content/de/youtube/`
- Source references → `content/de/sources/`

For non-blog content, tell Claude the type when triggering: `/article podcast` or `/article source`.
