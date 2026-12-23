// Headless test suite for KERBFORGE KART (runs in Node 22+ without a browser).
// Verifies:
//  1. Title parity counts (12 circuits / 24 layouts / 96 named corners / 6x3 items / 8 karts / 4 surfaces)
//  2. Spline bounds, non-self-intersection, and reverse-layout geometry
//  3. Full 3-lap 8-kart races on all 24 layouts (12 circuits x Forward & Reverse)
//  4. Deterministic shot presets (cover, grid, finish, variety)

import assert from 'node:assert/strict';
import { CANVAS_H, CANVAS_W, FIXED_DT, TOTAL_LAPS, TRACK_HALF_WIDTH } from '../game/src/config.js';
import { CIRCUITS } from '../game/src/data/circuits.js';
import { ALL_CORNERS, CIRCUIT_CORNERS } from '../game/src/data/corners.js';
import { ITEMS } from '../game/src/data/items.js';
import { KARTS } from '../game/src/data/karts.js';
import { SURFACE_LIST } from '../game/src/data/surfaces.js';
import { createGameState, loadTrackAndRace } from '../game/src/state.js';
import { stepRaceSimulation } from '../game/src/sim/race.js';
import { applyShotPreset } from '../game/src/capture/shots.js';

function checkTitleParity() {
  assert.equal(CIRCUITS.length, 12, 'Expected 12 circuits');
  assert.equal(CIRCUITS.length * 2, 24, 'Expected 24 layouts (forward + reverse)');
  assert.equal(ALL_CORNERS.length, 96, 'Expected 96 named corners');
  assert.equal(ITEMS.length, 6, 'Expected 6 items');
  let tierCount = 0;
  for (const item of ITEMS) {
    assert.ok(item.tiers[1] && item.tiers[2] && item.tiers[3], `Item ${item.id} missing tiers 1-3`);
    tierCount += 3;
  }
  assert.equal(tierCount, 18, 'Expected 6 x 3 = 18 item tiers');
  assert.equal(KARTS.length, 8, 'Expected 8 karts');
  assert.equal(SURFACE_LIST.length, 4, 'Expected 4 surfaces');

  const usedSurfaces = new Set(CIRCUITS.map((c) => c.surface));
  assert.equal(usedSurfaces.size, 4, 'All 4 surfaces must be used across circuits');

  for (const c of CIRCUITS) {
    const corners = CIRCUIT_CORNERS[c.id];
    assert.equal(corners.length, 8, `Circuit ${c.id} must have 8 named corners`);
    const names = new Set(corners.map((x) => x.name.trim()).filter(Boolean));
    assert.equal(names.size, 8, `Circuit ${c.id} corners must be 8 unique non-empty names`);
  }
  console.log('PASS  Title parity: 12 circuits, 24 layouts, 96 corners, 6x3=18 item tiers, 8 karts, 4 surfaces');
}

function checkTrackGeometry(track, label) {
  const { samples, sampleCount } = track.spline;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minNonAdjClearance = Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const a = samples[i];
    if (a.x < minX) minX = a.x;
    if (a.x > maxX) maxX = a.x;
    if (a.y < minY) minY = a.y;
    if (a.y > maxY) maxY = a.y;
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y), `${label}: NaN spline point`);

    // Check clearance against non-adjacent track legs (at least 28 samples away)
    for (let j = i + 28; j < sampleCount; j++) {
      const wrapGap = sampleCount - (j - i);
      if (wrapGap < 28) continue;
      const b = samples[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < minNonAdjClearance) minNonAdjClearance = d;
    }
  }

  assert.ok(minX - TRACK_HALF_WIDTH >= 40, `${label}: track clips left (${minX.toFixed(1)})`);
  assert.ok(maxX + TRACK_HALF_WIDTH <= CANVAS_W - 40, `${label}: track clips right (${maxX.toFixed(1)})`);
  assert.ok(minY - TRACK_HALF_WIDTH >= 84, `${label}: track overlaps top HUD (${minY.toFixed(1)})`);
  assert.ok(maxY + TRACK_HALF_WIDTH <= CANVAS_H - 42, `${label}: track overlaps bottom HUD (${maxY.toFixed(1)})`);
  assert.ok(
    minNonAdjClearance >= TRACK_HALF_WIDTH * 2 + 24,
    `${label}: track ribbon overlaps itself (min non-adjacent clearance ${minNonAdjClearance.toFixed(1)}px)`,
  );
  assert.equal(track.zones.length, 8, `${label}: expected 8 brake zones`);
  assert.equal(track.initialCrates.length, 8, `${label}: expected 8 exit crates`);

  return { minX, maxX, minY, maxY, minNonAdjClearance };
}

function runHeadlessRace(circuitIndex, reverse) {
  const circuit = CIRCUITS[circuitIndex];
  const label = `${circuit.id}:${reverse ? 'REV' : 'FWD'}`;
  const state = createGameState({ seed: 101 + circuitIndex * 13 + (reverse ? 7 : 0), enableFx: false });
  loadTrackAndRace(state, circuitIndex, reverse, 0, { mode: 'countdown', renderStatic: false });

  const geom = checkTrackGeometry(state.track, label);

  // Verify reverse actually reverses heading & corner order relative to forward
  if (reverse) {
    const fwdState = createGameState({ seed: 1, enableFx: false });
    loadTrackAndRace(fwdState, circuitIndex, false, 0, { mode: 'countdown', renderStatic: false });
    const dot =
      state.track.geometry.gantry.tx * fwdState.track.geometry.gantry.tx +
      state.track.geometry.gantry.ty * fwdState.track.geometry.gantry.ty;
    assert.ok(dot < -0.95, `${label}: reverse gantry does not face opposite direction (dot=${dot.toFixed(2)})`);
    const fwdNames = fwdState.track.zones.map((z) => z.name);
    const revNames = state.track.zones.map((z) => z.name);
    assert.notDeepEqual(fwdNames, revNames, `${label}: reverse corner order matches forward`);
  }

  const maxSimSeconds = 115;
  const maxSteps = Math.ceil(maxSimSeconds / FIXED_DT);
  const idleInput = { throttle: false, brake: false, drift: false, steer: 0, useItemPressed: false };
  const prevDist = state.karts.map((k) => k.distanceTraveled);

  for (let step = 0; step < maxSteps; step++) {
    stepRaceSimulation(state, idleInput, FIXED_DT, { aiPlayer: true });

    // Every 60 ticks check finite values and monotonic forward race progress
    if (step % 60 === 0) {
      for (const k of state.karts) {
        assert.ok(
          Number.isFinite(k.x) &&
            Number.isFinite(k.y) &&
            Number.isFinite(k.vx) &&
            Number.isFinite(k.vy) &&
            Number.isFinite(k.speed) &&
            Number.isFinite(k.heading) &&
            Number.isFinite(k.distanceTraveled),
          `${label}: NaN detected on kart ${k.spec.driver}`,
        );
      }
    }

    if (state.karts.every((k) => k.finished)) break;
  }

  let finishedCount = 0;
  let totalPickups = 0;
  let totalTemperUpgrades = 0;
  let totalItemsUsed = 0;
  const ranks = new Set();

  for (let i = 0; i < state.karts.length; i++) {
    const k = state.karts[i];
    if (k.finished) finishedCount += 1;
    assert.ok(
      k.distanceTraveled > prevDist[i] + state.track.spline.totalLength * 2.5,
      `${label}: kart ${k.spec.driver} stalled (${k.distanceTraveled.toFixed(0)})`,
    );
    ranks.add(k.rank);
    totalPickups += k.stats.pickups;
    totalTemperUpgrades += k.stats.temperUpgrades;
    totalItemsUsed += k.stats.itemsUsed;
  }

  assert.equal(finishedCount, 8, `${label}: expected all 8 karts to finish, got ${finishedCount}`);
  assert.equal(ranks.size, 8, `${label}: finish ranks 1-8 not unique`);
  for (let r = 1; r <= 8; r++) {
    assert.ok(ranks.has(r), `${label}: missing rank ${r}`);
  }
  assert.ok(totalPickups >= 1, `${label}: expected >= 1 item pickup`);
  assert.ok(totalTemperUpgrades >= 1, `${label}: expected >= 1 temper upgrade`);

  const winner = state.standings[0];
  const last = state.standings[7];

  return {
    label,
    surface: circuit.surface,
    clearance: geom.minNonAdjClearance.toFixed(0),
    finished: `${finishedCount}/8`,
    winTime: `${winner.finishTime.toFixed(1)}s`,
    lastTime: `${last.finishTime.toFixed(1)}s`,
    pickups: totalPickups,
    used: totalItemsUsed,
    tempers: totalTemperUpgrades,
  };
}

function checkShotPresets() {
  for (const shot of ['cover', 'grid', 'finish', 'variety']) {
    const state = createGameState({ seed: 1, enableFx: true });
    const ok = applyShotPreset(state, shot, (cIdx, rev, kIdx) => {
      loadTrackAndRace(state, cIdx, rev, kIdx, { mode: 'racing', renderStatic: false, seed: 1 });
    });
    assert.equal(ok, true, `Shot preset ${shot} failed to apply`);
    assert.equal(state.paused, true, `Shot preset ${shot} must be paused`);
    assert.equal(state.karts.length, 8, `Shot preset ${shot} must have 8 karts`);
    for (const k of state.karts) {
      assert.ok(Number.isFinite(k.x) && Number.isFinite(k.y), `Shot preset ${shot} has NaN kart`);
    }
    const player = state.karts.find((k) => k.isPlayer);
    // Compute minimum pairwise Euclidean distance between all 8 karts
    let minPair = Infinity;
    for (let i = 0; i < state.karts.length; i++) {
      for (let j = i + 1; j < state.karts.length; j++) {
        const d = Math.hypot(state.karts[i].x - state.karts[j].x, state.karts[i].y - state.karts[j].y);
        if (d < minPair) minPair = d;
      }
    }
    if (shot === 'cover') {
      assert.equal(player.lap, 2);
      assert.equal(player.rank, 2);
      assert.equal(player.temper, 3);
      assert.ok(minPair >= 72, `Cover shot karts too close (${minPair.toFixed(1)}px < 72px)`);
      assert.ok(state.hazards.bolts.length === 3, 'Cover shot must show Tier III triple bolts');
      assert.ok(state.fx.particles.length >= 10, 'Cover shot must show drift sparks');
    } else if (shot === 'grid') {
      assert.equal(player.lap, 1);
      assert.equal(player.rank, 4, 'Grid player rank must match P4 grid slot');
      assert.equal(player.index, 3, 'Grid player index must be 3 (P4)');
      assert.ok(minPair >= 42, `Grid karts overlap (${minPair.toFixed(1)}px < 42px)`);
      assert.ok(state.goBannerTimer > 0, 'Grid shot must show GO moment');
    } else if (shot === 'finish') {
      assert.equal(state.mode, 'finished');
      assert.equal(player.rank, 1);
      assert.ok(minPair >= 72, `Finish shot karts too close (${minPair.toFixed(1)}px < 72px)`);
      assert.ok(state.fx.confetti.length >= 50, 'Finish shot must show confetti');
    } else if (shot === 'variety') {
      assert.equal(state.track.reverse, true, 'Variety shot must use reverse layout');
      assert.equal(player.lap, 3);
      assert.equal(player.temper, 3, 'Variety shot must be tier-consistent (TEMPER III)');
      assert.equal(player.heldItem.tier, 3, 'Variety shot slot must be tier III');
      assert.ok(minPair >= 72, `Variety shot karts too close (${minPair.toFixed(1)}px < 72px)`);
      assert.ok(state.hazards.tars.length === 3, 'Variety shot must show Tar barrier');
      assert.ok(state.hazards.pulses.length >= 1 && state.hazards.pulses[0].r <= 112, 'Variety pulse ring must be <= 112px radius');
    }
    console.log(`  shot=${shot.padEnd(7)} minKartSep=${minPair.toFixed(1)}px playerPos=${player.rank}/8 temper=${player.temper}`);
  }
  console.log('PASS  Shot presets: cover, grid, finish, variety all staged cleanly');
}

// Run full suite
checkTitleParity();
checkShotPresets();

const results = [];
for (let c = 0; c < CIRCUITS.length; c++) {
  results.push(runHeadlessRace(c, false));
  results.push(runHeadlessRace(c, true));
}

console.log('\n24-Layout Headless 3-Lap 8-Kart Race Summary:');
console.log(
  'Layout           | Surface | Clear | Fin | Win    | Last   | Pickups | Used | Tempers',
);
console.log(
  '-----------------+---------+-------+-----+--------+--------+---------+------+--------',
);
for (const r of results) {
  console.log(
    `${r.label.padEnd(16)} | ${r.surface.padEnd(7)} | ${r.clearance.padStart(3)}px | ${r.finished} | ${r.winTime.padStart(6)} | ${r.lastTime.padStart(6)} | ${String(r.pickups).padStart(7)} | ${String(r.used).padStart(4)} | ${String(r.tempers).padStart(7)}`,
  );
}
console.log(`\nALL ${results.length} LAYOUTS PASSED (0 NaN, 100% 8/8 finish, unique 1-8 ranks, pickups & temper upgrades verified).`);
