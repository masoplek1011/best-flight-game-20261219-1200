// loop.js — fixed-step simulation with a render each animation frame.
// Physics always advances in 1/120 s slices, so the aeroplane behaves
// the same on a 60 Hz laptop and a 144 Hz monitor.

export const STEP_SEC = 1 / 120;

export function createLoop(update, render) {
  let lastMs = null;
  let accumulator = 0;
  let running = false;
  let frameId = 0;

  function frame(nowMs) {
    if (!running) return;
    if (lastMs === null) lastMs = nowMs;
    let elapsed = (nowMs - lastMs) / 1000;
    lastMs = nowMs;
    // A tab switch or a hiccup must not teleport the aeroplane.
    elapsed = Math.min(elapsed, 0.12);
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP_SEC && steps < 24) {
      update(STEP_SEC);
      accumulator -= STEP_SEC;
      steps += 1;
    }
    if (steps === 24) accumulator = 0;
    render();
    frameId = requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastMs = null;
      frameId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frameId);
    },
    // One deterministic slice, used by the screenshot staging states.
    stepOnce(seconds) {
      const slices = Math.round(seconds / STEP_SEC);
      for (let i = 0; i < slices; i += 1) update(STEP_SEC);
      render();
    },
  };
}
