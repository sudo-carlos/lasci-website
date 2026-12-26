// Desktop-only motion. Native controls remain available; never play audio.
(() => {
  const feature = document.querySelector('video[data-featured]');
  if (!feature) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 821px) and (pointer: fine)');
  const allowed = () => desktop.matches && !motion.matches && !navigator.connection?.saveData;
  let autoStarted = false;
  let attempted = false;
  const stopAuto = () => {
    if (autoStarted) { feature.pause(); feature.loop = false; autoStarted = false; }
  };
  const observe = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) { stopAuto(); return; }
    if (!attempted && allowed()) {
      attempted = true;
      feature.muted = true;
      feature.loop = true;
      feature.play().then(() => { autoStarted = true; if (!allowed() || document.hidden) stopAuto(); })
        .catch(() => { feature.loop = false; });
    }
  }, {threshold:.55});
  observe.observe(feature);
  motion.addEventListener('change', () => { if (!allowed()) stopAuto(); });
  desktop.addEventListener('change', () => { if (!allowed()) stopAuto(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAuto(); });
  // Avoid simultaneous playback when the visitor starts a different simulation.
  const videos = [...document.querySelectorAll('.collection-video')];
  for (const video of videos) video.addEventListener('play', () => {
    for (const other of videos) if (other !== video) other.pause();
  });
})();
