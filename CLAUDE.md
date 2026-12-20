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
static/resource/{image,video}/  # Served assets (only this location is published)
scripts/generate-teaser.sh      # HeyGen teaser video automation (needs .env)
new-post.sh, AUTHORING.md       # Content authoring; `/article` skill drives the pipeline
tests/e2e.spec.js         # Playwright e2e (starts `hugo server` itself)
docs/superpowers/         # Specs and plans (history, not a live to-do list)
```

## Content modes and sections
- Header toggle: TECH / PHILOSOPHY / ART. Each entry carries `mode: tech|philosophy|art` in front matter; `switchMode()` in `static/js/script.js` filters by it.
- Sections: blog, podcast, youtube, sources (tech/philosophy) and music, lyrics, dance (art). Art sections are rendered by one loop in `layouts/index.html`, each needs an `entry-<section>.html` partial once it has content (only `entry-lyrics.html` exists; music/dance show "Coming soon").
- Lyrics: one stanza per Markdown paragraph, one line per source line (CSS `white-space: pre-line`).
- Headings/nav labels are English; keep `lang="en"` on them so `lang="tr"` pages don't uppercase `i` as `İ`.

## Commands
- Dev: `hugo server -p 1313 --baseURL http://localhost:1313/x/`
- Build check: `hugo --minify -d /tmp/out` (must be warning-free)
- Tests: `npm test`

## Code Conventions
- Use `clamp()` for font sizes/spacing; `flex-wrap` over fixed breakpoints
- `viewport-fit=cover` + `env(safe-area-inset-*)` for iOS notch/home-bar
- Full-screen overlays: `position:fixed; top:0; left:0; width:100%; height:100%`; media uses `object-fit: cover`
- Monospace UI font, black/white palette (`#000`, `#fff`, `#ccc`)
- Vanilla JS only; `DOMContentLoaded` for DOM work; no external libraries unless requested
- Intro video loads lazily on play click; on skip/end: pause + `video.src = ""` + `video.remove()`
- Hugo templates: use `hugo.Sites` (not `site.Sites`) and `.Slug` (not `.Params.slug`); fix any deprecation warning immediately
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
