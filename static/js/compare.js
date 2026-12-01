// Side-by-side comparison: Input+GT | selectable baseline | Ours.
// Each .compare-block holds prev/next scene arrows, baseline buttons, and three synced videos.
(function () {
  const BASE = 'static/videos/compare/';
  const FILES = { input: 'Input_with_GT', ours: 'SparTrack3D_ours' };

  // Files reused from elsewhere on the page (avoids storing the same video twice).
  const REUSE = { 'Real_IMG_4349/SparTrack3D_ours': 'static/videos/teaser.mp4' };
  function src(scene, name) { return REUSE[scene + '/' + name] || (BASE + scene + '/' + name + '.mp4'); }

  function setup(block) {
    const vInput = block.querySelector('video.v-input');
    const vBase = block.querySelector('video.v-baseline');
    const vOurs = block.querySelector('video.v-ours');
    const scenes = block.dataset.scenes.split(',');
    let idx = 0;
    let scene = scenes[0];
    const counter = block.querySelector('.scene-counter');
    let baseline = block.querySelector('.baseline-buttons .is-selected').dataset.baseline;

    // All three videos stay in sync: whichever one the user plays, pauses,
    // or seeks drives the other two. `busy` stops events from echoing back.
    const all = [vInput, vBase, vOurs].filter(Boolean);  // Input column is optional
    let busy = false;
    function others(v) { return all.filter(x => x !== v); }
    function guarded(fn) { if (busy) return; busy = true; try { fn(); } finally { setTimeout(() => { busy = false; }, 300); } }
    all.forEach(v => {
      v.addEventListener('play', () => guarded(() => others(v).forEach(o => o.play().catch(() => {}))));
      v.addEventListener('pause', () => guarded(() => others(v).forEach(o => o.pause())));
      v.addEventListener('seeked', () => guarded(() => others(v).forEach(o => {
        if (o.readyState >= 1) o.currentTime = v.currentTime;
      })));
      v.addEventListener('ratechange', () => guarded(() => others(v).forEach(o => { o.playbackRate = v.playbackRate; })));
    });
    // Ours is the reference clock for small drift during normal playback.
    vOurs.addEventListener('timeupdate', () => {
      if (busy || vOurs.paused) return;
      const drifted = [vInput, vBase].filter(v => v && v.readyState >= 1 && Math.abs(v.currentTime - vOurs.currentTime) > 0.15);
      if (drifted.length) guarded(() => drifted.forEach(v => { v.currentTime = vOurs.currentTime; }));
    });

    function load(video, url, t) {
      video.src = url;
      video.addEventListener('loadedmetadata', function once() {
        video.removeEventListener('loadedmetadata', once);
        if (t !== undefined) video.currentTime = t;
        if (!vOurs.paused) video.play().catch(() => {});
      });
    }

    function loadScene() {
      counter.textContent = (idx + 1) + ' / ' + scenes.length;
      if (vInput) load(vInput, src(scene, FILES.input), 0);
      load(vBase, src(scene, baseline), 0);
      load(vOurs, src(scene, FILES.ours), 0);
      if (visible) vOurs.play().catch(() => {});
    }

    function go(step) {
      idx = (idx + step + scenes.length) % scenes.length;
      scene = scenes[idx];
      loadScene();
    }
    block.querySelector('.scene-prev').addEventListener('click', () => go(-1));
    block.querySelector('.scene-next').addEventListener('click', () => go(1));

    block.querySelectorAll('.baseline-buttons .button').forEach(btn => {
      btn.addEventListener('click', () => {
        block.querySelectorAll('.baseline-buttons .button').forEach(x => x.classList.remove('is-selected', 'is-dark'));
        btn.classList.add('is-selected', 'is-dark');
        baseline = btn.dataset.baseline;
        const lbl = block.querySelector('.label-baseline');
        if (lbl) lbl.textContent = btn.textContent;
        load(vBase, src(scene, baseline), vOurs.currentTime);
      });
    });

    // Only play while the block is on screen, so off-screen videos don't download and decode.
    let visible = false;
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) vOurs.play().catch(() => {}); else vOurs.pause();
    }, { threshold: 0.25 }).observe(block);

    loadScene();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.compare-block').forEach(setup);
  });
})();
