// Headless verification & 16-layout soak test suite for BANKSURGE KART (Node 22+).
// Verifies:
//  1. Title parity (8 circuits / 16 layouts / 6x3 items / 8 karts)
//  2. Bank Surge invariant: high bank charges Surge; low apex shortcut charges ZERO
//  3. Hit spin invariant: exact single 360° (2π) spin with clean recovery & anti-spinlock
//  4. Drift Mini-Turbo invariant: charged Shift drift release grants mini-turbo boost
//  5. Deterministic shot presets (cover, grid, item, finish)
//  6. Full 3-lap 8-kart headless soak across all 16 layouts (8 circuits x Forward & Reverse)

import assert from 'node:assert/strict';
import { FIXED_DT, SEGMENT_LEN } from '../game/src/config.js';
import { CIRCUITS } from '../game/src/data/circuits.js';
import { ITEMS } from '../game/src/data/items.js';
import { KARTS } from '../game/src/data/karts.js';
import { createGameState, loadRace, stepRaceSimulation } from '../game/src/sim/raceState.js';
import { stepKartDriving, triggerHitSpin } from '../game/src/sim/drift.js';
import { stepBankSurgeAndCrates } from '../game/src/sim/surgeCharge.js';
import { applyShotPreset } from '../game/src/capture/shots.js';

function checkTitleParity() {
  assert.equal(CIRCUITS.length, 8, 'Expected 8 banked circuits');
  assert.equal(CIRCUITS.length * 2, 16, 'Expected 16 layouts (forward + reverse)');
  assert.equal(ITEMS.length, 6, 'Expected 6 tiered items');
  let tiers = 0;
  for (const item of ITEMS) {
    assert.ok(item.tiers[1] && item.tiers[2] && item.tiers[3], `Item ${item.id} missing tiers 1-3`);
    tiers += 3;
  }
  assert.equal(tiers, 18, 'Expected 6 x 3 = 18 item tiers');
  assert.equal(KARTS.length, 8, 'Expected 8 karts');
  console.log('PASS  Title parity: 8 circuits, 16 layouts, 6x3=18 item tiers, 8 karts');
}

function checkBankSurgeInvariant() {
  const state = createGameState({ seed: 7, enableFx: false });
  loadRace(state, 0, false, 0, { mode: 'racing' });
  // Find a strong banked segment
  const bankSeg = state.track.segments.find((s) => s.bankSide !== 0 && s.bankStrength >= 0.9);
  assert.ok(bankSeg, 'Expected a banked segment on circuit 0');

  const kHigh = state.karts[0];
  kHigh.z = bankSeg.index * SEGMENT_LEN;
  kHigh.x = bankSeg.bankSide * 0.72; // High outer banked wall
  kHigh.speed = 9500;
  kHigh.drifting = true;
  kHigh.surgeTier = 1;
  kHigh.surgeCharge = 0;

  const kLow = state.karts[1];
  kLow.z = bankSeg.index * SEGMENT_LEN;
  kLow.x = -bankSeg.bankSide * 0.68; // Low inner apex shortcut
  kLow.speed = 9500;
  kLow.drifting = false;
  kLow.surgeTier = 1;
  kLow.surgeCharge = 0;

  const startDistHigh = kHigh.distanceTraveled;
  const startDistLow = kLow.distanceTraveled;

  for (let i = 0; i < 60; i++) {
    // Keep both karts pinned to the banked segment's high vs low line for clean unit test
    kHigh.z = bankSeg.index * SEGMENT_LEN;
    kHigh.x = bankSeg.bankSide * 0.72;
    kLow.z = bankSeg.index * SEGMENT_LEN;
    kLow.x = -bankSeg.bankSide * 0.68;
    stepKartDriving(kHigh, { throttle: true, brake: false, drift: true, steer: 0 }, state, FIXED_DT);
    stepKartDriving(kLow, { throttle: true, brake: false, drift: false, steer: 0 }, state, FIXED_DT);
    stepBankSurgeAndCrates(state, FIXED_DT);
  }

  assert.ok(
    kHigh.surgeTier > 1 || kHigh.surgeCharge > 0.5,
    `High bank line must charge Surge (got tier=${kHigh.surgeTier}, charge=${kHigh.surgeCharge.toFixed(2)})`,
  );
  assert.equal(kLow.surgeTier, 1, 'Low inner apex shortcut must NOT upgrade Surge tier');
  assert.equal(kLow.surgeCharge, 0, 'Low inner apex shortcut must charge ZERO Surge');
  assert.ok(
    kLow.distanceTraveled - startDistLow > kHigh.distanceTraveled - startDistHigh,
    'Low inner apex shortcut must advance faster than high outer line',
  );
  console.log(
    `PASS  Bank Surge invariant: high bank -> Tier ${kHigh.surgeTier} (charge ${kHigh.surgeCharge.toFixed(2)}); low apex -> Tier ${kLow.surgeTier} (charge 0.00, +${((kLow.distanceTraveled - startDistLow) - (kHigh.distanceTraveled - startDistHigh)).toFixed(0)} arc bonus)`,
  );
}

function checkHitSpinInvariant() {
  const state = createGameState({ seed: 9, enableFx: false });
  loadRace(state, 0, false, 0, { mode: 'racing' });
  const kart = state.karts[0];
  kart.speed = 10000;

  const hit1 = triggerHitSpin(kart, state);
  assert.equal(hit1, true, 'First hit must trigger spin');
  // Immediate second hit must be rejected (no spin-lock)
  assert.equal(triggerHitSpin(kart, state), false, 'Second hit during spin must be rejected');

  let maxAngle = 0;
  let steps = 0;
  while (kart.spinTimer > 0 && steps < 120) {
    stepKartDriving(kart, { throttle: true, brake: false, drift: false, steer: 0 }, state, FIXED_DT);
    if (kart.spinAngle > maxAngle) maxAngle = kart.spinAngle;
    steps++;
  }
  assert.equal(kart.spinTimer, 0, 'Kart must finish spin cleanly');
  assert.ok(
    Math.abs(kart.lastCompletedSpin - Math.PI * 2) < 1e-6 && maxAngle <= Math.PI * 2 + 1e-6,
    `Hit spin must be exactly one 360° (2π) rotation, got ${kart.lastCompletedSpin}`,
  );
  // Anti-spinlock recovery window active immediately after spin
  assert.ok(kart.hitCooldown > 0.5, 'Post-spin recovery invulnerability must prevent spin-lock');
  assert.equal(triggerHitSpin(kart, state), false, 'Hit during recovery invuln must be ignored');
  console.log(`PASS  Hit spin invariant: exact 360° (2π) in ${steps} ticks with ${kart.hitCooldown.toFixed(2)}s recovery invuln`);
}

function checkDriftMiniTurboInvariant() {
  const state = createGameState({ seed: 11, enableFx: false });
  loadRace(state, 0, false, 0, { mode: 'racing' });
  const kart = state.karts[0];
  kart.z = 5 * SEGMENT_LEN;
  kart.x = 0;
  kart.speed = 9800;

  // Hold Shift drift for 0.65s to build driftCharge >= 0.35
  for (let i = 0; i < 40; i++) {
    stepKartDriving(kart, { throttle: true, brake: false, drift: true, steer: 0.4 }, state, FIXED_DT);
  }
  assert.ok(kart.drifting && kart.driftCharge >= 0.35, `Expected driftCharge >= 0.35, got ${kart.driftCharge}`);
  const speedBeforeRelease = kart.speed;

  // Release Shift -> Mini-Turbo must fire!
  stepKartDriving(kart, { throttle: true, brake: false, drift: false, steer: 0 }, state, FIXED_DT);
  assert.equal(kart.drifting, false, 'Drift must end on Shift release');
  assert.ok(kart.boostTimer > 0.5, `Mini-turbo boostTimer must activate (got ${kart.boostTimer})`);
  assert.equal(kart.stats.miniTurbos, 1, 'Mini-turbo counter must increment');
  assert.ok(kart.speed > speedBeforeRelease, 'Mini-turbo must kick speed upward');
  console.log(`PASS  Drift Mini-Turbo invariant: boostTimer=${kart.boostTimer.toFixed(2)}s, speed ${speedBeforeRelease.toFixed(0)} -> ${kart.speed.toFixed(0)}`);
}

function checkShotPresets() {
  for (const shot of ['cover', 'grid', 'item', 'finish']) {
    const state = createGameState({ seed: 1, enableFx: true });
    const ok = applyShotPreset(state, shot, (cIdx, rev, kIdx) => loadRace(state, cIdx, rev, kIdx, { mode: 'racing', seed: 1 }));
    assert.equal(ok, true, `Shot preset ${shot} failed`);
    assert.equal(state.paused, true, `Shot preset ${shot} must be paused`);
    assert.equal(state.karts.length, 8, `Shot preset ${shot} must have 8 karts`);
    for (const k of state.karts) {
      assert.ok(Number.isFinite(k.x) && Number.isFinite(k.z) && Number.isFinite(k.speed), `NaN in shot ${shot}`);
    }
    const p = state.karts.find((k) => k.isPlayer);
    if (shot === 'cover') {
      assert.equal(p.rank, 2); assert.equal(p.lap, 2); assert.equal(p.surgeTier, 3);
      assert.equal(p.heldItem.id, 'bolt'); assert.equal(p.heldItem.tier, 3);
      assert.ok(state.karts.some((k) => !k.isPlayer && k.spinTimer > 0), 'Cover shot must stage a mid-spin rival');
      assert.ok(p.drifting && p.boostTimer > 0 && p.bankLine === 'high_bank', 'Cover shot must show high-bank drift + boost');
    } else if (shot === 'grid') {
      assert.equal(p.lap, 1); assert.ok(state.goBannerTimer > 0, 'Grid shot must show GO!');
    } else if (shot === 'item') {
      assert.equal(state.hazards.bolts.length, 3, 'Item shot must show triple homing bolts');
      assert.equal(state.hud.warningActive, true, 'Item shot must show warning chevron');
    } else if (shot === 'finish') {
      assert.equal(state.mode, 'finished'); assert.equal(p.rank, 1);
      assert.ok(state.fx.confetti.length >= 50, 'Finish shot must show confetti');
    }
  }
  console.log('PASS  Shot presets: cover, grid, item, finish all staged cleanly');
}

function runLayoutSoak(circuitIndex, reverse) {
  const c = CIRCUITS[circuitIndex];
  const label = `${c.id}:${reverse ? 'REV' : 'FWD'}`;
  const state = createGameState({ seed: 101 + circuitIndex * 19 + (reverse ? 7 : 0), enableFx: false });
  loadRace(state, circuitIndex, reverse, 0, { mode: 'countdown' });

  // Verify reverse actually flips road geometry
  if (reverse) {
    const fwd = createGameState({ seed: 1, enableFx: false });
    loadRace(fwd, circuitIndex, false, 0, { mode: 'countdown' });
    const sumFwd = fwd.track.segments.reduce((acc, s) => acc + s.curve, 0);
    const sumRev = state.track.segments.reduce((acc, s) => acc + s.curve, 0);
    assert.ok(Math.abs(sumFwd + sumRev) < 1e-3, `${label}: reverse curve sum must negate forward`);
  }

  const idle = { throttle: false, brake: false, drift: false, steer: 0, useItemPressed: false };
  const maxSteps = Math.ceil(90 / FIXED_DT);

  for (let step = 0; step < maxSteps; step++) {
    stepRaceSimulation(state, idle, FIXED_DT, { aiPlayer: true });
    if (step % 60 === 0) {
      for (const k of state.karts) {
        assert.ok(
          Number.isFinite(k.x) && Number.isFinite(k.z) && Number.isFinite(k.speed) && Number.isFinite(k.distanceTraveled),
          `${label}: NaN on ${k.spec.driver}`,
        );
      }
    }
    if (state.karts.every((k) => k.finished)) break;
  }

  let finished = 0;
  let pickups = 0;
  let surges = 0;
  let turbos = 0;
  const ranks = new Set();
  for (const k of state.karts) {
    if (k.finished) finished++;
    ranks.add(k.rank);
    pickups += k.stats.pickups;
    surges += k.stats.surgeUpgrades;
    turbos += k.stats.miniTurbos;
  }

  assert.equal(finished, 8, `${label}: expected 8/8 finish, got ${finished}/8`);
  assert.equal(ranks.size, 8, `${label}: ranks 1-8 not unique`);
  for (let r = 1; r <= 8; r++) assert.ok(ranks.has(r), `${label}: missing rank ${r}`);
  assert.ok(pickups >= 1, `${label}: expected >= 1 item pickup`);
  assert.ok(surges >= 1, `${label}: expected >= 1 bank surge upgrade`);

  return {
    label,
    segs: state.track.segmentCount,
    fin: `${finished}/8`,
    win: `${state.standings[0].finishTime.toFixed(1)}s`,
    last: `${state.standings[7].finishTime.toFixed(1)}s`,
    pickups,
    surges,
    turbos,
  };
}

// Run all assertions & 16-layout soak
checkTitleParity();
checkBankSurgeInvariant();
checkHitSpinInvariant();
checkDriftMiniTurboInvariant();
checkShotPresets();

const rows = [];
for (let i = 0; i < CIRCUITS.length; i++) {
  rows.push(runLayoutSoak(i, false));
  rows.push(runLayoutSoak(i, true));
}

console.log('\n16-Layout Headless 3-Lap 8-Kart Soak Summary:');
console.log('Layout              | Segs | Fin | Win    | Last   | Pickups | Surges | Turbos');
console.log('--------------------+------+-----+--------+--------+---------+--------+-------');
for (const r of rows) {
  console.log(
    `${r.label.padEnd(19)} | ${String(r.segs).padStart(4)} | ${r.fin} | ${r.win.padStart(6)} | ${r.last.padStart(6)} | ${String(r.pickups).padStart(7)} | ${String(r.surges).padStart(6)} | ${String(r.turbos).padStart(6)}`,
  );
}
console.log(`\nALL ${rows.length} LAYOUTS PASSED (0 NaN, 100% 8/8 finish, unique 1-8 ranks, Bank Surge + Drift Mini-Turbo + 360° hit spin verified).`);
