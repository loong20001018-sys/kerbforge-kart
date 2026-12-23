// Track ribbon polygons, kerbs, start/finish gantry, 8 staggered grid boxes,
// and fast point-to-track projection for physics, kerbs, and race progress.

import { KART_COUNT, KERB_WIDTH, TRACK_HALF_WIDTH } from '../config.js';
import { sampleAtS, wrapS } from './spline.js';

export function buildTrackGeometry(spline) {
  const halfW = TRACK_HALF_WIDTH;
  const outer = [];
  const inner = [];
  const kerbStrips = [];

  for (let i = 0; i < spline.sampleCount; i++) {
    const p = spline.samples[i];
    outer.push({ x: p.x + p.nx * halfW, y: p.y + p.ny * halfW });
    inner.push({ x: p.x - p.nx * halfW, y: p.y - p.ny * halfW });
  }

  // Generate painted kerb runs along corners where |curvature| exceeds threshold
  const kerbThresh = 0.0042;
  let active = null;
  for (let i = 0; i < spline.sampleCount; i++) {
    const p = spline.samples[i];
    const absK = Math.abs(p.curvature);
    if (absK >= kerbThresh) {
      // Apex inside kerb + outer exit kerb
      const side = p.curvature > 0 ? 1 : -1;
      if (!active || active.side !== side) {
        if (active && active.indices.length >= 3) kerbStrips.push(active);
        active = { side, indices: [i] };
      } else {
        active.indices.push(i);
      }
    } else if (active) {
      if (active.indices.length >= 3) kerbStrips.push(active);
      active = null;
    }
  }
  if (active && active.indices.length >= 3) kerbStrips.push(active);

  // Start/finish gantry at s = 0
  const startPose = sampleAtS(spline, 0);
  const gantry = {
    x: startPose.x,
    y: startPose.y,
    tx: startPose.tx,
    ty: startPose.ty,
    nx: startPose.nx,
    ny: startPose.ny,
    heading: startPose.heading,
    halfWidth: halfW + KERB_WIDTH + 6,
  };

  // 8 staggered starting grid boxes behind s = 0 (pitch >= 1.8x kart length, zero sprite overlap)
  const gridSlots = [];
  for (let rank = 0; rank < KART_COUNT; rank++) {
    const row = Math.floor(rank / 2);
    const col = rank % 2; // 0 = left/inside, 1 = right/outside
    const backDist = 38 + row * 66 + col * 26;
    const lateral = col === 0 ? -18 : 18;
    const slotS = wrapS(-backDist, spline.totalLength);
    const pose = sampleAtS(spline, slotS);
    gridSlots.push({
      rank,
      s: slotS,
      lateral,
      x: pose.x + pose.nx * lateral,
      y: pose.y + pose.ny * lateral,
      heading: pose.heading,
      tx: pose.tx,
      ty: pose.ty,
      nx: pose.nx,
      ny: pose.ny,
    });
  }

  return {
    halfWidth: halfW,
    kerbWidth: KERB_WIDTH,
    outer,
    inner,
    kerbStrips,
    gantry,
    gridSlots,
  };
}

export function projectPointToTrack(spline, x, y, hintIndex = -1) {
  const samples = spline.samples;
  const count = spline.sampleCount;
  let bestIdx = 0;
  let bestD2 = Infinity;

  if (hintIndex >= 0 && hintIndex < count) {
    // Local window search first for O(1) per frame; fallback to global if far
    const window = 28;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (hintIndex + offset + count) % count;
      const p = samples[idx];
      const dx = x - p.x;
      const dy = y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = idx;
      }
    }
  }

  if (bestD2 > 110 * 110) {
    bestD2 = Infinity;
    for (let i = 0; i < count; i++) {
      const p = samples[i];
      const dx = x - p.x;
      const dy = y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
  }

  const p = samples[bestIdx];
  const dx = x - p.x;
  const dy = y - p.y;
  const along = dx * p.tx + dy * p.ty;
  const lateral = dx * p.nx + dy * p.ny;
  const s = wrapS(p.s + along, spline.totalLength);
  const absLat = Math.abs(lateral);

  return {
    index: bestIdx,
    s,
    lateral,
    distance: Math.sqrt(bestD2),
    onRoad: absLat <= TRACK_HALF_WIDTH,
    onKerb: absLat > TRACK_HALF_WIDTH - 4 && absLat <= TRACK_HALF_WIDTH + KERB_WIDTH + 2,
    offTrack: absLat > TRACK_HALF_WIDTH + KERB_WIDTH + 2,
    sample: p,
  };
}

export function forwardDeltaS(fromS, toS, totalLength) {
  let d = (toS - fromS) % totalLength;
  if (d < 0) d += totalLength;
  return d;
}

export function signedDeltaS(fromS, toS, totalLength) {
  let d = (toS - fromS) % totalLength;
  if (d > totalLength * 0.5) d -= totalLength;
  if (d < -totalLength * 0.5) d += totalLength;
  return d;
}

export function minDistToSpline(spline, x, y) {
  let minD2 = Infinity;
  for (let i = 0; i < spline.sampleCount; i += 2) {
    const p = spline.samples[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}
