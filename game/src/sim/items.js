// Exit item crates, Temper forging on pickup, and simulation of all 6 items x 3 tiers:
// BOLT, JET, TAR, PULSE, SHIELD, MAGNET.

import { CRATE_PICKUP_RADIUS, CRATE_RESPAWN_TIME, KART_RADIUS } from '../config.js';
import { ITEM_BY_ID, ITEM_IDS } from '../data/items.js';
import { normalizeAngle, triggerSpinOut } from './physics.js';
import { spendTemperOnForge } from './temper.js';

export function stepItemsAndCrates(state, dt) {
  const { crates, karts, hazards } = state;

  for (const crate of crates) {
    crate.pulsePhase += dt * 3.2;
    if (!crate.active) {
      crate.respawnTimer -= dt;
      if (crate.respawnTimer <= 0) {
        crate.active = true;
        crate.x = crate.baseX;
        crate.y = crate.baseY;
        crate.pulledBy = null;
      }
      continue;
    }
    if (crate.pulledBy !== null) {
      const target = karts[crate.pulledBy];
      if (target) {
        const dx = target.x - crate.x;
        const dy = target.y - crate.y;
        const d = Math.hypot(dx, dy) || 1;
        crate.x += (dx / d) * 420 * dt;
        crate.y += (dy / d) * 420 * dt;
      }
    }
    for (const kart of karts) {
      if (kart.finished || (kart.heldItem && kart.temper <= kart.heldItem.tier)) continue;
      if (Math.hypot(kart.x - crate.x, kart.y - crate.y) <= CRATE_PICKUP_RADIUS) {
        forgeItemFromCrate(kart, crate, state);
        break;
      }
    }
  }

  for (let i = hazards.bolts.length - 1; i >= 0; i--) {
    const b = hazards.bolts[i];
    b.life -= dt;
    if (b.life <= 0) { hazards.bolts.splice(i, 1); continue; }
    if (b.homing > 0) {
      const target = findHomingTarget(b, karts);
      if (target) {
        const diff = normalizeAngle(Math.atan2(target.y - b.y, target.x - b.x) - b.heading);
        b.heading = normalizeAngle(b.heading + Math.max(-b.homing * dt, Math.min(b.homing * dt, diff)));
      }
    }
    b.x += Math.cos(b.heading) * b.speed * dt;
    b.y += Math.sin(b.heading) * b.speed * dt;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 10 + b.tier * 4) b.trail.shift();

    let hit = false;
    for (const kart of karts) {
      if (kart.index === b.ownerIndex || kart.finished) continue;
      if (Math.hypot(kart.x - b.x, kart.y - b.y) <= KART_RADIUS + b.radius) {
        triggerSpinOut(kart, state, 1.2);
        if (state.enableFx) {
          state.fx.rings.push({ x: b.x, y: b.y, r: 8, maxR: 28 + b.tier * 12, color: '#D94326', accent: '#F2C14E', rings: b.tier, life: 0.35, maxLife: 0.35 });
        }
        hit = true;
        break;
      }
    }
    if (hit) hazards.bolts.splice(i, 1);
  }

  for (let i = hazards.tars.length - 1; i >= 0; i--) {
    const t = hazards.tars[i];
    t.life -= dt;
    if (t.armDelay > 0) t.armDelay -= dt;
    if (t.life <= 0) { hazards.tars.splice(i, 1); continue; }
    for (const kart of karts) {
      if (kart.finished || (t.armDelay > 0 && kart.index === t.ownerIndex)) continue;
      if (Math.hypot(kart.x - t.x, kart.y - t.y) <= t.radius + KART_RADIUS * 0.55) {
        const spun = triggerSpinOut(kart, state, 1.2);
        if (spun || kart.shieldHits > 0) hazards.tars.splice(i, 1);
        break;
      }
    }
  }

  for (let i = hazards.pulses.length - 1; i >= 0; i--) {
    const p = hazards.pulses[i];
    p.life -= dt;
    const t = 1 - Math.max(0, p.life / p.maxLife);
    p.r = 16 + (p.maxR - 16) * (1 - (1 - t) * (1 - t));
    if (p.life <= 0) hazards.pulses.splice(i, 1);
  }
  for (let i = hazards.beams.length - 1; i >= 0; i--) {
    hazards.beams[i].life -= dt;
    if (hazards.beams[i].life <= 0) hazards.beams.splice(i, 1);
  }
}

export function forgeItemFromCrate(kart, crate, state) {
  const tier = spendTemperOnForge(kart);
  const itemId = pickWeightedItem(kart, state.rng);
  kart.heldItem = { id: itemId, tier };
  kart.stats.pickups += 1;
  crate.active = false;
  crate.respawnTimer = CRATE_RESPAWN_TIME;
  crate.pulledBy = null;

  if (kart.isPlayer) {
    state.hud.forgeFlash = 0.85;
    state.hud.itemAlert = `${ITEM_BY_ID[itemId].name} ${'I'.repeat(tier)} FORGED!`;
    state.hud.itemAlertTimer = 1.4;
    if (state.audio) state.audio.playPickup(tier);
  }
  if (state.enableFx) {
    state.fx.rings.push({
      x: crate.x, y: crate.y, r: 10, maxR: 36 + tier * 12,
      color: tier === 3 ? '#D94326' : tier === 2 ? '#1E5AA8' : '#5C6D7E',
      accent: '#F2C14E', rings: tier, life: 0.4, maxLife: 0.4,
    });
  }
}

export function useHeldItem(kart, state) {
  if (!kart.heldItem || kart.spinTimer > 0 || kart.finished) return false;
  const { id, tier } = kart.heldItem;
  const spec = ITEM_BY_ID[id].tiers[tier];
  kart.heldItem = null;
  kart.stats.itemsUsed += 1;

  if (id === 'bolt') {
    for (let i = 0; i < spec.count; i++) {
      const off = spec.count === 1 ? 0 : (i - (spec.count - 1) * 0.5) * spec.spread;
      const h = normalizeAngle(kart.heading + off);
      const sx = kart.x + Math.cos(h) * 24;
      const sy = kart.y + Math.sin(h) * 24;
      state.hazards.bolts.push({ ownerIndex: kart.index, tier, x: sx, y: sy, heading: h, speed: spec.speed, homing: spec.homing, radius: spec.radius, rings: spec.rings, life: spec.life, trail: [{ x: sx, y: sy }] });
    }
  } else if (id === 'jet') {
    kart.jetTimer = spec.duration;
    kart.jetBoost = spec.boost;
    kart.jetTier = tier;
    if (spec.invincible) kart.invincibleTimer = Math.max(kart.invincibleTimer, spec.duration);
    if (spec.shockwave > 0) {
      state.hazards.pulses.push({ x: kart.x, y: kart.y, r: 18, maxR: spec.shockwave, color: '#D94326', accent: '#F2C14E', rings: 3, life: 0.45, maxLife: 0.45 });
      for (const r of state.karts) {
        if (r.index === kart.index || r.finished) continue;
        const dx = r.x - kart.x; const dy = r.y - kart.y; const d = Math.hypot(dx, dy);
        if (d > 0.1 && d <= spec.shockwave) { r.knockVx += (dx / d) * 230; r.knockVy += (dy / d) * 230; }
      }
    }
  } else if (id === 'tar') {
    const bx = kart.x - Math.cos(kart.heading) * 28;
    const by = kart.y - Math.sin(kart.heading) * 28;
    const px = -Math.sin(kart.heading); const py = Math.cos(kart.heading);
    for (let i = 0; i < spec.count; i++) {
      const off = spec.count === 1 ? 0 : (i - (spec.count - 1) * 0.5) * spec.spacing;
      state.hazards.tars.push({ ownerIndex: kart.index, tier, x: bx + px * off, y: by + py * off, radius: spec.radius, rings: spec.rings, life: spec.life, armDelay: 0.45 });
    }
  } else if (id === 'pulse') {
    state.hazards.pulses.push({ x: kart.x, y: kart.y, r: 16, maxR: spec.radius, color: tier === 3 ? '#D94326' : '#1E5AA8', accent: '#F2C14E', rings: spec.rings, life: 0.48, maxLife: 0.48 });
    let hitAny = false;
    for (const r of state.karts) {
      if (r.index === kart.index || r.finished) continue;
      const dx = r.x - kart.x; const dy = r.y - kart.y; const d = Math.hypot(dx, dy);
      if (d > 0.1 && d <= spec.radius) {
        hitAny = true;
        r.knockVx += (dx / d) * spec.force;
        r.knockVy += (dy / d) * spec.force;
        if (spec.stun) triggerSpinOut(r, state, 1.2);
        else r.slowTimer = Math.max(r.slowTimer, 0.9);
      }
    }
    if (spec.stealBoost > 0 && hitAny) {
      kart.boostTimer = Math.max(kart.boostTimer, 1.25);
      kart.boostAmount = Math.max(kart.boostAmount, spec.stealBoost);
    }
  } else if (id === 'shield') {
    kart.shieldTimer = spec.duration;
    kart.shieldHits = spec.hits;
    kart.shieldTier = tier;
    if (state.enableFx) {
      state.fx.rings.push({ x: kart.x, y: kart.y, r: 14, maxR: 38 + tier * 6, color: '#236B4E', accent: '#FAF6EC', rings: spec.rings, life: 0.35, maxLife: 0.35 });
    }
  } else if (id === 'magnet') {
    activateMagnet(kart, tier, spec, state);
  }

  if (kart.isPlayer && state.audio) state.audio.playItemUse(id, tier);
  return true;
}

function activateMagnet(kart, tier, spec, state) {
  if (spec.mode === 'crate') {
    let best = null; let bestD = spec.range;
    for (const c of state.crates) {
      if (!c.active) continue;
      const d = Math.hypot(c.x - kart.x, c.y - kart.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) {
      best.pulledBy = kart.index;
      state.hazards.beams.push({ fromX: kart.x, fromY: kart.y, toX: best.x, toY: best.y, color: '#7A3254', tier, life: 0.45, maxLife: 0.45 });
    }
    kart.boostTimer = Math.max(kart.boostTimer, 0.7);
    kart.boostAmount = Math.max(kart.boostAmount, spec.boost);
  } else {
    let target = null; let bestD = spec.range;
    for (const r of state.karts) {
      if (r.index === kart.index || r.finished) continue;
      const d = Math.hypot(r.x - kart.x, r.y - kart.y);
      if (d < bestD && (r.distanceTraveled >= kart.distanceTraveled - 60 || !target)) { bestD = d; target = r; }
    }
    if (target) {
      target.slowTimer = Math.max(target.slowTimer, 1.35);
      state.hazards.beams.push({ fromX: kart.x, fromY: kart.y, toX: target.x, toY: target.y, color: tier === 3 ? '#D94326' : '#7A3254', tier, life: 0.55, maxLife: 0.55 });
      if (spec.mode === 'snatch') {
        if (target.heldItem) { kart.heldItem = { ...target.heldItem }; target.heldItem = null; }
        else kart.heldItem = { id: 'bolt', tier: 2 };
      }
    }
    kart.boostTimer = Math.max(kart.boostTimer, 1.45);
    kart.boostAmount = Math.max(kart.boostAmount, spec.boost);
  }
}

function findHomingTarget(bolt, karts) {
  let best = null; let bestScore = Infinity;
  for (const k of karts) {
    if (k.index === bolt.ownerIndex || k.finished) continue;
    const dx = k.x - bolt.x; const dy = k.y - bolt.y; const d = Math.hypot(dx, dy);
    if (d > 340) continue;
    const ang = Math.abs(normalizeAngle(Math.atan2(dy, dx) - bolt.heading));
    if (ang > 1.35) continue;
    const score = d + ang * 90;
    if (score < bestScore) { bestScore = score; best = k; }
  }
  return best;
}

function pickWeightedItem(kart, rng) {
  if (kart.rank <= 2 && rng.next() < 0.45) return rng.pick(['shield', 'tar', 'pulse']);
  if (kart.rank >= 6 && rng.next() < 0.48) return rng.pick(['jet', 'bolt', 'magnet']);
  return rng.pick(ITEM_IDS);
}
