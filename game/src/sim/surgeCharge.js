// Bank Surge charging system:
// - Carving the glowing high outer banked wall charges Surge Tiers I -> II -> III.
// - Diving the low inner apex shortcut grants position/arc bonus with ZERO Surge charge.
// - Driving through exit item crate rows Overcharges a random item at current Surge tier and spends 1 tier.

import { CRATE_RESPAWN_TIME, MAX_SURGE, SURGE_CHARGE_PER_SEC, SURGE_DRIFT_MULT, TIER_STYLE } from '../config.js';
import { ITEM_BY_ID, ITEM_IDS } from '../data/items.js';
import { findSegment } from '../road/segments.js';

export function stepBankSurgeAndCrates(state, dt) {
  const { track, karts, crates } = state;
  const trackLen = track.trackLength;

  // 1. Update high-bank Surge charging for all 8 karts
  for (const kart of karts) {
    if (kart.finished || kart.spinTimer > 0) continue;
    const seg = findSegment(track, kart.z);

    if (kart.bankLine === 'high_bank' && kart.speed > 3200) {
      const driftMult = kart.drifting ? SURGE_DRIFT_MULT : 1.0;
      const gain = SURGE_CHARGE_PER_SEC * driftMult * kart.spec.surgeRate * (0.65 + 0.35 * seg.bankStrength) * dt;
      kart.stats.highBankTime += dt;

      if (kart.surgeTier < MAX_SURGE) {
        kart.surgeCharge += gain;
        if (kart.surgeCharge >= 1.0) {
          kart.surgeCharge -= 1.0;
          kart.surgeTier = Math.min(MAX_SURGE, kart.surgeTier + 1);
          kart.surgeFlash = 0.7;
          kart.stats.surgeUpgrades += 1;
          if (kart.surgeTier === MAX_SURGE) kart.surgeCharge = 1.0;
          if (kart.isPlayer) {
            state.hud.banner = `SURGE ${TIER_STYLE[kart.surgeTier].roman} CHARGED!`;
            state.hud.bannerColor = TIER_STYLE[kart.surgeTier].fill;
            state.hud.bannerTimer = 1.3;
            if (state.audio) state.audio.playSurgeTier(kart.surgeTier);
          }
        }
      } else {
        kart.surgeCharge = 1.0;
      }
    } else if (kart.bankLine === 'low_apex' && kart.speed > 3200) {
      // Low inner apex shortcut: faster arc around corner, explicitly ZERO Surge charge!
      kart.stats.lowApexTime += dt;
    }
  }

  // 2. Update exit crate respawns, magnet pulls, and pickups
  for (const crate of crates) {
    if (!crate.active) {
      crate.respawnTimer -= dt;
      if (crate.respawnTimer <= 0) {
        crate.active = true;
        crate.x = crate.baseX;
        crate.z = crate.baseZ;
        crate.pulledBy = null;
      }
      continue;
    }

    if (crate.pulledBy !== null) {
      const owner = karts[crate.pulledBy];
      if (owner) {
        const dz = signedDeltaZ(crate.z, owner.z, trackLen);
        crate.z = ((crate.z + Math.sign(dz) * Math.min(Math.abs(dz), 18000 * dt)) % trackLen + trackLen) % trackLen;
        crate.x += (owner.x - crate.x) * Math.min(1, 9 * dt);
      }
    }

    for (const kart of karts) {
      if (kart.finished) continue;
      // Pick up if empty, OR upgrade if current Surge tier exceeds held item tier
      if (kart.heldItem && kart.surgeTier <= kart.heldItem.tier) continue;
      const dz = Math.abs(signedDeltaZ(kart.z, crate.z, trackLen));
      const dx = Math.abs(kart.x - crate.x);
      if (dz < 250 && dx < 0.30) {
        pickupOverdriveCrate(kart, crate, state);
        break;
      }
    }
  }
}

export function pickupOverdriveCrate(kart, crate, state) {
  const tier = kart.surgeTier;
  // Spend one Surge tier on forging an Overdrive item (III->II, II->I, I->I)
  kart.surgeTier = Math.max(1, kart.surgeTier - 1);
  kart.surgeCharge = kart.surgeTier === MAX_SURGE ? 1 : 0;
  kart.surgeFlash = 0.8;

  const itemId = pickWeightedItem(kart, state.rng);
  kart.heldItem = { id: itemId, tier };
  kart.stats.pickups += 1;
  kart.stats.itemsByTier[tier] = (kart.stats.itemsByTier[tier] || 0) + 1;

  crate.active = false;
  crate.respawnTimer = CRATE_RESPAWN_TIME;
  crate.pulledBy = null;

  if (kart.isPlayer) {
    state.hud.banner = `${ITEM_BY_ID[itemId].name} ${'I'.repeat(tier)} OVERCHARGED!`;
    state.hud.bannerColor = TIER_STYLE[tier].fill;
    state.hud.bannerTimer = 1.4;
    if (state.audio) state.audio.playPickup(tier);
  }
}

function pickWeightedItem(kart, rng) {
  if (kart.rank <= 2 && rng.next() < 0.45) return rng.pick(['shield', 'tar', 'pulse']);
  if (kart.rank >= 6 && rng.next() < 0.48) return rng.pick(['jet', 'bolt', 'magnet']);
  return rng.pick(ITEM_IDS);
}

export function signedDeltaZ(fromZ, toZ, trackLen) {
  let d = (toZ - fromZ) % trackLen;
  if (d > trackLen * 0.5) d -= trackLen;
  if (d < -trackLen * 0.5) d += trackLen;
  return d;
}
