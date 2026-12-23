// Perspective projection from segmented 3D road coordinates to 1280x800 screen space,
// including dynamic boost FOV kick, hill elevation interpolation, and banked road tilt.

import { CAMERA_DEPTH, CAMERA_HEIGHT, CANVAS_H, CANVAS_W, ROAD_WIDTH, SEGMENT_LEN } from '../config.js';
import { bankEdgeLift } from './bankedCorners.js';

export function projectPoint(p, camX, camY, camZ, camDepth, width = CANVAS_W, height = CANVAS_H) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  const cz = Math.max(12, p.camera.z);
  const scale = camDepth / cz;
  p.screen.scale = scale;
  p.screen.x = Math.round(width * 0.5 + scale * p.camera.x * width * 0.5);
  p.screen.y = Math.round(height * 0.5 - scale * p.camera.y * height * 0.5);
  p.screen.w = Math.round(scale * ROAD_WIDTH * width * 0.5);
}

/**
 * Computes banked left/right road edge Y coordinates on screen so the outer bank wall
 * visibly rises while the inner apex dips into the corner.
 */
export function bankedEdgeYs(seg, screenY, screenW) {
  const lift = bankEdgeLift(seg) * screenW;
  if (lift <= 0.1) return { leftY: screenY, rightY: screenY, wallLift: 0 };
  if (seg.bankSide < 0) {
    // High outer wall on LEFT, low inner apex on RIGHT
    return { leftY: screenY - lift, rightY: screenY + lift * 0.35, wallLift: lift };
  }
  // High outer wall on RIGHT, low inner apex on LEFT
  return { leftY: screenY + lift * 0.35, rightY: screenY - lift, wallLift: lift };
}

/** Projects a lateral offset x (-1..+1) onto a tilted banked segment screen line. */
export function lateralScreenPos(seg, screenX, screenY, screenW, lateralX) {
  const { leftY, rightY } = bankedEdgeYs(seg, screenY, screenW);
  const t = (lateralX + 1) * 0.5; // 0 at left edge (-1), 1 at right edge (+1)
  return {
    x: screenX + lateralX * screenW,
    y: leftY + (rightY - leftY) * t,
  };
}

/** Computes dynamic camera state for the current frame (FOV kick on boost, smooth hill Y). */
export function computeCamera(track, player, boostKick = 0) {
  const trackLen = track.trackLength;
  const playerZ = ((player.z % trackLen) + trackLen) % trackLen;
  const camDepth = CAMERA_DEPTH * (1 - boostKick * 0.14); // wider FOV kick on boost
  const playerOffsetZ = CAMERA_HEIGHT * CAMERA_DEPTH;
  const camZ = ((playerZ - playerOffsetZ) % trackLen + trackLen) % trackLen;

  const baseIdx = Math.floor(camZ / SEGMENT_LEN) % track.segmentCount;
  const basePercent = (camZ % SEGMENT_LEN) / SEGMENT_LEN;
  const baseSeg = track.segments[baseIdx];

  const playerIdx = Math.floor(playerZ / SEGMENT_LEN) % track.segmentCount;
  const playerPercent = (playerZ % SEGMENT_LEN) / SEGMENT_LEN;
  const playerSeg = track.segments[playerIdx];

  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;
  const camY = playerY + CAMERA_HEIGHT;
  // Soft lateral camera tracking (55%) keeps the road centered in frame while showing
  // the player kart visibly carving up onto the outer bank wall or diving the inner apex!
  const camX = player.x * ROAD_WIDTH * 0.55;
  const playerScreenOffsetX = (player.x - camX / ROAD_WIDTH) * 440;

  // Subtle camera roll (clamped <= 2.6° so horizon & road always stay level-ish and centered)
  const rawRoll =
    playerSeg.bankSide !== 0 && playerSeg.bankStrength > 0.2
      ? -playerSeg.bankSide * playerSeg.bankStrength * Math.max(0, player.x * playerSeg.bankSide) * 0.042
      : 0;
  const bankRoll = Math.max(-0.045, Math.min(0.045, rawRoll));

  return {
    camX,
    camY,
    camZ,
    camDepth,
    baseIdx,
    basePercent,
    baseSeg,
    playerIdx,
    playerSeg,
    playerY,
    bankRoll,
    playerScreenOffsetX,
  };
}
