// Brake-zone evaluation and Temper forging state machine (I -> II -> III).
// Braking before the chevron board & exiting clean raises Temper +1 tier;
// late-braking off-track drops Temper to I; forging a crate spends 1 tier.

import { MAX_TEMPER, TIER_STYLE } from '../config.js';
import { forwardDeltaS } from '../track/geometry.js';

export function stepKartTemper(kart, ctrl, state, dt) {
  const { spline, zones } = state.track;
  const totalLen = spline.totalLength;
  const s = kart.proj.s;

  if (kart.gradeTimer > 0) kart.gradeTimer = Math.max(0, kart.gradeTimer - dt);

  // If currently inside a tracked brake zone, update entry braking / drift / cleanliness
  if (kart.activeZoneId >= 0) {
    const z = zones[kart.activeZoneId];
    const rel = forwardDeltaS(z.brakeStartS, s, totalLen);
    const entryEnd = z.brakeLen + 20;
    const zoneTotal = z.brakeLen + z.exitLen;

    if (rel <= entryEnd) {
      if (ctrl.brake || ctrl.drift || kart.speed < kart.zoneEntrySpeed - 18) {
        kart.zoneBraked = true;
      }
      if (ctrl.drift) {
        kart.zoneDrifted = true;
      }
    }
    if (kart.proj.offTrack) {
      kart.zoneOfftrack = true;
    }

    // Completed corner exit -> evaluate Temper grade
    if (rel >= zoneTotal && rel < totalLen * 0.5) {
      evaluateCornerZone(kart, z, state);
      kart.activeZoneId = -1;
    } else if (rel > totalLen * 0.7) {
      // Backed out before entering
      kart.activeZoneId = -1;
    }
    return;
  }

  // Otherwise check if kart entered any corner's brake zone
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const rel = forwardDeltaS(z.brakeStartS, s, totalLen);
    if (rel >= 0 && rel <= z.brakeLen * 0.85) {
      kart.activeZoneId = z.id;
      kart.zoneBraked = Boolean(ctrl.brake || ctrl.drift);
      kart.zoneDrifted = Boolean(ctrl.drift);
      kart.zoneOfftrack = kart.proj.offTrack;
      kart.zoneEntrySpeed = kart.speed;

      // Update player's active named-corner HUD banner
      if (kart.isPlayer) {
        state.hud.cornerName = z.name;
        state.hud.cornerTimer = 2.6;
      }
      break;
    }
  }
}

function evaluateCornerZone(kart, zone, state) {
  if (kart.zoneBraked && !kart.zoneOfftrack) {
    const prevTier = kart.temper;
    const nextTier = Math.min(MAX_TEMPER, prevTier + 1);
    const grade = kart.zoneDrifted ? 'EARLY' : 'CLEAN';
    kart.temper = nextTier;
    kart.lastGrade = grade;
    kart.gradeTimer = 1.45;
    kart.forgeFlash = 0.65;
    if (grade === 'EARLY') kart.stats.earlyGrades += 1;
    else kart.stats.cleanGrades += 1;
    if (nextTier > prevTier) {
      kart.stats.temperUpgrades += 1;
    }

    if (kart.isPlayer) {
      state.hud.gradeText = `${grade} BRAKE`;
      state.hud.gradeSub = nextTier === 3 ? 'TEMPER III MAX' : `TEMPER ${TIER_STYLE[nextTier].roman}`;
      state.hud.gradeColor = nextTier === 3 ? '#D94326' : '#1E5AA8';
      state.hud.gradeTimer = 1.55;
      if (state.audio) state.audio.playForge(nextTier);
    }

    if (state.enableFx) {
      spawnTemperBurst(state, kart, nextTier);
    }
  } else if (!kart.zoneBraked && kart.zoneOfftrack) {
    kart.temper = 1;
    kart.lastGrade = 'LATE';
    kart.gradeTimer = 1.35;
    kart.stats.lateGrades += 1;

    if (kart.isPlayer) {
      state.hud.gradeText = 'LATE BRAKE';
      state.hud.gradeSub = 'TEMPER RESET → I';
      state.hud.gradeColor = '#5C6D7E';
      state.hud.gradeTimer = 1.45;
      if (state.audio) state.audio.playLate();
    }
  }
}

export function spendTemperOnForge(kart) {
  const forgedTier = kart.temper;
  kart.temper = Math.max(1, kart.temper - 1);
  kart.forgeFlash = 0.75;
  kart.stats.itemsForged[forgedTier] = (kart.stats.itemsForged[forgedTier] || 0) + 1;
  return forgedTier;
}

function spawnTemperBurst(state, kart, tier) {
  const style = TIER_STYLE[tier];
  state.fx.rings.push({
    x: kart.x,
    y: kart.y,
    r: 12,
    maxR: 34 + tier * 10,
    color: style.fill,
    accent: '#F2C14E',
    rings: tier,
    life: 0.42,
    maxLife: 0.42,
  });
  for (let i = 0; i < 6 + tier * 3; i++) {
    const a = (i / (6 + tier * 3)) * Math.PI * 2;
    const spd = state.rng.range(60, 140);
    state.fx.particles.push({
      kind: 'spark',
      x: kart.x,
      y: kart.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: 4 + tier * 0.6,
      color: i % 2 === 0 ? '#F2C14E' : style.fill,
      life: 0.36,
      maxLife: 0.36,
    });
  }
}
