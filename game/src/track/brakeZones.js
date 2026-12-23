// Corner brake zones, painted asphalt chevrons, roadside brake boards,
// exit item crate anchors, and readable non-overlapping corner name labels.

import { CANVAS_H, CANVAS_W, TRACK_HALF_WIDTH } from '../config.js';
import { mapControlIndex, sampleAtS, wrapS } from './spline.js';
import { minDistToSpline } from './geometry.js';

export function buildBrakeZones(circuit, spline) {
  const totalPoints = circuit.points.length;
  const totalLen = spline.totalLength;

  // Map each named corner to its arc-length apex in current forward/reverse orientation
  const rawCorners = circuit.corners.map((corner, origIdx) => {
    const mappedIdx = mapControlIndex(corner.pointIndex, totalPoints, spline.reverse);
    const apexS = spline.controlPointS[mappedIdx];
    return {
      origIdx,
      name: corner.name,
      pointIndex: mappedIdx,
      apexS,
    };
  });

  // Sort by traversal order around the lap (from s = 0 upward)
  rawCorners.sort((a, b) => a.apexS - b.apexS);

  const zones = [];
  const crates = [];
  const placedLabels = [];

  for (let i = 0; i < rawCorners.length; i++) {
    const c = rawCorners[i];
    const prevS = rawCorners[(i - 1 + rawCorners.length) % rawCorners.length].apexS;
    const nextS = rawCorners[(i + 1) % rawCorners.length].apexS;
    const gapBefore = (c.apexS - prevS + totalLen) % totalLen;
    const gapAfter = (nextS - c.apexS + totalLen) % totalLen;

    const brakeLen = Math.min(118, Math.max(76, gapBefore * 0.42));
    const exitLen = Math.min(82, Math.max(52, gapAfter * 0.30));

    const brakeStartS = wrapS(c.apexS - brakeLen, totalLen);
    const boardS = wrapS(c.apexS - brakeLen * 0.58, totalLen);
    const exitS = wrapS(c.apexS + exitLen, totalLen);
    const crateS = wrapS(c.apexS + exitLen * 0.72, totalLen);

    const apexPose = sampleAtS(spline, c.apexS);
    const boardPose = sampleAtS(spline, boardS);
    const cratePose = sampleAtS(spline, crateS);

    // Determine outside of the turn for the brake board sign
    const turnSign = apexPose.curvature >= 0 ? 1 : -1;
    const boardSide = -turnSign; // outside of the corner
    const boardDist = TRACK_HALF_WIDTH + 20;
    const boardX = boardPose.x + boardPose.nx * boardSide * boardDist;
    const boardY = boardPose.y + boardPose.ny * boardSide * boardDist;

    // Place corner label on the clearest side of the apex (prefer infield)
    const labelPos = findClearLabelPosition(spline, apexPose, turnSign, placedLabels);
    placedLabels.push(labelPos);

    // Slight exit lateral offset toward corner outside (classic racing line exit)
    const crateLat = boardSide * 10;
    const crateX = cratePose.x + cratePose.nx * crateLat;
    const crateY = cratePose.y + cratePose.ny * crateLat;

    zones.push({
      id: i,
      name: c.name,
      apexS: c.apexS,
      brakeStartS,
      boardS,
      exitS,
      brakeLen,
      exitLen,
      turnSign,
      apexPose,
      boardPose,
      boardX,
      boardY,
      boardSide,
      labelX: labelPos.x,
      labelY: labelPos.y,
    });

    crates.push({
      id: i,
      cornerId: i,
      cornerName: c.name,
      s: crateS,
      x: crateX,
      y: crateY,
      baseX: crateX,
      baseY: crateY,
      active: true,
      respawnTimer: 0,
      pulsePhase: i * 0.8,
      pulledBy: null,
    });
  }

  return { zones, crates };
}

function findClearLabelPosition(spline, apexPose, turnSign, placedLabels) {
  const candidates = [
    { side: turnSign, dist: TRACK_HALF_WIDTH + 34 },
    { side: turnSign, dist: TRACK_HALF_WIDTH + 48 },
    { side: -turnSign, dist: TRACK_HALF_WIDTH + 34 },
    { side: turnSign, dist: TRACK_HALF_WIDTH + 64 },
  ];

  let best = {
    x: clamp(apexPose.x + apexPose.nx * turnSign * (TRACK_HALF_WIDTH + 34), 92, CANVAS_W - 92),
    y: clamp(apexPose.y + apexPose.ny * turnSign * (TRACK_HALF_WIDTH + 34), 104, CANVAS_H - 58),
    score: -Infinity,
  };

  for (const cand of candidates) {
    const x = clamp(apexPose.x + apexPose.nx * cand.side * cand.dist, 92, CANVAS_W - 92);
    const y = clamp(apexPose.y + apexPose.ny * cand.side * cand.dist, 104, CANVAS_H - 58);
    const roadDist = minDistToSpline(spline, x, y);
    let overlapPenalty = 0;
    for (const prev of placedLabels) {
      const dx = Math.abs(x - prev.x);
      const dy = Math.abs(y - prev.y);
      if (dx < 98 && dy < 24) overlapPenalty += 120;
    }
    const infieldBonus = cand.side === turnSign ? 14 : 0;
    const score = Math.min(roadDist, 72) + infieldBonus - overlapPenalty;
    if (score > best.score) {
      best = { x, y, score };
    }
  }
  return { x: best.x, y: best.y };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
