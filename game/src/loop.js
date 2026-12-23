// Fixed-timestep 60Hz simulation loop and pseudo-3D chase-camera frame compositor.

import { CANVAS_H, CANVAS_W, FIXED_DT } from './config.js';
import { computeCamera } from './road/projector.js';
import { drawSkyline } from './render/skyline.js';
import { projectAndDrawRoad } from './render/roadRenderer.js';
import { drawRoadsideAndEntities } from './render/roadside.js';
import { drawPlayerKart } from './render/kartSprite.js';
import { drawParticlesAndSpeedLines } from './render/particles.js';
import { stepRaceSimulation } from './sim/raceState.js';
import { drawHud } from './ui/hud.js';
import { drawFinishOverlay, drawMenuScreen } from './ui/menus.js';

export function renderFrame(ctx, state, hover) {
  const player = state.karts.find((k) => k.isPlayer) || state.karts[0];
  const boostKick = player && (player.jetTimer > 0 ? 1.0 : player.boostTimer > 0 ? 0.55 : 0);
  const cam = computeCamera(state.track, player, boostKick);

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Apply subtle bank roll tilt around screen center when carving high on a banked wall
  ctx.save();
  if (Math.abs(cam.bankRoll) > 0.002) {
    ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.5);
    ctx.rotate(cam.bankRoll);
    ctx.scale(1.045, 1.045);
    ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.5);
  }

  // 1. Saturated arcade sky, sun, parallax clouds & layered mountain/hill skyline
  const approxHorizon = Math.round(CANVAS_H * 0.46);
  drawSkyline(ctx, state.track.circuit, state.skyOffset, approxHorizon);

  // 2. Segmented pseudo-3D road, tilted banked asphalt, glowing bank walls, apex shortcuts
  const { visible } = projectAndDrawRoad(ctx, state, cam);

  // 3. Back-to-front depth-scaled roadside scenery, grandstands, gantry, crates, bolts & rival karts
  drawRoadsideAndEntities(ctx, state, visible, cam);

  ctx.restore();

  // 4. Screen-space drift smoke, bank sparks, boost speed lines & finish confetti
  drawParticlesAndSpeedLines(ctx, state);

  // 5. Huge rear-3/4 player kart bottom-center
  drawPlayerKart(ctx, state, cam);

  // 6. Arcade HUD / Menu / Finish Overlay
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
  let acc = 0;
  let lastTs = performance.now();
  let rafId = 0;

  function tick(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!state.paused && state.mode !== 'menu') {
      acc += dt;
      while (acc >= FIXED_DT) {
        const ctrl = input.sampleControl();
        stepRaceSimulation(state, ctrl, FIXED_DT);
        acc -= FIXED_DT;
      }
    } else {
      input.sampleControl();
    }

    renderFrame(ctx, state, input.hover);
    rafId = requestAnimationFrame(tick);
  }

  renderFrame(ctx, state, input.hover);
  rafId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(rafId);
}
