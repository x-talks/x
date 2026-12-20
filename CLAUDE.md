# Master Blog — Project Conventions

## Project Overview
Multilingual (de default, en, tr) personal blog/media site built with **Hugo**. Vanilla JS/CSS, no npm runtime dependencies (npm is used only for Playwright tests).
Deployed to GitHub Pages (`gh-pages` branch) on every push to `main` via `.github/workflows/static.yml`.
Hugo is pinned in the workflow (`hugo-version`) and must match the local version — bump both together.

## File Structure
```
hugo.toml                 # Site config, 3 languages (content/<lang>)
content/{de,en,tr}/       # Markdown content: blog, podcast, youtube, sources, about
layouts/                  # Hugo templates (_default/baseof.html, partials/entry-*.html)
static/css/style.css      # All site styles (editorial/swiss/magazine themes + dark mode)
static/js/script.js       # Nav, themes, dark mode, intro video, teaser overlay
static/js/modes.js        # Rubric toggle, section filtering
data/structure.yaml       # Rubrics, sections, sub-sections
i18n/{de,en,tr}.yaml      # Translated labels
static/resource/{image,video}/  # Served assets (only this location is published)
scripts/generate-teaser.sh      # HeyGen teaser video automation (needs .env)
AUTHORING.md                    # Content authoring; the `/article` skill drives the pipeline
tests/e2e.spec.js         # Playwright e2e (starts `hugo server` itself)
docs/superpowers/         # Specs and plans (history, not a live to-do list)
```

## Rubrics, sections and sub-sections
- Header toggle (four rubrics): TECH / PHILOSOPHY / ART / ABOUT ME. Entry front matter: `mode: tech|philosophy|art|about`.
- Structure is data: `data/structure.yaml` (rubrics, sections, which rubrics show them, sub-sections). `layouts/index.html` and the nav are generated from it. Labels live in `i18n/{de,en,tr}.yaml` (translated; international words like Blog, Podcast, YouTube, Beats, Acapella stay as is). Add a key to all three files when adding a label.
- Sections with sub-sections need `subsection:` in front matter; the build errors otherwise (guard in `layouts/index.html`). Each section names a partial in `data/structure.yaml`; `entry-music.html` and `entry-dance.html` don't exist yet — create them when the first entry is added.
- Every block (sub-section, or section without sub-sections) shows a "Coming soon" note when it has no entry in the active rubric. Every rubric nav ends with "All".
- Rubric logic lives in `static/js/modes.js` (`switchMode`, `showCategory`, `toggleSection`); `script.js` holds the rest.
- ALL user-visible text (labels, buttons, aria-labels, dates) goes through `i18n` keys in all three files, dates via `time.Format ":date_long"`; a test fails if keys differ or English leaks into DE/TR.
- Language switcher links to the translated version of the current page (home as fallback). Intro overlay shows once per browser session (`sessionStorage`).
- Asset paths in JS must be root-relative via `document.body.dataset.base` (never relative: EN/TR/entry pages live in sub-paths).
- Entry pages (single/list) show their content unfiltered; rubric/nav clicks there navigate to the home page.
- Lyrics: one stanza per Markdown paragraph, one line per source line (CSS `white-space: pre-line`); translate `series` per language.

## Commands
- Dev: `hugo server -p 1313 --baseURL http://localhost:1313/x/`
- Build check: `hugo --minify -d /tmp/out` (must be warning-free)
- Tests: `npm test` (starts its own Hugo server; stop any `hugo server` on :1313 first, it would be reused with stale content)
- Live check: `BASE_URL=https://x-talks.github.io/x/ npm test` — run after every deploy

## Code Conventions
- Use `clamp()` for font sizes/spacing; `flex-wrap` over fixed breakpoints
- `viewport-fit=cover` + `env(safe-area-inset-*)` for iOS notch/home-bar
- Full-screen overlays: `position:fixed; top:0; left:0; width:100%; height:100%`; media uses `object-fit: cover`
- Monospace UI font, black/white palette (`#000`, `#fff`, `#ccc`)
- Vanilla JS only; `DOMContentLoaded` for DOM work; no external libraries unless requested
- Intro video loads lazily on play click; on skip/end: pause + `video.src = ""` + `video.remove()`
- Hugo templates: use `hugo.Sites` / `hugo.Data` (not `site.Sites` / `site.Data`) and `.Slug` (not `.Params.slug`); fix any deprecation warning immediately
- Asset URLs in templates are prefixed with `/x/` (GitHub Pages subpath)
- Never use `innerHTML` with user-controlled data

## Git Workflow
- Single branch: `main`; push = auto-deploy
- Check `git log --oneline origin/main..HEAD` before pushing
- After pushing, confirm the Actions run succeeded (`gh run list --limit 1`)
- Conventional commits (`feat:`, `fix:`, `chore:`, `docs:`)

## What NOT to do
- Do not add a JS bundler or framework
- Do not put assets outside `static/` expecting them to be served
- Do not commit `.env` or build output (`public/`, `resources/_gen/`)
- Do not create new files unless necessary; no features beyond what is asked
