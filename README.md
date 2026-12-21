# Master Blog

Live at **https://x-talks.github.io/x/** — built with Hugo, three languages (Deutsch default, English, Türkçe).

Push to `main` → GitHub Actions builds and deploys to GitHub Pages (~1 minute). Hugo is pinned in `.github/workflows/static.yml`; keep it equal to your local version.

---

## Structure of the site

Four rubrics in the header toggle. Every entry belongs to one (`mode:` in front matter).

| Rubric | Sections (sub-sections) |
|---|---|
| **TECH** and **PHILOSOPHY** (same structure) | Blog (observations, findings) · Podcast (sessions, sources) · YouTube (shorts, videos) · Sources (internet, papers, books) |
| **ART** | YouTube (shorts, videos) · Music (instrumental, beats, acapella) · Lyrics · Dance |
| **ABOUT ME** | CV page |

Every rubric also has an **All** nav item that shows all of its sections. Empty blocks show "Coming soon". The home page opens with a tagline and one tile per rubric, then the three newest entries ("Latest"), then the chosen rubric with its banner picture (click it to see it full screen).

The structure lives in `data/structure.yaml`; labels per language in `i18n/{de,en,tr}.yaml`.

---

## Adding content

Recommended: open Claude Code in this project and use `/article` (German text → blog post), `/lyrics` (lyrics → original + translations) or `/video` (YouTube link). They create the DE, EN and TR files; see `AUTHORING.md`.

Manually: create `content/<lang>/<section>/<slug>.<lang>.md` for each language (`de`, `en`, `tr`), using the same `slug`. Example:

```markdown
---
title: "Example"
date: 2026-12-07
mode: tech              # tech | philosophy | art
subsection: observations # required for sections with sub-sections
series: "Daily"
slug: "example"
---

Text here.
```

The build fails with a clear error if `subsection` is missing or not one of the allowed values.

### Front matter reference

| Field | Used in | Notes |
|---|---|---|
| `title`, `date`, `mode`, `slug` | all | `date` is `YYYY-MM-DD` |
| `subsection` | blog, podcast, youtube, sources, music | `observations`/`findings` · `sessions`/`sources` · `shorts`/`videos` · `internet`/`papers`/`books` · `instrumental`/`beats`/`acapella` |
| `series`, `episode` | all | Series name and number within it |
| `tags` | all | `[tag1, tag2]` |
| `readtime`, `pullquote` | blog | e.g. `"5 min"`; hero quote in the sidebar |
| `images` | blog | List of `src` (under `static/`), `caption`, `position` (`top`/`bottom`/`inline-left`/`inline-right`) |
| `video_teaser`, `teaser_duration` | blog | HeyGen avatar teaser (`scripts/generate-teaser.sh`) |
| `audio_url`, `duration` | podcast | Hosted audio URL; e.g. `"42 min"` |
| `youtube_id`, `duration` | youtube | ID from the YouTube URL |
| `url` | sources | External link |
| `artist` | lyrics | Credit shown next to the date |

Lyrics: one stanza per paragraph, one line per source line.
The **About Me** CV is `content/<lang>/about/_index.<lang>.md`.

Images, logos and videos go in `static/resource/` (only `static/` is published).

---

## Quality gates

Every push and pull request runs the full Playwright suite in CI. A push to `main` deploys only if it passes, then the same suite runs against the live site. Restore point before the latest round: git tag `stable-2026-12-20`.

## Development

```bash
hugo server -p 1313 --baseURL http://localhost:1313/x/   # preview
hugo --minify -d /tmp/out                               # build check (must be warning-free)
npm test                                                # Playwright tests (own Hugo server)
BASE_URL=https://x-talks.github.io/x/ npm test          # same suite against the live site
```

## Project layout

```
hugo.toml            # site config, languages
data/structure.yaml  # rubrics, sections, sub-sections
i18n/                # translated labels (de, en, tr)
content/{de,en,tr}/  # Markdown content per language
layouts/             # Hugo templates
assets/              # css/, js/ (fingerprinted at build), images/ (resized at build)
static/              # resource/ (logo, intro video, share card) - published as is
scripts/             # generate-teaser.sh (HeyGen)
tests/               # Playwright specs
docs/superpowers/    # specs, plans, mockups (history)
```
