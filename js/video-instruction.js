(() => {
  const button = document.getElementById('videoInstructionBtn');
  const dialog = document.getElementById('videoInstructionDialog');
  const video = document.getElementById('instructionVideo');
  if (!button || !dialog || !video) return;
  button.addEventListener('click', async () => {
    dialog.showModal();
    video.play().catch(() => {});
    if (matchMedia('(pointer: coarse)').matches) {
      try {
        if (video.requestFullscreen) await video.requestFullscreen();
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
        if (document.fullscreenElement && screen.orientation?.lock) await screen.orientation.lock('landscape');
      } catch (_) { /* В браузерах без блокировки ориентации доступен ручной поворот. */ }
    }
  });
  dialog.addEventListener('close', () => {
    video.pause();
    if (document.fullscreenElement === video) document.exitFullscreen().catch(() => {});
    try { screen.orientation?.unlock?.(); } catch (_) {}
    button.focus({preventScroll: true});
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
})();
