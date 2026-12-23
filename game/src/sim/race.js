// Race orchestrator: builds complete track runtime, spawns 8 grid karts, runs countdown 3-2-1-GO,
// advances physics/temper/items/collisions, tracks laps & live 1-8 standings, and handles finish.

import { COUNTDOWN_SECONDS, TOTAL_LAPS } from '../config.js';
import { CIRCUIT_BY_ID } from '../data/circuits.js';
import { KARTS } from '../data/karts.js';
import { buildSpline } from '../track/spline.js';
import { buildTrackGeometry, projectPointToTrack, signedDeltaS } from '../track/geometry.js';
import { buildBrakeZones } from '../track/brakeZones.js';
import { buildTrackDeco } from '../track/deco.js';
import { stepKartPhysics } from './physics.js';
import { stepKartTemper } from './temper.js';
import { stepCollisions } from './collision.js';
import { stepItemsAndCrates, useHeldItem } from './items.js';
import { computeAiControl } from './ai.js';

export function buildRaceTrack(circuitId, reverse = false) {
  const circuit = CIRCUIT_BY_ID[circuitId];
  const spline = buildSpline(circuit.points, reverse);
  const geometry = buildTrackGeometry(spline);
  const { zones, crates } = buildBrakeZones(circuit, spline);
  const deco = buildTrackDeco(circuit, spline, zones);
  return {
    circuit,
    reverse,
    spline,
    geometry,
    zones,
    initialCrates: crates,
    deco,
    staticCanvas: null,
  };
}

export function spawnRaceKarts(track, playerKartIndex, rng) {
  const { spline, geometry } = track;
  // Arrange roster alternating cool/warm hues with player in P4 (index 3)
  const others = KARTS.map((_, i) => i).filter((i) => i !== playerKartIndex);
  const gridOrder = [
    others[0], others[2], others[1], playerKartIndex,
    others[3], others[4], others[5], others[6],
  ];

  return gridOrder.map((specIdx, gridRank) => {
    const slot = geometry.gridSlots[gridRank];
    const spec = KARTS[specIdx];
    const isPlayer = specIdx === playerKartIndex;
    const startNegDist = -(spline.totalLength - slot.s);
    const proj = projectPointToTrack(spline, slot.x, slot.y, -1);

    return {
      index: gridRank,
      specIndex: specIdx,
      spec,
      isPlayer,
      x: slot.x,
      y: slot.y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      heading: slot.heading,
      speed: 0,
      steerVisual: 0,
      slipAngle: 0,
      drifting: false,
      onKerb: false,
      offTrack: false,
      rumblePhase: 0,
      proj,
      lastS: proj.s,
      distanceTraveled: startNegDist,
      lap: 1,
      lapStartTime: 0,
      bestLapTime: Infinity,
      lapTimes: [],
      rank: gridRank + 1,
      finished: false,
      finishTime: Infinity,
      // Temper & Items
      temper: 1,
      activeZoneId: -1,
      zoneBraked: false,
      zoneDrifted: false,
      zoneOfftrack: false,
      zoneEntrySpeed: 0,
      lastGrade: '',
      gradeTimer: 0,
      forgeFlash: 0,
      heldItem: null,
      // Status timers
      spinTimer: 0,
      spinAngle: 0,
      jetTimer: 0,
      jetBoost: 0,
      jetTier: 0,
      boostTimer: 0,
      boostAmount: 0,
      slowTimer: 0,
      shieldTimer: 0,
      shieldHits: 0,
      shieldTier: 0,
      orbitalAngle: 0,
      invincibleTimer: 0,
      hitCooldown: 0,
      sparkAcc: 0,
      flameAcc: 0,
      // AI parameters
      aiLaneOffset: (rng.next() - 0.5) * 18,
      aiLaneTimer: rng.range(1.0, 2.5),
      aiItemCooldown: rng.range(0.8, 2.0),
      aiTemperSkill: 0.65 + rng.next() * 0.35,
      stats: {
        earlyGrades: 0,
        cleanGrades: 0,
        lateGrades: 0,
        temperUpgrades: 0,
        pickups: 0,
        itemsUsed: 0,
        itemsForged: { 1: 0, 2: 0, 3: 0 },
      },
    };
  });
}

export function stepRaceSimulation(state, playerInput, dt, options = {}) {
  const aiDrivesPlayer = Boolean(options.aiPlayer);
  state.elapsed += dt;

  // Countdown phase: 3 - 2 - 1 - GO
  if (state.mode === 'countdown') {
    const prevSec = Math.ceil(state.countdownTimer);
    state.countdownTimer -= dt;
    const nextSec = Math.ceil(state.countdownTimer);
    if (state.audio && nextSec !== prevSec && nextSec >= 1 && nextSec <= 3) {
      state.audio.playCountdown(false);
    }
    if (state.countdownTimer <= 0) {
      state.mode = 'racing';
      state.goBannerTimer = 1.1;
      if (state.audio) state.audio.playCountdown(true);
    }
    stepFxDecay(state, dt);
    return;
  }

  if (state.mode !== 'racing' && state.mode !== 'finished') return;

  state.raceTime += dt;
  if (state.goBannerTimer > 0) state.goBannerTimer = Math.max(0, state.goBannerTimer - dt);

  // HUD decay timers
  if (state.hud.cornerTimer > 0) state.hud.cornerTimer = Math.max(0, state.hud.cornerTimer - dt);
  if (state.hud.gradeTimer > 0) state.hud.gradeTimer = Math.max(0, state.hud.gradeTimer - dt);
  if (state.hud.itemAlertTimer > 0) state.hud.itemAlertTimer = Math.max(0, state.hud.itemAlertTimer - dt);
  if (state.hud.forgeFlash > 0) state.hud.forgeFlash = Math.max(0, state.hud.forgeFlash - dt);

  const totalLen = state.track.spline.totalLength;

  // Step all 8 karts
  for (const kart of state.karts) {
    let ctrl;
    if (kart.finished) {
      // Autopilot cool-down lap after finishing
      ctrl = computeAiControl(kart, state, dt);
      ctrl.throttle = kart.speed < 120;
    } else if (kart.isPlayer && !aiDrivesPlayer) {
      ctrl = playerInput;
      if (playerInput.useItemPressed) {
        useHeldItem(kart, state);
      }
    } else {
      ctrl = computeAiControl(kart, state, dt);
    }

    stepKartPhysics(kart, ctrl, state, dt);

    // Update monotonic distance traveled & laps
    const ds = signedDeltaS(kart.lastS, kart.proj.s, totalLen);
    kart.distanceTraveled += ds;
    kart.lastS = kart.proj.s;

    if (!kart.finished) {
      stepKartTemper(kart, ctrl, state, dt);
      const expectedLap = Math.floor(kart.distanceTraveled / totalLen) + 1;
      if (expectedLap > kart.lap && kart.distanceTraveled >= kart.lap * totalLen) {
        const lapDuration = state.raceTime - kart.lapStartTime;
        kart.lapTimes.push(lapDuration);
        if (lapDuration < kart.bestLapTime) kart.bestLapTime = lapDuration;
        kart.lapStartTime = state.raceTime;

        if (kart.lap >= TOTAL_LAPS) {
          kart.finished = true;
          kart.finishTime = state.raceTime;
          if (kart.isPlayer && state.mode === 'racing') {
            completePlayerRace(state, kart);
          }
        } else {
          kart.lap += 1;
          if (kart.isPlayer && state.audio) state.audio.playLap();
        }
      }
    }
  }

  stepCollisions(state, dt);
  stepItemsAndCrates(state, dt);
  updateRankings(state);
  stepFxDecay(state, dt);
}

function updateRankings(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distanceTraveled - a.distanceTraveled;
  });
  for (let i = 0; i < sorted.length; i++) {
    sorted[i].rank = i + 1;
  }
  state.standings = sorted;
}

function completePlayerRace(state, player) {
  state.mode = 'finished';
  updateRankings(state);
  // Estimate finish times for AI still on track so the results table is complete immediately
  const totalDist = state.track.spline.totalLength * TOTAL_LAPS;
  for (const k of state.karts) {
    if (!k.finished) {
      const rem = Math.max(10, totalDist - k.distanceTraveled);
      k.estimatedFinishTime = state.raceTime + rem / Math.max(150, k.speed || 195);
    } else {
      k.estimatedFinishTime = k.finishTime;
    }
  }
  if (state.audio) state.audio.playFinish(player.rank === 1);
  if (state.enableFx) {
    spawnFinishConfetti(state);
  }
}

export function spawnFinishConfetti(state) {
  const colors = ['#D94326', '#1E5AA8', '#F2C14E', '#236B4E', '#FAF6EC', '#E29E2B'];
  for (let i = 0; i < 95; i++) {
    state.fx.confetti.push({
      x: state.rng.range(80, 1200),
      y: state.rng.range(-40, 260),
      vx: state.rng.range(-65, 65),
      vy: state.rng.range(60, 165),
      w: state.rng.range(6, 12),
      h: state.rng.range(4, 8),
      angle: state.rng.range(0, Math.PI * 2),
      spin: state.rng.range(-6, 6),
      color: colors[i % colors.length],
    });
  }
}

function stepFxDecay(state, dt) {
  if (!state.enableFx) return;
  const { particles, rings, confetti } = state.fx;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt;
    const t = 1 - Math.max(0, r.life / r.maxLife);
    r.r = 10 + (r.maxR - 10) * t;
    if (r.life <= 0) rings.splice(i, 1);
  }
  for (let i = 0; i < confetti.length; i++) {
    const c = confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
    if (c.y > 820) {
      c.y = -16;
      c.x = state.rng.range(80, 1200);
    }
  }
}

export function resetCountdownTimer(state) {
  state.countdownTimer = COUNTDOWN_SECONDS;
}
