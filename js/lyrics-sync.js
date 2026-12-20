/* ── Lyrics synced with the music video (YouTube IFrame API) ── */
(function () {
  const frame = document.getElementById('lyrics-player');
  if (!frame) return;

  const starts = frame.dataset.starts.split(',').map(Number);
  const stanzas = Array.from(document.querySelectorAll('.lyrics-stanza'));
  const entry = frame.closest('.entry');
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let player = null;
  let timer = null;
  let current = -1;

  // last stanza whose start time has passed (-1 before the first one)
  function stanzaAt(time) {
    return starts.reduce((found, start, i) => (time >= start ? i : found), -1);
  }

  function highlight(index) {
    if (index === current) return;
    current = index;
    stanzas.forEach((stanza, i) => stanza.classList.toggle('is-current', i === index));
    if (index >= 0) stanzas[index].scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
  }

  function sync() {
    highlight(stanzaAt(player.getCurrentTime()));
  }

  function onStateChange(event) {
    const playing = event.data === YT.PlayerState.PLAYING;
    entry.classList.toggle('is-playing', playing);
    clearInterval(timer);
    sync(); // also when paused or seeked, so the highlight matches the position
    if (playing) timer = setInterval(sync, 250);
  }

  document.querySelectorAll('.lyrics-time').forEach(button => {
    button.addEventListener('click', () => {
      if (!player) return;
      player.seekTo(Number(button.dataset.start), true);
      player.playVideo();
    });
  });

  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player(frame, { events: { onStateChange } });
  };
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(api);
})();
