// Segmented pseudo-3D road projection & back-to-front renderer:
// terrain stripes, tilted banked asphalt, red/white rumble kerbs, lane dashes,
// glowing neon-amber/cyan banked walls with chevrons, and inner apex shortcut strips.

import { CANVAS_H, CANVAS_W, DRAW_DISTANCE, SEGMENT_LEN } from '../config.js';
import { bankedEdgeYs, projectPoint } from '../road/projector.js';

export function projectAndDrawRoad(ctx, state, cam) {
  const { track, elapsed } = state;
  const { segments, segmentCount, trackLength, circuit } = track;
  const pal = circuit.palette;

  let x = 0;
  let dx = -(cam.baseSeg.curve * cam.basePercent);
  let maxY = CANVAS_H;

  const visible = [];

  // Forward pass: project segments & compute per-segment hill occlusion clipY
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const idx = (cam.baseIdx + n) % segmentCount;
    const seg = segments[idx];
    const looped = idx < cam.baseIdx;
    const loopOffset = looped ? trackLength : 0;

    projectPoint(seg.p1, cam.camX - x, cam.camY, cam.camZ - loopOffset, cam.camDepth);
    projectPoint(seg.p2, cam.camX - x - dx, cam.camY, cam.camZ - loopOffset, cam.camDepth);

    x += dx;
    dx += seg.curve;

    seg.clipY = maxY;
    seg.visible = false;

    if (seg.p1.camera.z <= cam.camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }

    seg.visible = true;
    visible.push(seg);
    maxY = seg.p2.screen.y;
  }

  // Draw road segments back-to-front (painter's algorithm)
  for (let i = visible.length - 1; i >= 0; i--) {
    const seg = visible[i];
    drawRoadSegment(ctx, seg, pal, elapsed);
  }

  // Extrapolate foreground road skirt from visible[0] cleanly past CANVAS_H so banked
  // road edges never lift off the bottom of the screen and expose grass under the player kart!
  if (visible.length > 0) {
    drawForegroundSkirt(ctx, visible[0], pal, elapsed);
  }

  return { visible, horizonY: maxY };
}

function drawForegroundSkirt(ctx, seg, pal, elapsed) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const dy = Math.max(4, p1.y - p2.y);
  const targetY = CANVAS_H + 140;
  if (p1.y >= targetY) return;
  const t = Math.min(6, (targetY - p1.y) / dy);
  const ext = {
    ...seg,
    p1: { screen: { x: p1.x + (p1.x - p2.x) * t, y: targetY, w: p1.w + (p1.w - p2.w) * t } },
    p2: { screen: { x: p1.x, y: p1.y, w: p1.w } },
  };
  drawRoadSegment(ctx, ext, pal, elapsed);
}

function drawRoadSegment(ctx, seg, pal, elapsed) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;

  // 1. Saturated terrain grass band spanning full width
  ctx.fillStyle = seg.color.grass;
  ctx.fillRect(0, p2.y, CANVAS_W, Math.max(1, p1.y - p2.y + 1));

  // Compute banked left/right road edges
  const e1 = bankedEdgeYs(seg, p1.y, p1.w);
  const e2 = bankedEdgeYs(seg, p2.y, p2.w);

  const l1x = p1.x - p1.w;
  const r1x = p1.x + p1.w;
  const l2x = p2.x - p2.w;
  const r2x = p2.x + p2.w;

  const kerb1 = p1.w * 0.14;
  const kerb2 = p2.w * 0.14;

  // 2. Inner apex shortcut dirt/chevron apron (when on a banked corner)
  if (seg.hasShortcut && seg.shortcutSide !== 0) {
    drawApexShortcut(ctx, seg, p1, p2, e1, e2, pal);
  }

  // 3. Alternating red/white rumble kerbs along both edges
  ctx.fillStyle = seg.color.rumble;
  quad(ctx, l1x - kerb1, e1.leftY, l1x, e1.leftY, l2x, e2.leftY, l2x - kerb2, e2.leftY);
  quad(ctx, r1x, e1.rightY, r1x + kerb1, e1.rightY, r2x + kerb2, e2.rightY, r2x, e2.rightY);

  // 4. Main tilted asphalt ribbon
  ctx.fillStyle = seg.color.road;
  quad(ctx, l1x, e1.leftY, r1x, e1.rightY, r2x, e2.rightY, l2x, e2.leftY);

  // Crisp white asphalt shoulder lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const edge1 = Math.max(1.5, p1.w * 0.022);
  const edge2 = Math.max(1, p2.w * 0.022);
  quad(ctx, l1x + edge1, e1.leftY, l1x + edge1 * 2.2, e1.leftY, l2x + edge2 * 2.2, e2.leftY, l2x + edge2, e2.leftY);
  quad(ctx, r1x - edge1 * 2.2, e1.rightY, r1x - edge1, e1.rightY, r2x - edge2, e2.rightY, r2x - edge2 * 2.2, e2.rightY);

  // 5. High-bank Surge charging lane strip on asphalt (outer 35% of banked road glows subtly)
  if (seg.bankSide !== 0 && seg.bankStrength > 0.25) {
    const isLeft = seg.bankSide < 0;
    const tIn = isLeft ? 0.28 : 0.72;
    const ax1 = isLeft ? l1x : p1.x + p1.w * 0.44;
    const bx1 = isLeft ? p1.x - p1.w * 0.44 : r1x;
    const ax2 = isLeft ? l2x : p2.x + p2.w * 0.44;
    const bx2 = isLeft ? p2.x - p2.w * 0.44 : r2x;
    const ay1 = e1.leftY + (e1.rightY - e1.leftY) * (isLeft ? 0 : tIn);
    const by1 = e1.leftY + (e1.rightY - e1.leftY) * (isLeft ? tIn : 1);
    const ay2 = e2.leftY + (e2.rightY - e2.leftY) * (isLeft ? 0 : tIn);
    const by2 = e2.leftY + (e2.rightY - e2.leftY) * (isLeft ? tIn : 1);

    ctx.fillStyle = seg.index % 4 < 2 ? 'rgba(255, 183, 3, 0.26)' : 'rgba(0, 229, 255, 0.20)';
    quad(ctx, ax1, ay1, bx1, by1, bx2, by2, ax2, ay2);
  }

  // 6. Center lane dashes
  if (seg.color.lane) {
    const midY1 = (e1.leftY + e1.rightY) * 0.5;
    const midY2 = (e2.leftY + e2.rightY) * 0.5;
    const lw1 = Math.max(2, p1.w * 0.024);
    const lw2 = Math.max(1, p2.w * 0.024);
    ctx.fillStyle = seg.color.lane;
    quad(ctx, p1.x - lw1, midY1, p1.x + lw1, midY1, p2.x + lw2, midY2, p2.x - lw2, midY2);
  }

  // 7. Checkered Start/Finish line across segments 0..3
  if (seg.isStartLine) {
    const cells = 10;
    for (let c = 0; c < cells; c++) {
      const f0 = c / cells;
      const f1 = (c + 1) / cells;
      ctx.fillStyle = (c + seg.index) % 2 === 0 ? '#FFFFFF' : '#101828';
      quad(
        ctx,
        l1x + (r1x - l1x) * f0, e1.leftY + (e1.rightY - e1.leftY) * f0,
        l1x + (r1x - l1x) * f1, e1.leftY + (e1.rightY - e1.leftY) * f1,
        l2x + (r2x - l2x) * f1, e2.leftY + (e2.rightY - e2.leftY) * f1,
        l2x + (r2x - l2x) * f0, e2.leftY + (e2.rightY - e2.leftY) * f0,
      );
    }
  }

  // 8. Raised, glowing banked outer wall/rail with bright amber/cyan chevrons!
  if (seg.bankSide !== 0 && seg.bankStrength > 0.12) {
    drawBankWall(ctx, seg, p1, p2, e1, e2, pal, elapsed);
  }
}

function drawBankWall(ctx, seg, p1, p2, e1, e2, pal, elapsed) {
  const isLeft = seg.bankSide < 0;
  const s = seg.bankStrength;
  // Sleek raised glowing road-edge barrier (not a half-screen cliff)
  const h1 = Math.min(130, p1.w * 0.145 * s);
  const h2 = Math.min(130, p2.w * 0.145 * s);
  const lean1 = Math.min(48, p1.w * 0.055 * s) * (isLeft ? -1 : 1);
  const lean2 = Math.min(48, p2.w * 0.055 * s) * (isLeft ? -1 : 1);

  const bx1 = isLeft ? p1.x - p1.w * 1.04 : p1.x + p1.w * 1.04;
  const bx2 = isLeft ? p2.x - p2.w * 1.04 : p2.x + p2.w * 1.04;
  const by1 = isLeft ? e1.leftY : e1.rightY;
  const by2 = isLeft ? e2.leftY : e2.rightY;

  const tx1 = bx1 + lean1;
  const tx2 = bx2 + lean2;
  const ty1 = by1 - h1;
  const ty2 = by2 - h2;

  // Dark metallic banked rail backing for sharp contrast
  ctx.fillStyle = seg.index % 2 === 0 ? '#162236' : '#1F2F4A';
  quad(ctx, bx1, by1, tx1, ty1, tx2, ty2, bx2, by2);

  // Glowing animated neon-amber / cyan chevron energy band along middle of rail
  const phase = Math.floor(seg.index - elapsed * 14);
  const isHot = ((phase % 4) + 4) % 4 < 2;
  ctx.fillStyle = isHot ? pal.bankGlow : pal.bankEdge;
  const m1a = 0.28; const m1b = 0.72;
  quad(
    ctx,
    bx1 + (tx1 - bx1) * m1a, by1 + (ty1 - by1) * m1a,
    bx1 + (tx1 - bx1) * m1b, by1 + (ty1 - by1) * m1b,
    bx2 + (tx2 - bx2) * m1b, by2 + (ty2 - by2) * m1b,
    bx2 + (tx2 - bx2) * m1a, by2 + (ty2 - by2) * m1a,
  );

  // Bright top accent rail
  ctx.fillStyle = isHot ? '#FFFFFF' : pal.bankGlow;
  const rA = 0.85;
  quad(
    ctx,
    bx1 + (tx1 - bx1) * rA, by1 + (ty1 - by1) * rA,
    tx1, ty1,
    tx2, ty2,
    bx2 + (tx2 - bx2) * rA, by2 + (ty2 - by2) * rA,
  );
}

function drawApexShortcut(ctx, seg, p1, p2, e1, e2, pal) {
  const isLeft = seg.shortcutSide < 0;
  const w1 = p1.w * 0.42;
  const w2 = p2.w * 0.42;
  const x1In = isLeft ? p1.x - p1.w : p1.x + p1.w;
  const x1Out = isLeft ? x1In - w1 : x1In + w1;
  const x2In = isLeft ? p2.x - p2.w : p2.x + p2.w;
  const x2Out = isLeft ? x2In - w2 : x2In + w2;
  const y1 = isLeft ? e1.leftY : e1.rightY;
  const y2 = isLeft ? e2.leftY : e2.rightY;

  // Warm dirt/terracotta inner apex shortcut strip
  ctx.fillStyle = seg.index % 2 === 0 ? pal.shortcut : '#B86920';
  quad(ctx, x1In, y1, x1Out, y1, x2Out, y2, x2In, y2);

  // High-contrast apex speed chevrons along shortcut strip
  if (seg.index % 3 === 0) {
    ctx.fillStyle = '#FFE66D';
    const mx1 = (x1In + x1Out) * 0.5;
    const mx2 = (x2In + x2Out) * 0.5;
    const cw1 = w1 * 0.28;
    const cw2 = w2 * 0.28;
    quad(ctx, mx1 - cw1, y1, mx1 + cw1, y1, mx2 + cw2, y2, mx2 - cw2, y2);
  }
}

export function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}
