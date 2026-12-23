// Closed Catmull-Rom spline construction, uniform arc-length resampling, tangents,
// normals, curvature, and true reverse-layout transformation.

import { SPLINE_SAMPLES } from '../config.js';

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (
      (2 * p1[0]) +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
    ),
    0.5 * (
      (2 * p1[1]) +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
    ),
  ];
}

export function orientedControlPoints(points, reverse = false) {
  if (!reverse) return points.map((p) => [p[0], p[1]]);
  // Reverse traversal while keeping segment 0->1 as the start/finish straight (p1 -> p0)
  const n = points.length;
  const out = [];
  out.push([points[1][0], points[1][1]]);
  out.push([points[0][0], points[0][1]]);
  for (let i = n - 1; i >= 2; i--) {
    out.push([points[i][0], points[i][1]]);
  }
  return out;
}

export function mapControlIndex(origIndex, totalPoints, reverse = false) {
  if (!reverse) return origIndex;
  return (totalPoints + 1 - origIndex) % totalPoints;
}

export function buildSpline(rawPoints, reverse = false, sampleCount = SPLINE_SAMPLES) {
  const pts = orientedControlPoints(rawPoints, reverse);
  const n = pts.length;
  const densePerSeg = 24;
  const denseCount = n * densePerSeg;
  const dense = [];
  const cumLen = [0];

  for (let i = 0; i < denseCount; i++) {
    const seg = Math.floor(i / densePerSeg);
    const localT = (i % densePerSeg) / densePerSeg;
    const p0 = pts[(seg - 1 + n) % n];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % n];
    const p3 = pts[(seg + 2) % n];
    const pt = catmullRomPoint(p0, p1, p2, p3, localT);
    dense.push({ x: pt[0], y: pt[1], u: i / denseCount });
    if (i > 0) {
      const prev = dense[i - 1];
      cumLen.push(cumLen[i - 1] + Math.hypot(pt[0] - prev.x, pt[1] - prev.y));
    }
  }
  const closeDist = Math.hypot(dense[0].x - dense[denseCount - 1].x, dense[0].y - dense[denseCount - 1].y);
  const totalLength = cumLen[denseCount - 1] + closeDist;

  // Map each control point index to its raw arc-length before shifting s=0 to the start/finish line
  const rawControlS = [];
  for (let i = 0; i < n; i++) {
    rawControlS.push(cumLen[i * densePerSeg]);
  }

  // Place s=0 at 82% along segment 0->1 so all 8 wide-pitched grid boxes sit cleanly on the straight
  const startDenseIdx = Math.round(0.82 * densePerSeg);
  const startOffset = cumLen[startDenseIdx];

  const samples = [];
  let cursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetS = (i / sampleCount) * totalLength;
    const rawS = (targetS + startOffset) % totalLength;
    if (rawS < cumLen[cursor]) cursor = 0;
    while (cursor < denseCount - 1 && cumLen[cursor + 1] <= rawS) cursor++;
    const nextIdx = (cursor + 1) % denseCount;
    const segStart = cumLen[cursor];
    const segEnd = nextIdx === 0 ? totalLength : cumLen[nextIdx];
    const frac = segEnd > segStart ? (rawS - segStart) / (segEnd - segStart) : 0;
    const a = dense[cursor];
    const b = dense[nextIdx];
    samples.push({
      s: targetS,
      t: i / sampleCount,
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      tx: 1,
      ty: 0,
      nx: 0,
      ny: 1,
      heading: 0,
      curvature: 0,
    });
  }

  // Compute tangents, right-hand normals, heading, and signed curvature
  const ds = totalLength / sampleCount;
  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    const next = samples[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const s = samples[i];
    s.tx = dx / len;
    s.ty = dy / len;
    // Right-hand perpendicular normal in screen coordinates (y-down)
    s.nx = -s.ty;
    s.ny = s.tx;
    s.heading = Math.atan2(s.ty, s.tx);
  }

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const next = samples[(i + 2) % sampleCount];
    let dTheta = next.heading - prev.heading;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;
    samples[i].curvature = dTheta / (4 * ds);
  }

  const controlPointS = rawControlS.map((s) => (s - startOffset + totalLength) % totalLength);

  return {
    samples,
    sampleCount,
    totalLength,
    stepLen: ds,
    controlPoints: pts,
    controlPointS,
    reverse,
  };
}

export function wrapS(s, totalLength) {
  const r = s % totalLength;
  return r < 0 ? r + totalLength : r;
}

export function sampleAtS(spline, s) {
  const wrapped = wrapS(s, spline.totalLength);
  const fIdx = (wrapped / spline.totalLength) * spline.sampleCount;
  const i0 = Math.floor(fIdx) % spline.sampleCount;
  const i1 = (i0 + 1) % spline.sampleCount;
  const frac = fIdx - Math.floor(fIdx);
  const a = spline.samples[i0];
  const b = spline.samples[i1];

  const tx = a.tx + (b.tx - a.tx) * frac;
  const ty = a.ty + (b.ty - a.ty) * frac;
  const tLen = Math.hypot(tx, ty) || 1;
  const ntx = tx / tLen;
  const nty = ty / tLen;

  return {
    s: wrapped,
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    tx: ntx,
    ty: nty,
    nx: -nty,
    ny: ntx,
    heading: Math.atan2(nty, ntx),
    curvature: a.curvature + (b.curvature - a.curvature) * frac,
  };
}
