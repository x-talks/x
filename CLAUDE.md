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
assets/css/style.css      # All site styles (editorial/swiss/magazine themes + dark mode)
assets/js/script.js        # Nav, themes, dark mode, intro video, teaser overlay
assets/js/*.js             # modes.js (rubrics), lightbox.js, lyrics-sync.js
                          # CSS/JS are fingerprinted (name changes with content). GitHub Pages caches for 10 min, so
                          # a fixed name lets a new page run old scripts. Always load via `resources.Get | fingerprint`.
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
- Lyrics are a sub-section of Music (last one), not a section of their own: in `data/structure.yaml` the content type `lyrics` has `parent: music` and `music.subs` lists `lyrics`; `index.html` fills that block from the `lyrics` content (URLs stay `/lyrics/<slug>/`), nav and section loops skip entries with a `parent`. Another content type can be nested the same way.
- Sections with sub-sections need `subsection:` in front matter; the build errors otherwise (guard in `layouts/index.html`). Each section names its partial in `data/structure.yaml`; `single.html`/`list.html` look it up there, so a new section only needs data + i18n + partial.
- Every block (sub-section, or section without sub-sections) shows a "Coming soon" note when it has no entry in the active rubric. Every rubric nav ends with "All".
- Rubric logic lives in `assets/js/modes.js` (`switchMode`, `showCategory`, `toggleSection`); `script.js` holds the rest.
- ALL user-visible text (labels, buttons, aria-labels, dates) goes through `i18n` keys in all three files, dates via `time.Format ":date_long"`; a test fails if keys differ or English leaks into DE/TR.
- Language switcher links to the translated version of the current page (home as fallback). The intro overlay plays on every arrival and every reload, but never when moving around inside the site (language menu, links, back button): see `shouldSkipIntro()` in `script.js` (reload / referrer / navigation type). `sessionStorage['intro-seen']` is only an opt-out hook for tests (`introSeen: true`). Tests: `tests/intro.spec.js`.
- Asset paths in JS must be root-relative via `document.body.dataset.base` (never relative: EN/TR/entry pages live in sub-paths).
- Entry pages (single/list) show their content unfiltered; rubric/nav clicks there navigate to the home page.
- Rubric banners: `banners:` in `data/structure.yaml` maps tech/philosophy/art to pictures in `assets/images/` (`file`, `focus` = visible crop, `title` = accessible name). Pictures stay black & white everywhere (banner, tiles, lightbox: `filter: grayscale(1)`). The caption (title + what it is and why it matters) is hidden by default and opened with an "i" button (`.info-toggle`, `aria-expanded`/`aria-controls`, i18n key `info`) on the banner and in the full-screen view (its "i" does not close the dialog); a second click hides it; the texts are the translated i18n keys `banner_<rubric>_title` / `banner_<rubric>_text`. Hugo makes a small WebP for the banner and a sharp full-resolution WebP for the lightbox (`lightbox.js`, native `<dialog>`: opens fitted to the whole screen on every device/orientation, never scrolls; a click anywhere or Esc closes). Never put big originals in `static/`; never drop files into `resources/_gen/` (build cache). Items start `hidden`; `modes.js` reveals the active one.
- Home page "Latest" strip (3 newest across rubrics) is a collapsed `<details id="latest">`; the summary shows a dynamic hint with the newest entry (`latest_new` + title + date); tests open it with `openLatest()` from `helpers.js`. It is hidden for ABOUT ME and single-section views.
- Lyrics translations carry `original_lang: tr` and show the original beside each stanza when stanza counts match; `video:` / `lyrics:` front matter links a song's lyrics and video both ways.
- Synced lyrics: `timestamps:` (one start second per stanza) in the original-language lyrics file; `lyrics-sync.js` (YouTube IFrame API, only loaded on single lyrics pages) highlights/scrolls the current stanza; time buttons seek. No test covers it at the moment (the only song video was removed, so no fixture; add one with the next video). `tests/helpers.js` `open()` hides the intro by default (`introSeen: true`) and starts in the rubric view (`view: 'rubric'`); pass `introSeen: false` to test the intro and `view: 'landing'` for the start page. The intro overlay blocks clicks, and a new visit always starts on the start page.
- Password gate (stop-gap, client-side, NOT real protection): `assets/js/gate.js` shows the form after the intro (it sits below the intro in z-index) over the start page (tiles stay visible, dimmed; the page behind is `inert`; entry pages are covered fully) until the password is entered; the page carries only its SHA-256 (`params.gateHash` in `hugo.toml` → `data-gate` on `<html>`), the grant is remembered in `localStorage['access']` (= the hash, so a new password locks everyone out again). Change the password: `printf '<new>' | shasum -a 256` into `gateHash` and `ACCESS` in `playwright.config.js`. Every test starts unlocked via `storageState`; `tests/gate.spec.js` starts locked. Plan: replace it with Cloudflare Access.
- Authoring: `/article`, `/lyrics`, `/video` (project skills in `.claude/skills/`, helpers in `scripts/`, tested in `tests/scripts.spec.js`).
- The logo and the name "mr.sgsz" are links to the language's home page (already on the home page they reset the view without reloading). Tests: `tests/brand.spec.js`.
- Header (3-column grid): logo (brand mark, left corner) | name "mr.sgsz" centred | tools top-right (language menu, style menu, dark mode). Rubric toggle and section links are centred below the name. The intro text (`tagline`, class `header-tagline welcome-tagline`) sits inside the header above the rule, small and centred, on the start page only; below the rule the start page has only the tiles. Language and style are `.menu` dropdowns (one open at a time, Esc/outside click closes, focus returns); styles are Editorial / Swiss / Magazine. No hamburger. Tests: `tests/header.spec.js`, `tests/header-brand.spec.js`.
- An entry page shows the rubric of its entry (`modes.js` syncs and remembers it), so arriving from another rubric (e.g. Latest) never shows the wrong rubric or links. Tests: `tests/journeys.spec.js` — add a journey test whenever a new way of arriving on a page is added.
- Home page views (`setView` in `modes.js`, body class `view-landing`): **start page** = header with logo, name, tools and intro text + the four tiles, nothing else; **rubric view** (after a tile / rubric / section was chosen) adds the rubric bar and section links in the header, the Latest list, banner and sections. A new visit, a reload and the logo/name lead to the start page; language switch, back button and links keep the view (`sessionStorage['view']`); `/#section` opens the rubric view. Entry/list pages have no `view-landing`. Tests: `tests/landing-view.spec.js`.
- Click feedback (`feedback.js` + CSS): everything clickable shrinks while pressed, gets a short ring (`.clicked`, `click-flash`) after a click and a 10 ms buzz on touch devices that support it; with reduced motion a steady outline instead. Add new clickable things to the lists in `feedback.js` and the feedback block of `style.css`. Tests: `tests/feedback.spec.js`.
- Home page order (in the rubric view): welcome section (one tile per rubric: picture, title, sentence; `tiles:` in `data/structure.yaml`, texts `tagline` / `tile_<rubric>` in i18n) → Latest list (both in the `top` block of `index.html`) → banner with caption → sections of the chosen rubric. A tile opens its rubric (`openRubric` in `modes.js`, content slides in via `view-entering`); the welcome section (tagline + tiles) exists only on the start page and never shows in the rubric view (the rubric bar is the navigation, no redundancy). Tests: `tests/landing.spec.js`. Big pictures (incl. `profile.png`) live in `assets/images/` so Hugo can resize them.
- Findability: entry titles in lists link to the entry's own page (`entry-title.html`; plain text on the page itself); choosing a section scrolls it into view (the banner and Latest list push content down). Tests: `tests/findability.spec.js`.
- Hierarchy: section title (h2, biggest, bold) > sub-section label (`.sub-title`, bold, full colour) > entry title (serif) > entry series tag (`.entry-tag`, small grey). Content blocks (`.block`) are indented with a 2px left rule. Tests: `tests/hierarchy.spec.js`.
- Accessibility: rubric toggle and section headings are real `<button>`s; follows `prefers-color-scheme` until the visitor chooses.
- No repetition: `entry-tag.html` leaves the series line out on the home page when the sub-section heading above says the same (e.g. series "Songtexte" under "Songtexte", "Video" under "Videos"; the episode number stays); entry pages keep it. The Latest hint hides while the list is open. Tests: `tests/redundancy.spec.js`.
- Lyrics: one stanza per Markdown paragraph, one line per source line (CSS `white-space: pre-line`); translate `series` per language.

## Commands
- Dev: `hugo server -p 1313 --baseURL http://localhost:1313/x/`
- Build check: `hugo --minify -d /tmp/out` (must be warning-free)
- Tests: `npm test` (starts its own Hugo server, rendered in memory so a stale `public/` can never be served; stop any `hugo server` on :1313 first, it would be reused with stale content)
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

## Restore points
- Tag `stable-2026-12-20` = state before the improvements round (`git reset --hard stable-2026-12-20`, or `git revert -m 1 <merge-commit>` for the merge).

## CI
`.github/workflows/static.yml`: `test` (warning-free build + all Playwright tests) → `deploy` (only on main, only if tests pass) → `smoke` (waits for Pages to serve the commit via `<meta name=build>`, then runs the suite against the live URL). Pull requests run `test` only.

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
