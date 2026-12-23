// Offscreen cached sunlit-enamel diorama renderer: paper tone, infield contour,
// drop shadow, road ribbon, surface texture, kerbs, brake chevrons & boards,
// corner name plates, staggered grid boxes, checkered gantry, and diorama props.

import { CANVAS_H, CANVAS_W, FONT_DISPLAY, KERB_WIDTH, PALETTE, TRACK_HALF_WIDTH, TRACK_WIDTH } from '../config.js';
import { SURFACES } from '../data/surfaces.js';
import { sampleAtS } from './spline.js';

export function renderStaticTrackCanvas(track) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  drawStaticTrack(canvas.getContext('2d'), track);
  return canvas;
}

export function drawStaticTrack(ctx, track) {
  const { circuit, spline, geometry, zones, deco } = track;
  const surface = SURFACES[circuit.surface];
  const pal = circuit.palette;

  // Backdrop & subtle architectural riso grid
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  ctx.strokeStyle = 'rgba(30,36,43,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, CANVAS_W - 28, CANVAS_H - 28);
  ctx.fillStyle = pal.stone;
  ctx.globalAlpha = 0.13;
  for (let i = 0; i < 14; i++) ctx.fillRect(i * 96, 0, 2, CANVAS_H);
  ctx.globalAlpha = 0.08;
  for (let j = 0; j < 11; j++) ctx.fillRect(0, j * 80, CANVAS_W, 2);
  ctx.restore();

  // Infield contour & diorama scenery props
  ctx.save();
  traceSplinePath(ctx, spline.samples);
  ctx.fillStyle = pal.infield;
  ctx.fill();
  ctx.restore();
  drawDecoProps(ctx, deco, circuit);

  // Raised diorama drop shadow + cream enamel lip + verge
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.save();
  ctx.translate(6, 11);
  traceSplinePath(ctx, spline.samples);
  ctx.lineWidth = TRACK_WIDTH + KERB_WIDTH * 2 + 8;
  ctx.strokeStyle = 'rgba(30,36,43,0.22)';
  ctx.stroke();
  ctx.restore();

  traceSplinePath(ctx, spline.samples);
  ctx.lineWidth = TRACK_WIDTH + KERB_WIDTH * 2 + 4;
  ctx.strokeStyle = PALETTE.cream;
  ctx.stroke();
  ctx.lineWidth = TRACK_WIDTH + KERB_WIDTH * 2 - 1;
  ctx.strokeStyle = surface.vergeColor;
  ctx.stroke();
  ctx.restore();

  drawKerbs(ctx, spline, geometry, surface);

  // Main road ribbon & surface texture
  ctx.save();
  ctx.lineJoin = 'round';
  traceSplinePath(ctx, spline.samples);
  ctx.lineWidth = TRACK_WIDTH + 3;
  ctx.strokeStyle = surface.roadEdge;
  ctx.stroke();
  ctx.lineWidth = TRACK_WIDTH - 2;
  ctx.strokeStyle = surface.roadColor;
  ctx.stroke();
  ctx.strokeStyle = surface.centerDash;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 16]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = surface.roadGrain;
  ctx.lineWidth = surface.id === 'cobble' ? 3 : 2;
  const step = surface.id === 'cobble' ? 3 : 5;
  const r = TRACK_HALF_WIDTH - 6;
  for (let i = 0; i < spline.sampleCount; i += step) {
    const p = spline.samples[i];
    ctx.beginPath();
    ctx.moveTo(p.x - p.nx * r, p.y - p.ny * r);
    ctx.lineTo(p.x + p.nx * r, p.y + p.ny * r);
    ctx.stroke();
  }
  ctx.restore();

  drawBrakeZonesAndBoards(ctx, spline, zones);
  drawStartGridAndGantry(ctx, geometry);
}

function traceSplinePath(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

function drawKerbs(ctx, spline, geometry, surface) {
  const innerR = TRACK_HALF_WIDTH - 1;
  const outerR = TRACK_HALF_WIDTH + KERB_WIDTH;
  for (const strip of geometry.kerbStrips) {
    const idxList = strip.indices;
    for (let k = 0; k < idxList.length - 1; k++) {
      const a = spline.samples[idxList[k]];
      const b = spline.samples[idxList[k + 1]];
      ctx.fillStyle = Math.floor(k / 2) % 2 === 0 ? surface.kerbA : surface.kerbB;
      for (const side of [strip.side, -strip.side]) {
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * side * innerR, a.y + a.ny * side * innerR);
        ctx.lineTo(a.x + a.nx * side * outerR, a.y + a.ny * side * outerR);
        ctx.lineTo(b.x + b.nx * side * outerR, b.y + b.ny * side * outerR);
        ctx.lineTo(b.x + b.nx * side * innerR, b.y + b.ny * side * innerR);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawBrakeZonesAndBoards(ctx, spline, zones) {
  for (const z of zones) {
    // Painted road chevrons & entry threshold line
    for (let c = 0; c < 3; c++) {
      const p = sampleAtS(spline, z.brakeStartS + z.brakeLen * (0.18 + c * 0.27));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.heading);
      ctx.strokeStyle = c === 2 ? PALETTE.vermilion : PALETTE.gold;
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -18);
      ctx.lineTo(7, 0);
      ctx.lineTo(-7, 18);
      ctx.stroke();
      ctx.restore();
    }
    const sp = sampleAtS(spline, z.brakeStartS);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.heading);
    ctx.fillStyle = 'rgba(255,253,247,0.86)';
    ctx.fillRect(-2, -TRACK_HALF_WIDTH + 3, 4, TRACK_WIDTH - 6);
    ctx.restore();

    // Roadside enamel chevron brake board
    ctx.save();
    ctx.translate(z.boardX, z.boardY);
    ctx.rotate(z.boardPose.heading);
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(-10, -5, 26, 18);
    ctx.fillStyle = PALETTE.cream;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.fillRect(-13, -9, 26, 18);
    ctx.strokeRect(-13, -9, 26, 18);
    ctx.fillStyle = PALETTE.vermilion;
    for (let s = -9; s <= 5; s += 7) {
      ctx.beginPath();
      ctx.moveTo(s, -7); ctx.lineTo(s + 4, 0); ctx.lineTo(s, 7);
      ctx.lineTo(s + 3, 7); ctx.lineTo(s + 7, 0); ctx.lineTo(s + 3, -7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartGridAndGantry(ctx, geometry) {
  const { gantry, gridSlots } = geometry;
  for (const slot of gridSlots) {
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate(slot.heading);
    ctx.fillStyle = 'rgba(250,246,236,0.20)';
    ctx.fillRect(-20, -13, 42, 26);
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(15, -13.5); ctx.lineTo(22, -13.5); ctx.lineTo(22, 13.5); ctx.lineTo(15, 13.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(250,246,236,0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-20, -13, 42, 26);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(gantry.x, gantry.y);
  ctx.rotate(gantry.heading);
  const cellH = TRACK_WIDTH / 10;
  for (let c = 0; c < 2; c++) {
    for (let r = 0; r < 10; r++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? PALETTE.ink : PALETTE.cream;
      ctx.fillRect(-7 + c * 7, -TRACK_HALF_WIDTH + r * cellH, 7, cellH + 0.5);
    }
  }
  const span = gantry.halfWidth;
  ctx.fillStyle = 'rgba(30,36,43,0.26)';
  ctx.fillRect(0, -span + 5, 12, span * 2);
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.vermilion;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-9, side * span - 8, 18, 16);
    ctx.strokeRect(-9, side * span - 8, 18, 16);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-6, -span, 12, span * 2);
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.strokeRect(-6, -span, 12, span * 2);
  ctx.fillStyle = PALETTE.cream;
  for (let y = -span + 4; y < span - 8; y += 10) {
    ctx.fillRect(-4, y, 4, 5);
    ctx.fillRect(0, y + 5, 4, 5);
  }
  ctx.restore();
}

export function drawCornerLabels(ctx, zones) {
  ctx.save();
  ctx.font = `700 10.5px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const z of zones) {
    const label = z.name.toUpperCase();
    const tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(250,246,236,0.92)';
    ctx.strokeStyle = 'rgba(30,36,43,0.36)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, z.labelX - tw * 0.5, z.labelY - 8.5, tw, 17, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.slate;
    ctx.fillText(label, z.labelX, z.labelY + 0.5);
  }
  ctx.restore();
}

function drawDecoProps(ctx, deco, circuit) {
  const pal = circuit.palette;
  for (const d of deco) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle || 0);
    if (d.kind === 'pond' || d.kind === 'mesa') {
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath(); ctx.ellipse(4, 5, d.radius, d.radius * d.aspect, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.kind === 'pond' ? pal.water : pal.accentA;
      ctx.strokeStyle = d.kind === 'pond' ? PALETTE.cream : PALETTE.ink;
      ctx.lineWidth = d.kind === 'pond' ? 3 : 2;
      ctx.beginPath(); ctx.ellipse(0, 0, d.radius, d.radius * d.aspect, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = d.kind === 'pond' ? 'rgba(255,253,247,0.22)' : pal.stone;
      ctx.beginPath(); ctx.ellipse(-3, -3, d.radius * 0.58, d.radius * d.aspect * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'building') {
      ctx.fillStyle = PALETTE.shadow;
      ctx.fillRect(-d.w * 0.5 + 4, -d.h * 0.5 + 6, d.w, d.h);
      ctx.fillStyle = PALETTE.cream;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      ctx.strokeRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      ctx.fillStyle = d.roof;
      ctx.fillRect(-d.w * 0.5 + 2, -d.h * 0.5 + 2, d.w - 4, d.h - 4);
      ctx.strokeStyle = PALETTE.cream;
      ctx.beginPath(); ctx.moveTo(-d.w * 0.42, 0); ctx.lineTo(d.w * 0.42, 0); ctx.stroke();
    } else if (d.kind === 'tree') {
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath(); ctx.arc(3, 5, d.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.shade > 0.45 ? pal.accentA : PALETTE.forestLight;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, d.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,253,247,0.24)';
      ctx.beginPath(); ctx.arc(-d.radius * 0.28, -d.radius * 0.28, d.radius * 0.36, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath(); ctx.arc(3, 4, d.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.stone;
      ctx.strokeStyle = PALETTE.slate;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let v = 0; v < 6; v++) {
        const a = (v / 6) * Math.PI * 2;
        const rr = d.radius * (v % 2 === 0 ? 1 : 0.82);
        if (v === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
