// Banked corner geometry helpers: inner apex shortcut aprons, exit item crate rows,
// and high-bank vs low-apex line classification for Surge charging.

import { HIGH_BANK_THRESHOLD, LOW_APEX_THRESHOLD, SEGMENT_LEN } from '../config.js';

export function attachBankedCornerFeatures(segments, exitCrateAnchors) {
  // Mark inner apex shortcut strip on every segment with substantial bank tilt
  for (const seg of segments) {
    if (seg.bankSide !== 0 && seg.bankStrength >= 0.45) {
      seg.hasShortcut = true;
      seg.shortcutSide = -seg.bankSide; // inner apex sits opposite the outer high bank
    }
  }

  // Spawn glowing exit crate rows (4 crates across the road) right after each banked corner
  const crates = [];
  let id = 0;
  const lanes = [-0.62, -0.22, 0.22, 0.62];
  for (const anchor of exitCrateAnchors) {
    const z = (anchor.segIndex % segments.length) * SEGMENT_LEN;
    for (const laneX of lanes) {
      crates.push({
        id: id++,
        segIndex: anchor.segIndex % segments.length,
        z,
        x: laneX,
        baseX: laneX,
        baseZ: z,
        active: true,
        respawnTimer: 0,
        bobPhase: id * 0.75,
        pulledBy: null,
      });
    }
  }
  return crates;
}

/**
 * Classifies where a kart is riding inside a road segment:
 *  - 'high_bank': riding the tilted high outer banked wall -> charges Surge I->III
 *  - 'low_apex':  diving the low inner apex shortcut strip -> faster arc, zero Surge charge
 *  - 'neutral':   standard center asphalt
 */
export function classifyBankLine(seg, lateralX) {
  if (!seg || seg.bankSide === 0 || seg.bankStrength < 0.3) return 'neutral';
  const signedOuter = lateralX * seg.bankSide;
  if (signedOuter >= HIGH_BANK_THRESHOLD && signedOuter <= 1.18) {
    return 'high_bank';
  }
  if (signedOuter <= -LOW_APEX_THRESHOLD && signedOuter >= -1.16) {
    return 'low_apex';
  }
  return 'neutral';
}

/** Vertical lift (in road-width fraction) applied to outer bank edge for perspective rendering. */
export function bankEdgeLift(seg) {
  if (!seg || seg.bankSide === 0 || seg.bankStrength <= 0) return 0;
  return seg.bankStrength * 0.068;
}
