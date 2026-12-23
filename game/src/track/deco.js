// Deterministic flat-enamel diorama scenery (trees, villas, ponds, rocks, grandstands)
// placed with guaranteed clearance from the track ribbon, brake boards, and HUD margins.

import { CANVAS_H, CANVAS_W, TRACK_HALF_WIDTH } from '../config.js';
import { createRng } from '../rng.js';
import { minDistToSpline } from './geometry.js';

export function buildTrackDeco(circuit, spline, zones) {
  let seed = 17;
  for (let i = 0; i < circuit.id.length; i++) {
    seed = (seed * 31 + circuit.id.charCodeAt(i)) >>> 0;
  }
  const rng = createRng(seed);
  const items = [];
  const roadClearance = TRACK_HALF_WIDTH + 36;

  function isClear(x, y, radius) {
    if (x < 48 || x > CANVAS_W - 48 || y < 96 || y > CANVAS_H - 54) return false;
    if (minDistToSpline(spline, x, y) < roadClearance + radius) return false;
    for (const z of zones) {
      if (Math.hypot(x - z.boardX, y - z.boardY) < radius + 28) return false;
      if (Math.hypot(x - z.labelX, y - z.labelY) < radius + 44) return false;
    }
    for (const it of items) {
      if (Math.hypot(x - it.x, y - it.y) < radius + it.radius + 10) return false;
    }
    return true;
  }

  // 1. Central landmark pond / quarry basin / courtyard feature
  for (let attempt = 0; attempt < 36; attempt++) {
    const cx = rng.range(310, 960);
    const cy = rng.range(260, 520);
    const r = rng.range(34, 52);
    if (isClear(cx, cy, r + 10)) {
      items.push({
        kind: circuit.decoTheme === 'mesa' || circuit.decoTheme === 'canyon' ? 'mesa' : 'pond',
        x: cx,
        y: cy,
        radius: r,
        angle: rng.range(-0.4, 0.4),
        aspect: rng.range(0.62, 0.85),
      });
      break;
    }
  }

  // 2. Enamel buildings / villas / grandstands / kilns (3-5 structures)
  for (let attempt = 0; attempt < 90 && items.length < 6; attempt++) {
    const x = rng.range(90, CANVAS_W - 90);
    const y = rng.range(112, CANVAS_H - 72);
    const w = rng.range(36, 56);
    const h = rng.range(22, 34);
    const rad = Math.hypot(w, h) * 0.55;
    if (isClear(x, y, rad)) {
      items.push({
        kind: 'building',
        x,
        y,
        w,
        h,
        radius: rad,
        angle: rng.range(-0.35, 0.35),
        roof: attempt % 2 === 0 ? circuit.palette.accentB : circuit.palette.accentA,
      });
    }
  }

  // 3. Trees / cypresses / boulders (24-34 diorama props)
  for (let attempt = 0; attempt < 260 && items.length < 36; attempt++) {
    const x = rng.range(52, CANVAS_W - 52);
    const y = rng.range(100, CANVAS_H - 58);
    const isRock = (circuit.decoTheme === 'quarry' || circuit.decoTheme === 'alpine' || circuit.decoTheme === 'canyon')
      ? rng.next() < 0.45
      : rng.next() < 0.22;
    const r = isRock ? rng.range(10, 17) : rng.range(11, 20);
    if (isClear(x, y, r)) {
      items.push({
        kind: isRock ? 'rock' : 'tree',
        x,
        y,
        radius: r,
        shade: rng.next(),
        angle: rng.range(0, Math.PI * 2),
      });
    }
  }

  return items;
}
