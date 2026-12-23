// 6 Overdrive items x 3 Surge tiers simulation:
// BOLT (1/2/3 homing), JET (boost/long/invincible), TAR (1/2/3 slicks),
// PULSE (knockback rings), SHIELD (1-hit/+bump/2-hit orbitals), MAGNET (crate/siphon/steal).

import { ITEM_BY_ID } from '../data/items.js';
import { wrapZ } from '../road/segments.js';
import { triggerHitSpin } from './drift.js';
import { signedDeltaZ } from './surgeCharge.js';

export function useHeldItem(kart, state) {
  if (!kart.heldItem || kart.spinTimer > 0 || kart.finished) return false;
  const { id, tier } = kart.heldItem;
  const spec = ITEM_BY_ID[id].tiers[tier];
  kart.heldItem = null;
  kart.stats.itemsUsed += 1;

  const trackLen = state.track.trackLength;

  if (id === 'bolt') {
    for (let i = 0; i < spec.count; i++) {
      const offX = spec.count === 1 ? 0 : (i - (spec.count - 1) * 0.5) * spec.spreadX;
      state.hazards.bolts.push({
        ownerIndex: kart.index,
        tier,
        z: wrapZ(kart.z + 260 + i * 110, trackLen),
        x: Math.max(-0.95, Math.min(0.95, kart.x + offX)),
        speed: spec.speed,
        homing: spec.homing,
        life: spec.life,
        targetIndex: -1,
      });
    }
  } else if (id === 'jet') {
    kart.jetTimer = spec.duration;
    kart.jetBoost = spec.boost;
    if (spec.invincible) kart.invincibleTimer = Math.max(kart.invincibleTimer, spec.duration);
  } else if (id === 'tar') {
    for (let i = 0; i < spec.count; i++) {
      const offX = spec.count === 1 ? 0 : (i - (spec.count - 1) * 0.5) * spec.spacingX;
      state.hazards.tars.push({
        ownerIndex: kart.index,
        tier,
        z: wrapZ(kart.z - 280, trackLen),
        x: Math.max(-0.92, Math.min(0.92, kart.x + offX)),
        width: spec.width,
        life: spec.life,
        armDelay: 0.45,
      });
    }
  } else if (id === 'pulse') {
    state.hazards.pulses.push({
      ownerIndex: kart.index,
      tier,
      z: kart.z,
      x: kart.x,
      life: 0.52,
      maxLife: 0.52,
    });
    let hitAny = false;
    for (const r of state.karts) {
      if (r.index === kart.index || r.finished) continue;
      const dz = Math.abs(signedDeltaZ(kart.z, r.z, trackLen));
      const dx = r.x - kart.x;
      if (dz <= spec.rangeZ && Math.abs(dx) <= spec.rangeX) {
        hitAny = true;
        r.bumpVx += (dx >= 0 ? 1 : -1) * spec.pushX * 4.5;
        if (spec.stun) triggerHitSpin(r, state);
        else r.slowTimer = Math.max(r.slowTimer, 0.9);
      }
    }
    if (spec.stealBoost > 0 && hitAny) {
      kart.boostTimer = Math.max(kart.boostTimer, 1.15);
      kart.boostAmount = Math.max(kart.boostAmount, spec.stealBoost);
    }
  } else if (id === 'shield') {
    kart.shieldTimer = spec.duration;
    kart.shieldHits = spec.hits;
    kart.shieldTier = tier;
  } else if (id === 'magnet') {
    activateMagnet(kart, tier, spec, state);
  }

  if (kart.isPlayer && state.audio) state.audio.playItemFire(id, tier);
  return true;
}

function activateMagnet(kart, tier, spec, state) {
  const trackLen = state.track.trackLength;
  if (spec.mode === 'crate') {
    let best = null; let bestDz = spec.rangeZ;
    for (const c of state.crates) {
      if (!c.active) continue;
      const dz = signedDeltaZ(kart.z, c.z, trackLen);
      if (dz > 0 && dz < bestDz) { bestDz = dz; best = c; }
    }
    if (best) best.pulledBy = kart.index;
    kart.boostTimer = Math.max(kart.boostTimer, 0.75);
    kart.boostAmount = Math.max(kart.boostAmount, spec.boost);
  } else {
    let target = null; let bestDz = spec.rangeZ;
    for (const r of state.karts) {
      if (r.index === kart.index || r.finished) continue;
      const dz = signedDeltaZ(kart.z, r.z, trackLen);
      if (dz > 0 && dz < bestDz) { bestDz = dz; target = r; }
    }
    if (target) {
      target.slowTimer = Math.max(target.slowTimer, 1.3);
      if (spec.mode === 'steal') {
        if (target.heldItem) {
          kart.heldItem = { ...target.heldItem };
          target.heldItem = null;
        } else {
          kart.heldItem = { id: 'bolt', tier: 2 };
        }
      }
    }
    kart.boostTimer = Math.max(kart.boostTimer, 1.35);
    kart.boostAmount = Math.max(kart.boostAmount, spec.boost);
  }
}

export function stepItemHazards(state, dt) {
  const { hazards, karts, track } = state;
  const trackLen = track.trackLength;
  const player = karts.find((k) => k.isPlayer);
  state.hud.warningActive = false;
  state.hud.warningSide = 0;

  // 1. Homing Bolts traveling forward along 3D road
  for (let i = hazards.bolts.length - 1; i >= 0; i--) {
    const b = hazards.bolts[i];
    b.life -= dt;
    if (b.life <= 0) { hazards.bolts.splice(i, 1); continue; }

    b.z = wrapZ(b.z + b.speed * dt, trackLen);

    // Find nearest rival ahead within homing lock cone
    let target = null;
    let bestDz = 2600;
    for (const k of karts) {
      if (k.index === b.ownerIndex || k.finished) continue;
      const dz = signedDeltaZ(b.z, k.z, trackLen);
      if (dz > -120 && dz < bestDz) { bestDz = dz; target = k; }
    }
    if (target) {
      b.targetIndex = target.index;
      b.x += (target.x - b.x) * Math.min(1, b.homing * dt);
      // Trigger incoming warning chevron if targeting player from behind!
      if (player && target.isPlayer && bestDz > 60 && bestDz < 2000) {
        state.hud.warningActive = true;
        state.hud.warningSide = Math.max(-1, Math.min(1, b.x - player.x));
      }
    }

    // Impact check
    let hit = false;
    for (const k of karts) {
      if (k.index === b.ownerIndex || k.finished) continue;
      const dz = Math.abs(signedDeltaZ(b.z, k.z, trackLen));
      const dx = Math.abs(b.x - k.x);
      if (dz < 210 && dx < 0.25) {
        triggerHitSpin(k, state);
        hit = true;
        break;
      }
    }
    if (hit) hazards.bolts.splice(i, 1);
  }

  // 2. Tar slicks on road
  for (let i = hazards.tars.length - 1; i >= 0; i--) {
    const t = hazards.tars[i];
    t.life -= dt;
    if (t.armDelay > 0) t.armDelay -= dt;
    if (t.life <= 0) { hazards.tars.splice(i, 1); continue; }

    for (const k of karts) {
      if (k.finished || (t.armDelay > 0 && k.index === t.ownerIndex)) continue;
      const dz = Math.abs(signedDeltaZ(t.z, k.z, trackLen));
      const dx = Math.abs(t.x - k.x);
      if (dz < 160 && dx < t.width * 0.72) {
        triggerHitSpin(k, state);
        hazards.tars.splice(i, 1);
        break;
      }
    }
  }

  // 3. Expanding pulse ring decay
  for (let i = hazards.pulses.length - 1; i >= 0; i--) {
    hazards.pulses[i].life -= dt;
    if (hazards.pulses[i].life <= 0) hazards.pulses.splice(i, 1);
  }
}
