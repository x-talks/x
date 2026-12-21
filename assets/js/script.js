/* ── Hamburger nav ── */
const navToggle = document.getElementById('nav-toggle');
const navList   = document.getElementById('nav-list');

navToggle.addEventListener('click', () => {
  const open = navList.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', open);
});

function closeNav() {
  navList.classList.remove('open');
  navToggle.setAttribute('aria-expanded', 'false');
}

document.addEventListener('click', e => {
  if (!navToggle.contains(e.target) && !navList.contains(e.target)) closeNav();
});

/* ── Lyrics: show the original next to the translation ── */
function toggleOriginal(btn) {
  const on = btn.closest('.entry').classList.toggle('show-original');
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? btn.dataset.hide : btn.dataset.show;
}

/* ── Dark mode ── */
function toggleDark() {
  const isDark = document.body.classList.toggle('dark');
  document.getElementById('dark-btn').textContent = isDark ? '☀' : '☽';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

// no stored choice: follow the system setting
const storedTheme = localStorage.getItem('theme');
if (storedTheme ? storedTheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) {
  document.body.classList.add('dark');
  document.getElementById('dark-btn').textContent = '☀';
}

/* ── Intro video (shown once per browser session) ── */
if (sessionStorage.getItem('intro-seen')) {
  document.getElementById('intro-container').style.display = 'none';
  document.body.classList.remove('intro-active');
}
document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("intro-container");
  const skip      = document.getElementById("skip-intro");
  const thumbnail = document.getElementById("intro-thumbnail");
  const introBg   = document.getElementById("intro-bg");
  const playBtn   = document.getElementById("play-icon");
  const langBadge = document.getElementById("intro-lang-badge");
  let video = null;
  let loading = false;

  function hideIntro() {
    if (video) {
      video.pause();
      video.src = "";
      video.remove();
      video = null;
    }
    loading = false;
    sessionStorage.setItem("intro-seen", "1");
    container.classList.add("hide-animation");
    document.body.classList.remove("intro-active");
    setTimeout(() => { container.style.display = "none"; }, 600);
    closeNav();
  }

  function loadAndPlay() {
    if (video || loading) return;
    loading = true;
    const pageLang = (document.documentElement.lang || 'de').split('-')[0];
    resolveVideoPath('intro', pageLang, (path, resolvedLang) => {
      if (!path) { hideIntro(); return; }  // no video available: never leave the site blocked
      if (resolvedLang !== pageLang && langBadge) {
        langBadge.textContent = resolvedLang.toUpperCase();
        langBadge.style.display = 'inline-block';
      }
      video = document.createElement("video");
      video.src         = path;
      video.autoplay    = true;
      video.muted       = false;
      video.playsInline = true;
      video.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:5;";
      container.appendChild(video);
      video.addEventListener("ended", hideIntro);
      video.addEventListener("click", () => { video.paused ? video.play() : video.pause(); });
      thumbnail.style.opacity = "0";
      introBg.style.opacity   = "0";
      document.getElementById("play-btn").style.opacity      = "0";
      document.getElementById("play-btn").style.pointerEvents = "none";
      skip.classList.add("visible");
      loading = false;
    });
  }

  playBtn.addEventListener("click", loadAndPlay);
  playBtn.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadAndPlay(); } });
  skip.addEventListener("click", hideIntro);
});

/* ── Magazine: split hero title into solid/outline spans ── */
function applyMagazineTitles() {
  document.querySelectorAll('.entry:first-of-type .entry-title').forEach(el => {
    if (el.dataset.magSplit) return;
    el.dataset.magSplit = '1';
    const words = el.textContent.trim().split(/\s+/);
    const mid   = Math.ceil(words.length / 2);
    const line1 = words.slice(0, mid).join(' ');
    const line2 = words.slice(mid).join(' ');
    el.textContent = '';
    const s1 = document.createElement('span');
    s1.className = 'mag-solid';
    s1.textContent = line1;
    el.appendChild(s1);
    if (line2) {
      const s2 = document.createElement('span');
      s2.className = 'mag-outline';
      s2.textContent = line2;
      el.appendChild(s2);
    }
  });
}

/* ── Shared video resolver ── */
function resolveVideoPath(name, preferredLang, callback) {
  const langs = [preferredLang, 'de', 'en', 'tr'].filter((v, i, a) => v && a.indexOf(v) === i);
  let i = 0;
  function tryNext() {
    if (i >= langs.length) { callback(null, null); return; }
    const lang = langs[i++];
    const path = document.body.dataset.base + "resource/video/" + name + "-" + lang + ".mp4";
    fetch(path, { method: 'HEAD' })
      .then(r => r.ok ? callback(path, lang) : tryNext())
      .catch(() => tryNext());
  }
  tryNext();
}

/* ── Article teaser playback ── */
document.addEventListener('DOMContentLoaded', () => {
  const pageLang = (document.documentElement.lang || 'de').split('-')[0];

  // List view teasers (entry-teaser-thumb and entry-teaser-text-btn)
  document.querySelectorAll('[data-video-slug]').forEach(entry => {
    const slug = entry.dataset.videoSlug;
    const thumb = entry.querySelector('.entry-teaser-thumb');
    const textBtn = entry.querySelector('.entry-teaser-text-btn');
    const trigger = thumb || textBtn;
    if (!trigger || !slug) return;

    trigger.addEventListener('click', e => {
      e.stopPropagation();
      resolveVideoPath(slug, pageLang, (path, _lang) => {
        if (!path) return;
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:#000;z-index:9998;display:flex;align-items:center;justify-content:center;';
        const vid = document.createElement('video');
        vid.src = path;
        vid.autoplay = true;
        vid.playsInline = true;
        vid.controls = true;
        vid.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;';
        overlay.appendChild(vid);
        document.body.appendChild(overlay);
        function closeVid() { vid.pause(); vid.src = ''; overlay.remove(); document.removeEventListener('keydown', onKey); }
        function onKey(e) { if (e.key === 'Escape') closeVid(); }
        vid.addEventListener('ended', closeVid);
        vid.addEventListener('click', () => { vid.paused ? vid.play() : vid.pause(); });
        document.addEventListener('keydown', onKey);
      });
    });
  });

  // Article page teaser strip (.article-teaser)
  document.querySelectorAll('.article-teaser[data-video-slug]').forEach(strip => {
    const slug = strip.dataset.videoSlug;
    strip.addEventListener('click', () => {
      resolveVideoPath(slug, pageLang, (path, _lang) => {
        if (!path) return;
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:#000;z-index:9998;display:flex;align-items:center;justify-content:center;';
        const vid = document.createElement('video');
        vid.src = path;
        vid.autoplay = true;
        vid.playsInline = true;
        vid.controls = true;
        vid.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;';
        overlay.appendChild(vid);
        document.body.appendChild(overlay);
        function closeVid() { vid.pause(); vid.src = ''; overlay.remove(); document.removeEventListener('keydown', onKey); }
        function onKey(e) { if (e.key === 'Escape') closeVid(); }
        vid.addEventListener('ended', closeVid);
        vid.addEventListener('click', () => { vid.paused ? vid.play() : vid.pause(); });
        document.addEventListener('keydown', onKey);
      });
    });
  });
});
