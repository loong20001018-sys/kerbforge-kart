// AI racing line controller: lookahead curvature steering, deliberate early braking & drifting
// in corner brake zones to build Temper I->III, overtaking lane offset, and tactical item use.

import { sampleAtS } from '../track/spline.js';
import { forwardDeltaS } from '../track/geometry.js';
import { normalizeAngle } from './physics.js';
import { useHeldItem } from './items.js';

export function computeAiControl(kart, state, dt) {
  const { spline, zones } = state.track;
  const totalLen = spline.totalLength;
  const s = kart.proj.s;

  // Dynamic lane preference (swaps occasionally to overtake or hit exit crates)
  kart.aiLaneTimer -= dt;
  if (kart.aiLaneTimer <= 0) {
    kart.aiLaneTimer = 1.6 + state.rng.next() * 2.4;
    kart.aiLaneOffset = (state.rng.next() - 0.5) * 26;
  }

  // Slight steer toward nearby active exit crate if kart can pick up / upgrade
  let targetLane = kart.aiLaneOffset;
  const wantsCrate = !kart.heldItem || kart.temper > kart.heldItem.tier;
  if (wantsCrate) {
    for (const c of state.crates) {
      if (!c.active) continue;
      const ahead = forwardDeltaS(s, c.s, totalLen);
      if (ahead > 12 && ahead < 115) {
        // Compute crate's approximate lateral position
        const cp = sampleAtS(spline, c.s);
        targetLane = (c.x - cp.x) * cp.nx + (c.y - cp.y) * cp.ny;
        break;
      }
    }
  }

  // Lookahead point along racing line
  const lookAhead = 52 + Math.max(0, kart.speed) * 0.24;
  const targetSample = sampleAtS(spline, s + lookAhead);
  const farSample = sampleAtS(spline, s + lookAhead + 55);
  const tx = targetSample.x + targetSample.nx * targetLane;
  const ty = targetSample.y + targetSample.ny * targetLane;

  const desiredAngle = Math.atan2(ty - kart.y, tx - kart.x);
  const angleError = normalizeAngle(desiredAngle - kart.heading);
  const steer = Math.max(-1, Math.min(1, angleError * 2.15));

  // Corner brake-zone check: AI intentionally brakes early & drifts to build Temper!
  let brake = false;
  let drift = false;
  const sharpTurnAhead = Math.abs(targetSample.curvature) > 0.0068 || Math.abs(farSample.curvature) > 0.0075;

  for (const z of zones) {
    const rel = forwardDeltaS(z.brakeStartS, s, totalLen);
    if (rel >= 0 && rel <= z.brakeLen) {
      // Brake early inside the brake zone to reliably earn Temper upgrades
      if (rel < z.brakeLen * 0.62 && kart.speed > 142 && kart.aiTemperSkill > 0.25) {
        brake = true;
      }
      if (Math.abs(angleError) > 0.22 && kart.speed > 125) {
        drift = true;
      }
      break;
    }
  }

  if (sharpTurnAhead && Math.abs(angleError) > 0.42 && kart.speed > 175) {
    drift = true;
  }

  // Gentle rubber-banding keeps the 8-kart pack exciting without breaking fairness
  const throttle = !brake;

  // Tactical AI item use
  kart.aiItemCooldown = Math.max(0, kart.aiItemCooldown - dt);
  if (kart.heldItem && kart.aiItemCooldown <= 0 && !kart.finished) {
    const shouldFire = shouldAiUseItem(kart, state);
    if (shouldFire) {
      useHeldItem(kart, state);
      kart.aiItemCooldown = 1.6 + state.rng.next() * 1.4;
    }
  }

  return { throttle, brake, drift, steer };
}

function shouldAiUseItem(kart, state) {
  const { id } = kart.heldItem;
  if (id === 'jet' || id === 'shield') return Math.abs(kart.proj.sample.curvature) < 0.006;
  if (id === 'magnet') return true;
  if (id === 'tar') {
    return state.karts.some(
      (r) => r.index !== kart.index && Math.hypot(r.x - kart.x, r.y - kart.y) < 165,
    );
  }
  if (id === 'pulse') {
    return state.karts.some(
      (r) => r.index !== kart.index && Math.hypot(r.x - kart.x, r.y - kart.y) < 145,
    );
  }
  if (id === 'bolt') {
    return state.karts.some((r) => {
      if (r.index === kart.index || r.finished) return false;
      const d = Math.hypot(r.x - kart.x, r.y - kart.y);
      if (d > 290) return false;
      const ang = Math.abs(normalizeAngle(Math.atan2(r.y - kart.y, r.x - kart.x) - kart.heading));
      return ang < 0.45;
    });
  }
  return false;
}
