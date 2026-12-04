// Optional fixed-step playtest clock for story.sh. Run after the world loads.
// Exercise the normal frame loop and controls. Draw only one frame per batch.
(() => {
  const p = window.__ph;
  const realFrame = window.requestAnimationFrame.bind(window);
  const draw = p.gfx.render.bind(p.gfx);
  const timers = new Set();
  let now = performance.now(), nextFrame, present = false;
  window.__botClock = {
    now: () => now,
    every(callback, period) {
      const timer = { callback, period, next: now + period };
      timers.add(timer);
      return timer;
    },
    clear: timer => timers.delete(timer),
  };
  p.gfx.render = dt => {
    p.gfx.camera.updateMatrixWorld();
    if (present) draw(dt);
  };
  window.requestAnimationFrame = callback => {
    if (callback.name !== 'frame') return realFrame(callback);
    nextFrame = callback;
    return 0;
  };
  function batch() {
    const deadline = performance.now() + 42;
    do {
      if (!nextFrame) break;
      const frame = nextFrame;
      nextFrame = null;
      now += 1000 / 30;
      for (const timer of timers) {
        while (now >= timer.next && timers.has(timer)) {
          timer.next += timer.period;
          timer.callback();
        }
      }
      present = performance.now() >= deadline - 2;
      if (window.__audit) { if (present) window.__audit.counts.presented++; window.__audit.frame(frame, now); }
      else frame(now);
    } while (performance.now() < deadline && !present);
    setTimeout(batch, 0);
  }
  realFrame(batch);
})()
