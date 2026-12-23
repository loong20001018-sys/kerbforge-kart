// Fixed-timestep simulation loop (60Hz) and single-frame sculpted diorama compositor.

import { CANVAS_H, CANVAS_W, FIXED_DT } from './config.js';
import { drawCornerLabels, drawStaticTrack } from './track/renderer.js';
import { stepRaceSimulation } from './sim/race.js';
import { drawWorldFxOverKarts, drawWorldFxUnderKarts } from './render/fx.js';
import { drawKarts } from './render/karts.js';
import { drawHud } from './render/hud.js';
import { drawFinishOverlay, drawMenuScreen } from './ui/menus.js';

export function renderFrame(ctx, state, hover) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // 1. Static sculpted track diorama (from offscreen cache when available)
  if (state.track.staticCanvas) {
    ctx.drawImage(state.track.staticCanvas, 0, 0);
  } else {
    drawStaticTrack(ctx, state.track);
  }

  // 2. Under-kart world FX (tar slicks, glowing exit crates, expanding pulse rings)
  drawWorldFxUnderKarts(ctx, state);

  // 3. All 8 chunky enamel karts with Temper pips & active item shields/flames
  drawKarts(ctx, state);

  // 4. Over-kart world FX (bolts, magnet beams, drift sparks, forge rings, confetti)
  drawWorldFxOverKarts(ctx, state);

  // 4b. Corner name plaques render above VFX layer for zero occlusion
  drawCornerLabels(ctx, state.track.zones);

  // 5. Mode-appropriate HUD / Menu / Finish Results
  if (state.mode === 'menu') {
    drawMenuScreen(ctx, state, hover);
  } else {
    drawHud(ctx, state);
    if (state.mode === 'finished') {
      drawFinishOverlay(ctx, state, hover);
    }
  }
}

export function startGameLoop(ctx, state, input) {
  let accumulator = 0;
  let lastTs = performance.now();
  let rafId = 0;

  function tick(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!state.paused && state.mode !== 'menu') {
      accumulator += dt;
      while (accumulator >= FIXED_DT) {
        const ctrl = input.sampleControl();
        stepRaceSimulation(state, ctrl, FIXED_DT);
        accumulator -= FIXED_DT;
      }
    } else {
      // Drain queued inputs when paused/in menu
      input.sampleControl();
    }

    renderFrame(ctx, state, input.hover);
    rafId = requestAnimationFrame(tick);
  }

  // Immediate first render so deterministic screenshot tools capture frame 0 cleanly
  renderFrame(ctx, state, input.hover);
  rafId = requestAnimationFrame(tick);

  return () => cancelAnimationFrame(rafId);
}
