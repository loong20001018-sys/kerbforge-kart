// Race state factory & orchestrator: staggered 8-kart grid behind checkered start gantry,
// 3-2-1-GO countdown, 3-lap monotonic progress, live 1-8 standings, and finish flow.

import { COUNTDOWN_SECONDS, SEGMENT_LEN, TOTAL_LAPS } from '../config.js';
import { CIRCUITS } from '../data/circuits.js';
import { KARTS } from '../data/karts.js';
import { createRng } from '../rng.js';
import { buildRoadTrack, wrapZ } from '../road/segments.js';
import { stepKartDriving } from './drift.js';
import { stepBankSurgeAndCrates } from './surgeCharge.js';
import { stepItemHazards, useHeldItem } from './items.js';
import { computeAiControl, stepKartCollisions } from './aiRacers.js';
import { emitKartParticles, stepParticles } from '../render/particles.js';

export function createGameState(options = {}) {
  const seed = options.seed ?? 1;
  const state = {
    seed,
    rng: createRng(seed),
    mode: 'menu', // 'menu' | 'countdown' | 'racing' | 'finished'
    paused: false,
    enableFx: options.enableFx !== false,
    selectedCircuitIndex: 0,
    selectedReverse: false,
    selectedKartIndex: 0,
    track: null,
    karts: [],
    standings: [],
    crates: [],
    hazards: { bolts: [], tars: [], pulses: [] },
    fx: { particles: [], confetti: [] },
    hud: {
      banner: '',
      bannerColor: '#FF5400',
      bannerTimer: 0,
      warningActive: false,
      warningSide: 0,
    },
    skyOffset: 0,
    countdownTimer: COUNTDOWN_SECONDS,
    goBannerTimer: 0,
    raceTime: 0,
    elapsed: 0,
    audio: options.audio || null,
  };
  loadRace(state, 0, false, 0, { mode: 'menu', seed });
  return state;
}

export function loadRace(state, circuitIndex, reverse, playerKartIndex, opts = {}) {
  const safeIdx = ((circuitIndex % CIRCUITS.length) + CIRCUITS.length) % CIRCUITS.length;
  const circuit = CIRCUITS[safeIdx];
  const seed = opts.seed ?? state.seed ?? 1;

  state.selectedCircuitIndex = safeIdx;
  state.selectedReverse = Boolean(reverse);
  state.selectedKartIndex = playerKartIndex;
  state.rng = createRng(seed + safeIdx * 97 + (reverse ? 509 : 0));

  const track = buildRoadTrack(circuit.id, Boolean(reverse));
  state.track = track;
  state.crates = track.initialCrates.map((c) => ({ ...c }));
  state.karts = spawnGridKarts(track, playerKartIndex, state.rng);
  state.standings = [...state.karts];
  state.hazards = { bolts: [], tars: [], pulses: [] };
  state.fx = { particles: [], confetti: [] };
  state.hud = { banner: '', bannerColor: '#FF5400', bannerTimer: 0, warningActive: false, warningSide: 0 };
  state.skyOffset = 0;
  state.countdownTimer = COUNTDOWN_SECONDS;
  state.goBannerTimer = 0;
  state.raceTime = 0;
  state.elapsed = 0;
  state.paused = false;
  state.mode = opts.mode || 'countdown';
  return state;
}

export function spawnGridKarts(track, playerKartIndex, rng) {
  const others = KARTS.map((_, i) => i).filter((i) => i !== playerKartIndex);
  // Player starts P8 (row 4 right) so all 7 distinct rival karts + checkered gantry are visible ahead on the grid!
  const gridOrder = [
    others[0], others[1], others[2], others[3],
    others[4], others[5], others[6], playerKartIndex,
  ];

  return gridOrder.map((specIndex, gridRank) => {
    const row = Math.floor(gridRank / 2);
    const col = gridRank % 2;
    const backZ = 280 + row * 420 + col * 190;
    const x = col === 0 ? -0.46 : 0.46;
    const z = wrapZ(-backZ, track.trackLength);
    const spec = KARTS[specIndex];

    return {
      index: gridRank,
      specIndex,
      spec,
      isPlayer: specIndex === playerKartIndex,
      x,
      z,
      speed: 0,
      bumpVx: 0,
      steerVisual: 0,
      drifting: false,
      driftDir: 0,
      driftVisual: 0,
      driftCharge: 0,
      offRoad: false,
      bankLine: 'neutral',
      distanceTraveled: -backZ,
      lap: 1,
      lapStartTime: 0,
      bestLapTime: Infinity,
      lapTimes: [],
      rank: gridRank + 1,
      finished: false,
      finishTime: Infinity,
      estimatedFinishTime: Infinity,
      // Bank Surge & Overdrive Item state
      surgeTier: 1,
      surgeCharge: 0,
      surgeFlash: 0,
      heldItem: null,
      // Status timers
      boostTimer: 0,
      boostAmount: 0,
      jetTimer: 0,
      jetBoost: 0,
      slowTimer: 0,
      shieldTimer: 0,
      shieldHits: 0,
      shieldTier: 0,
      invincibleTimer: 0,
      spinTimer: 0,
      spinDuration: 0.72,
      spinAngle: 0,
      lastCompletedSpin: 0,
      hitCooldown: 0,
      // AI traits
      aiBaseLane: (rng.next() - 0.5) * 0.5,
      aiLaneTimer: rng.range(0.8, 2.0),
      aiItemCooldown: rng.range(1.0, 2.2),
      aiBankPref: 0.45 + rng.next() * 0.5,
      stats: {
        highBankTime: 0,
        lowApexTime: 0,
        surgeUpgrades: 0,
        miniTurbos: 0,
        pickups: 0,
        itemsUsed: 0,
        timesHit: 0,
        itemsByTier: { 1: 0, 2: 0, 3: 0 },
      },
    };
  });
}

export function stepRaceSimulation(state, playerInput, dt, options = {}) {
  const aiDrivesPlayer = Boolean(options.aiPlayer);
  state.elapsed += dt;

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
    stepParticles(state, dt);
    return;
  }

  if (state.mode !== 'racing' && state.mode !== 'finished') return;

  state.raceTime += dt;
  if (state.goBannerTimer > 0) state.goBannerTimer = Math.max(0, state.goBannerTimer - dt);
  if (state.hud.bannerTimer > 0) state.hud.bannerTimer = Math.max(0, state.hud.bannerTimer - dt);

  const trackLen = state.track.trackLength;

  for (const kart of state.karts) {
    let ctrl;
    if (kart.finished) {
      ctrl = computeAiControl(kart, state, dt);
      ctrl.throttle = kart.speed < 5500;
    } else if (kart.isPlayer && !aiDrivesPlayer) {
      ctrl = playerInput;
      if (playerInput.useItemPressed) useHeldItem(kart, state);
    } else {
      ctrl = computeAiControl(kart, state, dt);
    }

    stepKartDriving(kart, ctrl, state, dt);

    // Parallax sky scrolls cleanly with player's road curvature
    if (kart.isPlayer) {
      const seg = state.track.segments[Math.floor(kart.z / SEGMENT_LEN) % state.track.segmentCount];
      state.skyOffset += seg.curve * (kart.speed / 11400) * 1.45;
      if (state.audio) state.audio.updateEngine(kart.speed / 11400, kart.drifting);
    }

    // Lap completion check
    if (!kart.finished) {
      const targetLap = Math.floor(kart.distanceTraveled / trackLen) + 1;
      if (targetLap > kart.lap && kart.distanceTraveled >= kart.lap * trackLen) {
        const lapDur = state.raceTime - kart.lapStartTime;
        kart.lapTimes.push(lapDur);
        if (lapDur < kart.bestLapTime) kart.bestLapTime = lapDur;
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

  stepKartCollisions(state);
  stepBankSurgeAndCrates(state, dt);
  stepItemHazards(state, dt);
  updateStandings(state);
  emitKartParticles(state, dt);
  stepParticles(state, dt);
}

export function updateStandings(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distanceTraveled - a.distanceTraveled;
  });
  for (let i = 0; i < sorted.length; i++) sorted[i].rank = i + 1;
  state.standings = sorted;
}

function completePlayerRace(state, player) {
  state.mode = 'finished';
  updateStandings(state);
  const totalDist = state.track.trackLength * TOTAL_LAPS;
  for (const k of state.karts) {
    if (k.finished) k.estimatedFinishTime = k.finishTime;
    else k.estimatedFinishTime = state.raceTime + Math.max(200, totalDist - k.distanceTraveled) / Math.max(7000, k.speed || 9500);
  }
  if (state.audio) state.audio.playFinish(player.rank === 1);
  if (state.enableFx) spawnConfetti(state);
}

export function spawnConfetti(state) {
  const colors = ['#FF3B30', '#FFD43B', '#00E5FF', '#18C964', '#FFFFFF', '#FF9500', '#9D4EDD'];
  for (let i = 0; i < 85; i++) {
    state.fx.confetti.push({
      x: state.rng.range(60, 1220),
      y: state.rng.range(-40, 260),
      vx: state.rng.range(-75, 75),
      vy: state.rng.range(70, 175),
      w: state.rng.range(7, 13),
      h: state.rng.range(4, 8),
      angle: state.rng.range(0, Math.PI * 2),
      spin: state.rng.range(-7, 7),
      color: colors[i % colors.length],
    });
  }
}
