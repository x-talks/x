/* ── Rubrics: TECH / PHILOSOPHY / ART / ABOUT ME ── */
function currentMode() {
  return localStorage.getItem('mode') || 'tech';
}

function inRubric(el, attr, mode) {
  return el.dataset[attr].split(' ').includes(mode);
}

// Show the rubric's sections ("all") or a single one
function showCategory(category) {
  const mode = currentMode();
  document.querySelectorAll('.category').forEach(section => {
    const key = section.id.replace(/-section$/, '');
    const visible = inRubric(section, 'rubrics', mode) && (category === 'all' || key === category);
    section.style.display = visible ? 'block' : 'none';
  });
}

function toggleSection(h) {
  h.parentElement.classList.toggle('collapsed');
}

function switchMode(mode) {
  localStorage.setItem('mode', mode);

  document.querySelectorAll('.mode-label').forEach(label =>
    label.classList.toggle('active', label.id === 'mode-' + mode));

  document.querySelectorAll('#nav-list li[data-rubrics]').forEach(li => {
    li.style.display = inRubric(li, 'rubrics', mode) ? '' : 'none';
  });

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

switchMode(currentMode());
