// Compact bottom-left corner minimap (the ONLY top-down element: outline + 8 colored kart dots).

import { CANVAS_H, PALETTE, SEGMENT_LEN } from '../config.js';
import { roundBox } from '../render/kartSprite.js';

export function drawMinimap(ctx, state) {
  const { track, karts } = state;
  const pts = track.minimap;
  if (!pts || pts.length < 4) return;

  const boxW = 128;
  const boxH = 108;
  const bx = 20;
  const by = CANVAS_H - boxH - 20;
  const cx = bx + boxW * 0.5;
  const cy = by + boxH * 0.5;
  const scale = 84;

  ctx.save();
  ctx.fillStyle = 'rgba(16, 24, 40, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2;
  roundBox(ctx, bx, by, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  // Circuit outline
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const px = cx + pts[i].x * scale;
    const py = cy + pts[i].y * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Start line tick
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(cx + pts[0].x * scale, cy + pts[0].y * scale, 4, 0, Math.PI * 2);
  ctx.fill();

  // 8 colored kart dots (player rendered last and slightly larger)
  const ordered = [...karts].sort((a, b) => (a.isPlayer ? 1 : b.isPlayer ? -1 : 0));
  for (const k of ordered) {
    const segIdx = Math.floor(((k.z % track.trackLength) + track.trackLength) % track.trackLength / SEGMENT_LEN) % pts.length;
    const pt = pts[segIdx];
    const kx = cx + pt.x * scale;
    const ky = cy + pt.y * scale;
    ctx.fillStyle = k.spec.body;
    ctx.strokeStyle = k.isPlayer ? '#FFD43B' : '#FFFFFF';
    ctx.lineWidth = k.isPlayer ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.arc(kx, ky, k.isPlayer ? 5.2 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
