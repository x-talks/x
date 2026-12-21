/* ── Rubrics: TECH / PHILOSOPHY / ART / ABOUT ME ── */
function currentMode() {
  return localStorage.getItem('mode') || 'tech';
}

// Home page = the only page that lists sections; entry pages show their content unfiltered
function isHome() {
  return document.querySelector('.category') !== null;
}

// The home page has two views: "landing" (heading and tiles only) and "rubric" (a rubric is open).
// Opening the site or reloading starts on the landing view; moving around inside the site keeps the view.
function setView(view) {
  sessionStorage.setItem('view', view);
  document.body.classList.toggle('view-landing', view === 'landing');
}

function goHome(hash) {
  sessionStorage.setItem('view', 'rubric'); // a rubric or section was chosen on another page
  location.href = document.body.dataset.home + (hash ? '#' + hash : '');
}

function inRubric(el, attr, mode) {
  return el.dataset[attr].split(' ').includes(mode);
}

// Show the rubric's sections ("all") or a single one
function showCategory(category) {
  if (!isHome()) { goHome(category === 'all' ? '' : category); return; }
  const mode = currentMode();
  document.querySelectorAll('.category').forEach(section => {
    const key = section.id.replace(/-section$/, '');
    const visible = inRubric(section, 'rubrics', mode) && (category === 'all' || key === category);
    section.style.display = visible ? 'block' : 'none';
  });
  const latest = document.getElementById('latest');
  if (latest) latest.hidden = category !== 'all' || mode === 'about';

  const welcome = document.getElementById('welcome');
  if (welcome) welcome.hidden = category !== 'all';

  const chosen = document.getElementById(category + '-section');
  if (chosen) chosen.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
}

function scrollBehavior() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function toggleSection(h) {
  const collapsed = h.parentElement.classList.toggle('collapsed');
  h.querySelector('button').setAttribute('aria-expanded', String(!collapsed));
}

// Rubric click: filter in place on the home page, otherwise go home in that rubric
function selectMode(mode) {
  if (isHome()) { switchMode(mode); return; }
  localStorage.setItem('mode', mode);
  goHome();
}

// A tile of the welcome section: open that rubric and bring its content into view
function openRubric(rubric) {
  setView('rubric');
  switchMode(rubric);
  const banner = document.getElementById('rubric-banner');
  const target = banner && !banner.hidden ? banner : Array.from(document.querySelectorAll('.category')).find(s => s.style.display !== 'none');
  if (target) target.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
}

function switchMode(mode) {
  localStorage.setItem('mode', mode);

  document.querySelectorAll('.tile').forEach(tile => {
    tile.classList.toggle('active', tile.dataset.rubric === mode);
    tile.setAttribute('aria-pressed', String(tile.dataset.rubric === mode));
  });

  document.querySelectorAll('.mode-label').forEach(label =>
    {
      label.classList.toggle('active', label.id === 'mode-' + mode);
      label.setAttribute('aria-pressed', String(label.id === 'mode-' + mode));
    });

  document.querySelectorAll('#nav-list li[data-rubrics]').forEach(li => {
    li.style.display = inRubric(li, 'rubrics', mode) ? '' : 'none';
  });

  const banner = document.getElementById('rubric-banner');
  if (banner) {
    const frames = Array.from(banner.querySelectorAll('.banner-frame'));
    frames.forEach(frame => { frame.hidden = !inRubric(frame, 'rubrics', mode); });
    banner.hidden = frames.every(frame => frame.hidden);
  }

  if (!isHome()) return;

  document.querySelectorAll('.entry[data-mode]').forEach(entry => {
    entry.style.display = entry.dataset.mode === mode ? '' : 'none';
  });

  // A block without visible entries shows its "coming soon" note
  document.querySelectorAll('.block').forEach(block => {
    const hasEntry = Array.from(block.querySelectorAll('.entry')).some(e => e.style.display !== 'none');
    block.querySelector('.empty-note').style.display = hasEntry ? 'none' : '';
  });

  showCategory('all');
}

// The logo and the name lead to the start page; already there they go back to it without reloading
document.querySelectorAll('.brand-link').forEach(link => link.addEventListener('click', event => {
  sessionStorage.setItem('view', 'landing');
  if (!isHome()) return;
  event.preventDefault();
  setView('landing');
  showCategory('all');
  history.replaceState(null, '', location.pathname);
  scrollTo({ top: 0, behavior: scrollBehavior() });
}));

document.querySelectorAll('.tile').forEach(tile => tile.addEventListener('click', () => openRubric(tile.dataset.rubric)));

// An entry page belongs to one rubric: show that rubric (and remember it), whatever was selected before
const pageEntries = document.querySelectorAll('.entry[data-mode]');
const entryMode = !isHome() && pageEntries.length === 1 ? pageEntries[0].dataset.mode : null;
switchMode(entryMode || currentMode());
const initialSection = location.hash.slice(1);
const sectionInAddress = initialSection && document.getElementById(initialSection + '-section');

if (isHome()) {
  const newVisit = !shouldSkipIntro(); // same rule as the intro: a new visit or a reload
  setView(sectionInAddress ? 'rubric' : newVisit ? 'landing' : (sessionStorage.getItem('view') || 'landing'));
}
// only after the view is set: a hidden section cannot be scrolled to
if (sectionInAddress) showCategory(initialSection);
