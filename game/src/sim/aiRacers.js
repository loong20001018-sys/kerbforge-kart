// AI racer decision-making (high-bank Surge vs low-apex shortcut strategy, mild rubber-banding,
// tactical item usage) and kart-to-kart lateral bump / shield orbital collisions.

import { SEGMENT_LEN } from '../config.js';
import { findSegment } from '../road/segments.js';
import { triggerHitSpin } from './drift.js';
import { useHeldItem } from './items.js';
import { signedDeltaZ } from './surgeCharge.js';

export function computeAiControl(kart, state, dt) {
  const { track, karts, crates } = state;
  const trackLen = track.trackLength;
  const seg = findSegment(track, kart.z);
  const aheadSeg = findSegment(track, kart.z + SEGMENT_LEN * 14);

  kart.aiLaneTimer -= dt;
  if (kart.aiLaneTimer <= 0) {
    kart.aiLaneTimer = 1.4 + state.rng.next() * 2.2;
    kart.aiBaseLane = (state.rng.next() - 0.5) * 0.7;
  }

  // Decide tactical line: climb the high outer bank wall to charge Surge, or dive the low inner apex!
  let targetX = kart.aiBaseLane;
  let drift = false;

  const activeBank = aheadSeg.bankSide !== 0 && aheadSeg.bankStrength > 0.35 ? aheadSeg : (seg.bankSide !== 0 ? seg : null);
  if (activeBank) {
    const wantsSurge = kart.surgeTier < 3 && kart.aiBankPref > 0.38;
    if (wantsSurge) {
      targetX = activeBank.bankSide * 0.72; // Ride high on glowing outer bank
      if (Math.abs(kart.x - targetX) < 0.32 && kart.speed > 5500) drift = true;
    } else {
      targetX = -activeBank.bankSide * 0.68; // Dive low inner apex shortcut
    }
  } else {
    // Steer toward upcoming active crate if empty or upgrading tier
    if (!kart.heldItem || kart.surgeTier > kart.heldItem.tier) {
      for (const c of crates) {
        if (!c.active) continue;
        const dz = signedDeltaZ(kart.z, c.z, trackLen);
        if (dz > 120 && dz < 1800) { targetX = c.x; break; }
      }
    }
  }

  // Mild rubber-banding keeps the 8-kart pack tight & exciting
  const player = karts.find((k) => k.isPlayer);
  let throttle = true;
  if (player && !kart.isPlayer && !player.finished) {
    const leadGap = kart.distanceTraveled - player.distanceTraveled;
    if (leadGap > 5200) {
      kart.speed = Math.min(kart.speed, 10800);
    } else if (leadGap < -5200 && kart.boostTimer <= 0) {
      kart.boostTimer = 0.25;
      kart.boostAmount = 950;
    }
  }

  const errX = targetX - kart.x;
  const steer = Math.max(-1, Math.min(1, errX * 2.6));

  // Tactical AI item activation
  kart.aiItemCooldown = Math.max(0, kart.aiItemCooldown - dt);
  if (kart.heldItem && kart.aiItemCooldown <= 0 && !kart.finished) {
    const id = kart.heldItem.id;
    let fire = id === 'jet' || id === 'shield' || id === 'magnet';
    if (id === 'bolt') {
      fire = karts.some((r) => r.index !== kart.index && !r.finished && signedDeltaZ(kart.z, r.z, trackLen) > 200 && signedDeltaZ(kart.z, r.z, trackLen) < 2400);
    } else if (id === 'tar' || id === 'pulse') {
      fire = karts.some((r) => r.index !== kart.index && !r.finished && Math.abs(signedDeltaZ(kart.z, r.z, trackLen)) < 1200);
    }
    if (fire) {
      useHeldItem(kart, state);
      kart.aiItemCooldown = 1.8 + state.rng.next() * 1.5;
    }
  }

  return { throttle, brake: false, drift, steer };
}

export function stepKartCollisions(state) {
  const { karts, track } = state;
  const trackLen = track.trackLength;

  for (let i = 0; i < karts.length; i++) {
    const a = karts[i];
    for (let j = i + 1; j < karts.length; j++) {
      const b = karts[j];
      const dz = Math.abs(signedDeltaZ(a.z, b.z, trackLen));
      const dx = b.x - a.x;
      if (dz < 210 && Math.abs(dx) < 0.24) {
        const dir = dx >= 0 ? 1 : -1;
        const push = (0.24 - Math.abs(dx)) * 0.55;
        a.x -= dir * push;
        b.x += dir * push;
        a.bumpVx -= dir * 1.4;
        b.bumpVx += dir * 1.4;

        // Shield bump boost / Tier III orbital knocker / Invincible Jet ramming
        resolveContactPower(a, b, state);
        resolveContactPower(b, a, state);
      }
    }
  }
}

function resolveContactPower(attacker, victim, state) {
  if (attacker.invincibleTimer > 0 && victim.invincibleTimer <= 0) {
    triggerHitSpin(victim, state);
  } else if (attacker.shieldTimer > 0 && attacker.shieldTier >= 2) {
    attacker.boostTimer = Math.max(attacker.boostTimer, 0.8);
    attacker.boostAmount = Math.max(attacker.boostAmount, 2200);
    if (attacker.shieldTier === 3) triggerHitSpin(victim, state);
  }
}
