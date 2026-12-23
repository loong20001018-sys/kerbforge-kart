// Deterministic screenshot presets (?shot=cover|grid|item|finish&seed=1).
// Each preset pauses on a centered, grounded chase-cam frame with zero HUD/kart overlap.

import { CANVAS_H, CANVAS_W, SEGMENT_LEN } from '../config.js';
import { wrapZ } from '../road/segments.js';
import { spawnConfetti } from '../sim/raceState.js';

export function applyShotPreset(state, shotName, loadRaceFn) {
  if (!shotName) return false;
  const key = String(shotName).toLowerCase();
  if (key === 'cover') { stageCoverShot(state, loadRaceFn); return true; }
  if (key === 'grid') { stageGridShot(state, loadRaceFn); return true; }
  if (key === 'item') { stageItemShot(state, loadRaceFn); return true; }
  if (key === 'finish') { stageFinishShot(state, loadRaceFn); return true; }
  return false;
}

function stageCoverShot(state, loadRaceFn) {
  // Apex Bay (Forward) segment 402: gentle downhill right-banked exit approaching glowing crate row (424)
  // & banner arch (408). Road stays centered; player rides cleanly on the glowing LEFT high-bank strip
  // (wheels & shadow firmly on asphalt/bank) with 4 big readable rivals ahead (nearest >= 90px wide,
  // one rival clearly visible mid-360° spin), inner apex shortcut visible, grandstands & mountains!
  loadRaceFn(0, false, 0);
  state.mode = 'racing';
  state.paused = true;
  state.raceTime = 34.86;
  state.elapsed = 1.6;
  state.goBannerTimer = 0;

  const { track, karts } = state;
  const len = track.trackLength;
  const player = karts.find((k) => k.isPlayer);
  const rivals = karts.filter((k) => !k.isPlayer);

  const playerZ = 402 * SEGMENT_LEN;
  Object.assign(player, {
    z: playerZ,
    x: -0.54, // cleanly inside glowing LEFT high-bank Surge lane (-0.42..-0.96), wheels 100% on asphalt!
    speed: 12600,
    lap: 2,
    lapStartTime: 18.2,
    bestLapTime: 18.2,
    distanceTraveled: len + playerZ,
    rank: 2,
    surgeTier: 3,
    surgeCharge: 1.0,
    bankLine: 'high_bank',
    drifting: true,
    driftDir: 1,
    driftVisual: 0.85,
    steerVisual: 0.72,
    boostTimer: 0.75,
    boostAmount: 2600,
    heldItem: { id: 'bolt', tier: 3 },
  });

  // 4 distinct colorful rivals ahead at punchy, readable depths (nearest ~128px wide, P1 mid-spin clearly visible!)
  const placements = [
    { dz: 7 * SEGMENT_LEN, x: 0.22, rank: 1, spin: true, boost: false },     // P1 mid-spin ahead (~128px wide!)
    { dz: 12 * SEGMENT_LEN, x: -0.42, rank: 3, spin: false, boost: true },   // Mid-close carving high bank (~92px wide)
    { dz: 18 * SEGMENT_LEN, x: 0.56, rank: 4, spin: false, boost: false },   // Diving low inner apex shortcut (~68px wide)
    { dz: 25 * SEGMENT_LEN, x: -0.10, rank: 5, spin: false, boost: false },  // Right beside exit crate row (seg 424)!
    { dz: -12 * SEGMENT_LEN, x: 0.35, rank: 6, spin: false, boost: false },
    { dz: -26 * SEGMENT_LEN, x: -0.30, rank: 7, spin: false, boost: false },
    { dz: -44 * SEGMENT_LEN, x: 0.12, rank: 8, spin: false, boost: false },
  ];
  rivals.forEach((r, idx) => {
    const p = placements[idx];
    r.z = wrapZ(playerZ + p.dz, len);
    r.x = p.x;
    r.speed = p.spin ? 5800 : 10800;
    r.lap = 2;
    r.rank = p.rank;
    r.distanceTraveled = len + playerZ + p.dz;
    r.bankLine = p.x < -0.42 ? 'high_bank' : p.x > 0.42 ? 'low_apex' : 'neutral';
    r.surgeTier = (idx % 3) + 1;
    if (p.spin) {
      r.spinDuration = 0.72;
      r.spinTimer = 0.42;
      r.spinAngle = Math.PI * 0.85;
    }
    if (p.boost) {
      r.boostTimer = 0.8;
      r.boostAmount = 2200;
    }
  });

  // Compact glowing Tier-III Bolt streaking cleanly along left-center toward rivals (not overlapping rival body)
  state.hazards.bolts.push(
    { ownerIndex: player.index, tier: 3, z: wrapZ(playerZ + 9.5 * SEGMENT_LEN, len), x: -0.08, speed: 19600, homing: 3.6, life: 2.0 },
  );

  // Drift tire smoke + glowing neon-amber/cyan bank sparks anchored to the player's actual screen X
  const cx = CANVAS_W * 0.5 + Math.max(-185, Math.min(185, player.x * 0.45 * 440 + 12));
  const cy = CANVAS_H - 96;
  for (let i = 0; i < 14; i++) {
    state.fx.particles.push({
      kind: 'smoke',
      x: cx + (i % 2 === 0 ? -78 : 80) + (i - 7) * 4,
      y: cy + 16 + (i % 4) * 4,
      vx: 0, vy: 0,
      size: 12 + (i % 4) * 3.5,
      color: '#FFFFFF',
      life: 0.25, maxLife: 0.34,
    });
  }
  for (let i = 0; i < 22; i++) {
    state.fx.particles.push({
      kind: 'spark',
      x: cx - 82 - (i % 5) * 12 + (i % 3) * 7,
      y: cy + 12 - (i % 6) * 12,
      vx: 0, vy: 0,
      size: 5.5 + (i % 3) * 1.6,
      color: i % 3 === 0 ? '#00E5FF' : i % 2 === 0 ? '#FFB703' : '#FF5400',
      life: 0.24, maxLife: 0.3,
    });
  }

  state.hud.banner = 'HIGH BANK · SURGE III!';
  state.hud.bannerColor = '#FF5400';
  state.hud.bannerTimer = 3.0;
}

function stageGridShot(state, loadRaceFn) {
  // 8 distinct karts staggered cleanly under checkered start gantry, GO! + launch flames, grandstands
  loadRaceFn(0, false, 0);
  state.mode = 'racing';
  state.paused = true;
  state.countdownTimer = 0;
  state.goBannerTimer = 0.95;
  state.raceTime = 0;
  state.elapsed = 0.6;
  for (const k of state.karts) {
    k.boostTimer = 0.65;
    k.boostAmount = 1800;
    k.speed = 3200;
  }
}

function stageItemShot(state, loadRaceFn) {
  // Redrock Surge (Forward) segment 264: gentle canyon bank exit approaching exit crates (282)
  // with player cleanly ON asphalt (x=0.22), road centered in frame, left boost-chevron apex shortcut
  // visible beside road, 3 compact glowing Tier-III bolts streaking toward 4 visible rivals, SURGE III!
  loadRaceFn(2, false, 1); // Redrock Surge, Cobalt Surge kart
  state.mode = 'racing';
  state.paused = true;
  state.raceTime = 41.24;
  state.elapsed = 1.8;
  state.goBannerTimer = 0;

  const { track, karts } = state;
  const len = track.trackLength;
  const player = karts.find((k) => k.isPlayer);
  const rivals = karts.filter((k) => !k.isPlayer);

  const playerZ = 264 * SEGMENT_LEN;
  Object.assign(player, {
    z: playerZ,
    x: 0.22, // firmly ON the canyon asphalt (never on orange dirt!)
    speed: 12200,
    lap: 2,
    lapStartTime: 22.1,
    bestLapTime: 19.4,
    distanceTraveled: len + playerZ,
    rank: 3,
    surgeTier: 3,
    surgeCharge: 1.0,
    drifting: false,
    boostTimer: 0.6,
    boostAmount: 2200,
    shieldTimer: 5.5,
    shieldHits: 2,
    shieldTier: 3,
    heldItem: { id: 'bolt', tier: 3 },
  });

  // 4 rivals cleanly visible ahead at readable widths (nearest ~104px wide!)
  const ahead = [
    { dz: 10 * SEGMENT_LEN, x: -0.34, rank: 1, spin: false }, // ~104px wide
    { dz: 15 * SEGMENT_LEN, x: 0.36, rank: 2, spin: true },   // ~78px wide mid-spin!
    { dz: 21 * SEGMENT_LEN, x: -0.58, rank: 4, spin: false }, // diving left apex shortcut!
    { dz: 28 * SEGMENT_LEN, x: 0.10, rank: 5, spin: false },
    { dz: -10 * SEGMENT_LEN, x: -0.25, rank: 6, spin: false },
    { dz: -24 * SEGMENT_LEN, x: 0.30, rank: 7, spin: false },
    { dz: -40 * SEGMENT_LEN, x: 0.05, rank: 8, spin: false },
  ];
  rivals.forEach((r, idx) => {
    const a = ahead[idx];
    r.z = wrapZ(playerZ + a.dz, len);
    r.x = a.x;
    r.speed = 10400;
    r.lap = 2;
    r.rank = a.rank;
    r.distanceTraveled = len + playerZ + a.dz;
    if (a.spin) { r.spinDuration = 0.72; r.spinTimer = 0.44; r.spinAngle = Math.PI * 0.85; }
  });

  // 3 sleek compact Tier-III Homing Bolts in staggered formation streaking toward rivals (never hiding them)
  state.hazards.bolts.push(
    { ownerIndex: player.index, tier: 3, z: wrapZ(playerZ + 6 * SEGMENT_LEN, len), x: -0.22, speed: 19600, homing: 3.6, life: 2.4 },
    { ownerIndex: player.index, tier: 3, z: wrapZ(playerZ + 8.5 * SEGMENT_LEN, len), x: 0.04, speed: 19600, homing: 3.6, life: 2.4 },
    { ownerIndex: player.index, tier: 3, z: wrapZ(playerZ + 11 * SEGMENT_LEN, len), x: 0.22, speed: 19600, homing: 3.6, life: 2.4 },
  );

  state.hud.warningActive = true;
  state.hud.warningSide = -0.88;
  state.hud.banner = 'TRIPLE BOLT III LOCK!';
  state.hud.bannerColor = '#FF3B30';
  state.hud.bannerTimer = 3.0;
}

function stageFinishShot(state, loadRaceFn) {
  loadRaceFn(0, false, 0);
  state.mode = 'finished';
  state.paused = true;
  state.raceTime = 56.42;
  state.elapsed = 2.1;

  const { track, karts } = state;
  const len = track.trackLength;
  const player = karts.find((k) => k.isPlayer);
  const rivals = karts.filter((k) => !k.isPlayer);

  const finishZ = wrapZ(-3.5 * SEGMENT_LEN, len);
  Object.assign(player, {
    z: finishZ,
    x: 0.0,
    speed: 13600,
    lap: 3,
    finished: true,
    finishTime: 56.42,
    bestLapTime: 18.14,
    lapStartTime: 38.0,
    rank: 1,
    surgeTier: 3,
    jetTimer: 1.5,
    jetBoost: 4200,
    invincibleTimer: 1.5,
    heldItem: null,
  });
  player.stats = { highBankTime: 24.5, lowApexTime: 6.2, surgeUpgrades: 11, miniTurbos: 14, pickups: 9, itemsUsed: 9, timesHit: 1, itemsByTier: { 1: 1, 2: 3, 3: 5 } };

  rivals.forEach((r, idx) => {
    r.z = wrapZ(finishZ + (idx < 2 ? (idx + 1) * 14 * SEGMENT_LEN : -(idx + 1) * 8 * SEGMENT_LEN), len);
    r.x = idx % 2 === 0 ? -0.45 : 0.45;
    r.lap = 3;
    r.rank = idx + 2;
    r.finished = idx === 0;
    r.finishTime = 56.42 + (idx + 1) * 0.58;
    r.estimatedFinishTime = r.finishTime;
  });

  state.standings = [player, ...rivals];
  spawnConfetti(state);
}
