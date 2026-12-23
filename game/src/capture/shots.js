// Deterministic screenshot presets (?shot=cover|grid|finish|variety), paused mid-action.

import { sampleAtS, wrapS } from '../track/spline.js';
import { projectPointToTrack } from '../track/geometry.js';
import { spawnFinishConfetti } from '../sim/race.js';

export function applyShotPreset(state, shotName, loadRace) {
  if (!shotName) return false;
  const key = String(shotName).toLowerCase();
  if (key === 'cover') { stageCoverShot(state, loadRace); return true; }
  if (key === 'grid') { stageGridShot(state, loadRace); return true; }
  if (key === 'finish') { stageFinishShot(state, loadRace); return true; }
  if (key === 'variety') { stageVarietyShot(state, loadRace); return true; }
  return false;
}

function placeKartAt(kart, spline, s, lateral, o = {}) {
  const pose = sampleAtS(spline, s);
  kart.x = pose.x + pose.nx * lateral;
  kart.y = pose.y + pose.ny * lateral;
  kart.heading = pose.heading + (o.headingOffset || 0);
  kart.speed = o.speed ?? 215;
  kart.vx = Math.cos(kart.heading) * kart.speed;
  kart.vy = Math.sin(kart.heading) * kart.speed;
  kart.proj = projectPointToTrack(spline, kart.x, kart.y, -1);
  kart.lastS = kart.proj.s;
  kart.lap = o.lap ?? 2;
  kart.distanceTraveled = (kart.lap - 1) * spline.totalLength + wrapS(s, spline.totalLength);
  Object.assign(kart, {
    temper: o.temper ?? 1, drifting: Boolean(o.drifting), slipAngle: o.slipAngle ?? 0,
    steerVisual: o.steerVisual ?? 0, spinTimer: o.spinTimer ?? 0, spinAngle: o.spinAngle ?? 0,
    shieldTimer: o.shieldTimer ?? 0, shieldHits: o.shieldHits ?? 0, shieldTier: o.shieldTier ?? 0,
    orbitalAngle: o.orbitalAngle ?? 0.6, jetTimer: o.jetTimer ?? 0, jetTier: o.jetTier ?? 0,
    invincibleTimer: o.invincibleTimer ?? 0, heldItem: o.heldItem ?? null, forgeFlash: o.forgeFlash ?? 0,
  });
}

function kartById(karts, id) {
  return karts.find((k) => k.spec.id === id);
}

function stageCoverShot(state, loadRace) {
  // Mid-frame Foundry S exit (x≈524, y≈247) just past brake chevrons, visibly triggering hex crate,
  // gantry directly in sightline below; all 8 karts well separated (>=2.5x kart length), alternating hues.
  loadRace(0, false, 0);
  state.mode = 'racing'; state.paused = true; state.raceTime = 29.42; state.elapsed = 1.4; state.goBannerTimer = 0;
  const { spline, zones } = state.track;
  const totalLen = spline.totalLength;
  const z = zones[4]; // Foundry S (mid-frame sweeping exit)
  const crate = state.crates[4];
  const player = kartById(state.karts, 'rossi'); // Vermilion (warm)

  const playerS = wrapS(crate.s - 12, totalLen);
  placeKartAt(player, spline, playerS, 6, { lap: 2, temper: 3, drifting: true, slipAngle: -0.32, steerVisual: -0.75, speed: 224, heldItem: { id: 'bolt', tier: 3 }, forgeFlash: 0.4 });
  player.rank = 2; player.bestLapTime = 17.84; player.lapStartTime = 17.84;

  // Alternate cool/warm liveries around full circuit with >= 165px arc spacing
  const lead = kartById(state.karts, 'sato'); // Cobalt (cool) in P1 ahead
  placeKartAt(lead, spline, wrapS(playerS + 175, totalLen), -8, { lap: 2, temper: 2, spinTimer: 0.9, spinAngle: 0.85, speed: 145 });
  lead.rank = 1; lead.distanceTraveled = player.distanceTraveled + 175;

  const pack = [
    ['vance', -195, -12, 2, { drifting: true, slipAngle: -0.22 }],            // Forest (cool) P3
    ['moretti', -440, 12, 3, { jetTimer: 0.9, jetTier: 2 }],                   // Ochre (warm) P4
    ['okafor', -760, -10, 2, {}],                                              // Teal (cool) P5
    ['alvarez', -1120, 12, 1, {}],                                             // Terracotta (warm) P6
    ['lindqvist', -1540, -10, 2, { shieldTimer: 5, shieldHits: 1, shieldTier: 2 }], // Slate (cool) P7
    ['moreau', -2080, 10, 1, {}],                                              // Plum (cool) P8
  ];
  pack.forEach(([id, ds, lat, temper, extra], idx) => {
    const k = kartById(state.karts, id);
    placeKartAt(k, spline, wrapS(playerS + ds, totalLen), lat, { lap: 2, temper, ...extra });
    k.rank = idx + 3;
  });

  // Compact segmented Tier III Triple Homing Bolts arcing cleanly from hero to P1 lead
  for (const [ds, lat] of [[68, -14], [108, 12], [140, -3]]) {
    const pose = sampleAtS(spline, wrapS(playerS + ds, totalLen));
    const trail = [];
    for (let k = 5; k >= 0; k--) {
      const tp = sampleAtS(spline, wrapS(pose.s - k * 10, totalLen));
      trail.push({ x: tp.x + tp.nx * lat * (1 - k * 0.08), y: tp.y + tp.ny * lat * (1 - k * 0.08) });
    }
    state.hazards.bolts.push({ ownerIndex: player.index, tier: 3, x: pose.x + pose.nx * lat, y: pose.y + pose.ny * lat, heading: pose.heading, speed: 650, homing: 4.8, radius: 11, rings: 3, life: 1.5, trail });
  }

  state.fx.rings.push(
    { x: lead.x, y: lead.y, r: 30, maxR: 48, color: '#D94326', accent: '#F2C14E', rings: 3, life: 0.25, maxLife: 0.35 },
    { x: crate.x, y: crate.y, r: 24, maxR: 44, color: '#D94326', accent: '#F2C14E', rings: 3, life: 0.28, maxLife: 0.4 },
  );
  for (let i = 0; i < 16; i++) {
    const back = 14 + i * 3.0;
    const spread = (i % 2 === 0 ? 1 : -1) * (4 + (i % 4) * 3.2);
    state.fx.particles.push({
      kind: 'spark',
      x: player.x - Math.cos(player.heading) * back - Math.sin(player.heading) * spread,
      y: player.y - Math.sin(player.heading) * back + Math.cos(player.heading) * spread,
      vx: 0, vy: 0, size: 4.2 + (i % 3),
      color: i % 3 === 0 ? '#D94326' : i % 3 === 1 ? '#F2C14E' : '#FAF6EC', life: 0.24, maxLife: 0.28,
    });
  }
  Object.assign(state.hud, {
    cornerName: z.name, cornerTimer: 3, gradeText: 'EARLY BRAKE', gradeSub: 'TEMPER III MAX',
    gradeColor: '#D94326', gradeTimer: 3, itemAlert: 'BOLT III FORGED!', itemAlertTimer: 3,
  });
}

function stageGridShot(state, loadRace) {
  // Real wide-pitched grid (row pitch 66px, player in P4 -> POS 4/8 matches grid slot)
  loadRace(0, false, 0);
  state.mode = 'racing'; state.paused = true; state.countdownTimer = 0; state.goBannerTimer = 0.9; state.raceTime = 0; state.elapsed = 0.5;
}

function stageFinishShot(state, loadRace) {
  loadRace(0, false, 0);
  state.mode = 'finished'; state.paused = true; state.raceTime = 54.68; state.elapsed = 2.0;
  const { spline } = state.track;
  const player = kartById(state.karts, 'rossi');

  placeKartAt(player, spline, 20, -6, { lap: 3, temper: 3, speed: 265, jetTimer: 1.2, jetTier: 3, invincibleTimer: 1.2 });
  Object.assign(player, { finished: true, finishTime: 54.68, bestLapTime: 17.42, lapStartTime: 36.8, rank: 1 });
  player.stats = { earlyGrades: 11, cleanGrades: 5, lateGrades: 1, temperUpgrades: 12, pickups: 11, itemsUsed: 11, itemsForged: { 1: 1, 2: 4, 3: 6 } };

  const order = ['sato', 'moretti', 'vance', 'alvarez', 'okafor', 'lindqvist', 'moreau'];
  const behind = [-82, -162, -248, -345, -455, -585, -730];
  const lats = [14, -14, 12, -12, 14, -10, 8];
  const rivals = order.map((id, idx) => {
    const r = kartById(state.karts, id);
    placeKartAt(r, spline, wrapS(behind[idx], spline.totalLength), lats[idx], { lap: 3, temper: (idx % 3) + 1, speed: 220 });
    r.rank = idx + 2; r.finished = idx === 0; r.finishTime = 54.68 + (idx + 1) * 0.62; r.estimatedFinishTime = r.finishTime;
    return r;
  });
  state.standings = [player, ...rivals];
  spawnFinishConfetti(state);
  state.hud.cornerName = 'FINISH STRAIGHT'; state.hud.cornerTimer = 3;
}

function stageVarietyShot(state, loadRace) {
  // Cava Azzurra (Quarry Slate, Reverse): Lap 3/3, tier-consistent TEMPER III + PULSE III.
  // Item clashes distributed across 4 separate sectors (zero pile-up on Sluice Chicane).
  loadRace(3, true, 2); // Player = Forest Mint (C. Vance)
  state.mode = 'racing'; state.paused = true; state.raceTime = 46.15; state.elapsed = 1.9; state.goBannerTimer = 0;
  const { spline, zones } = state.track;
  const totalLen = spline.totalLength;
  const player = kartById(state.karts, 'vance');

  // Sector A (top-center Ledge Sweep): Player with Tier III Orbital Shield + TEMPER III + PULSE III
  const heroS = wrapS(zones[4].apexS + 18, totalLen);
  placeKartAt(player, spline, heroS, -6, {
    lap: 3, temper: 3, drifting: true, slipAngle: 0.24,
    shieldTimer: 6.4, shieldHits: 2, shieldTier: 3, orbitalAngle: 0.85,
    heldItem: { id: 'pulse', tier: 3 },
  });
  player.rank = 3; player.bestLapTime = 18.12; player.lapStartTime = 36.2;

  // Spread all 7 rivals across distinct sectors (>= 110px separation, alternating warm/cool hues)
  const specs = [
    ['rossi', zones[5].apexS + 15, -10, 1, { temper: 2, jetTimer: 1.1, jetTier: 2 }],    // P1 (Chisel Hairpin)
    ['sato', zones[6].apexS - 80, 12, 2, { temper: 3 }],                                  // P2 (approaching Tar barrier)
    ['moretti', zones[7].apexS + 110, 10, 4, { temper: 2, spinTimer: 0.8, spinAngle: 0.9 }], // P4 (lower-right Pulse hit)
    ['okafor', zones[7].apexS - 10, -10, 5, { temper: 3 }],                               // P5 (lower-right Pulse caster)
    ['alvarez', zones[1].apexS + 85, 10, 6, { temper: 1 }],                               // P6 (left Magnet target)
    ['lindqvist', zones[1].apexS - 65, -10, 7, { temper: 2 }],                            // P7 (left Magnet caster)
    ['moreau', zones[2].apexS + 30, 8, 8, { temper: 1 }],                                 // P8 (top-left)
  ];
  const byId = {};
  for (const [id, s, lat, rank, extra] of specs) {
    const k = kartById(state.karts, id);
    placeKartAt(k, spline, wrapS(s, totalLen), lat, { lap: 3, ...extra });
    k.rank = rank;
    byId[id] = k;
  }

  // Sector B (Cobalt Basin right straight): Tier III Tar Barrier cleanly placed across road
  const tarPose = sampleAtS(spline, wrapS(zones[6].apexS - 20, totalLen));
  for (let i = -1; i <= 1; i++) {
    state.hazards.tars.push({ ownerIndex: player.index, tier: 3, x: tarPose.x + tarPose.nx * i * 22, y: tarPose.y + tarPose.ny * i * 22, radius: 21, rings: 3, life: 12, armDelay: 0 });
  }

  // Sector C (Quarry Drop lower-right): Clamped thin-stroke Mega Pulse III ring (r=96 -> 15% screen width)
  state.hazards.pulses.push({ x: byId.okafor.x, y: byId.okafor.y, r: 96, maxR: 112, color: '#1E5AA8', accent: '#F2C14E', rings: 3, life: 0.32, maxLife: 0.48 });

  // Sector D (Derrick Loop left side): Magnet Forge Snatch beam linking lindqvist -> alvarez
  state.hazards.beams.push({ fromX: byId.lindqvist.x, fromY: byId.lindqvist.y, toX: byId.alvarez.x, toY: byId.alvarez.y, color: '#7A3254', tier: 3, life: 0.42, maxLife: 0.55 });

  Object.assign(state.hud, {
    cornerName: zones[4].name, cornerTimer: 3, gradeText: 'EARLY BRAKE', gradeSub: 'TEMPER III MAX', gradeColor: '#D94326', gradeTimer: 3,
  });
}
