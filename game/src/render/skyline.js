// Saturated arcade gradient sky, radiant sun, parallax clouds, and layered mountain/hill skyline.

import { CANVAS_H, CANVAS_W } from '../config.js';

export function drawSkyline(ctx, circuit, skyOffset, horizonY) {
  const pal = circuit.palette;
  const hY = Math.max(210, Math.min(430, Math.round(horizonY)));

  // 1. Vivid arcade sky gradient (deep blue zenith -> crisp sunlit horizon)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, hY + 24);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.58, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_W, hY + 28);

  // Fill below horizon with base grass so hill crests never show sky cracks
  ctx.fillStyle = pal.grassB;
  ctx.fillRect(0, hY, CANVAS_W, CANVAS_H - hY);

  // 2. Radiant sunlit arcade sun disc + soft atmospheric halo
  const sunX = wrapX(940 - skyOffset * 0.14, CANVAS_W + 240) - 120;
  const sunY = Math.max(82, hY - 175);
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 150);
  sunGlow.addColorStop(0, 'rgba(255, 248, 196, 0.92)');
  sunGlow.addColorStop(0.35, 'rgba(255, 232, 130, 0.36)');
  sunGlow.addColorStop(1, 'rgba(255, 232, 130, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  // 3. Crisp layered arcade clouds drifting with curve parallax
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  const cloudSeeds = [
    [130, 96, 1.05], [410, 128, 0.85], [680, 88, 1.15],
    [1040, 136, 0.92], [1340, 104, 1.0],
  ];
  for (const [bx, by, sc] of cloudSeeds) {
    const cx = wrapX(bx - skyOffset * 0.25, CANVAS_W + 320) - 160;
    const cy = Math.min(hY - 70, by);
    drawCloud(ctx, cx, cy, sc);
  }
  ctx.restore();

  // 4. Far mountain peaks parallax silhouette
  drawMountainRange(ctx, pal.mountainFar, skyOffset * 0.42, hY, 118, 220, 0.35, true);

  // 5. Near lush hills / coastal cliffs / stadium ridge parallax
  drawMountainRange(ctx, pal.mountainNear, skyOffset * 0.78, hY + 6, 68, 165, 1.7, false);
}

function drawCloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 56 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 32 * s, y + 4 * s, 32 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 34 * s, y + 5 * s, 36 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountainRange(ctx, color, offset, baseY, amp, span, phase, snowCaps) {
  const shift = ((offset % span) + span) % span;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-span, baseY + 12);
  const steps = Math.ceil((CANVAS_W + span * 2) / 48) + 2;
  const peaks = [];
  for (let i = 0; i <= steps; i++) {
    const wx = i * 48 - shift - span;
    const sample = Math.floor((wx + offset) / 48);
    const h =
      Math.abs(Math.sin(sample * 0.41 + phase)) * amp * 0.65 +
      Math.abs(Math.cos(sample * 0.19 - phase * 1.4)) * amp * 0.42;
    const py = baseY - h;
    ctx.lineTo(wx, py);
    if (snowCaps && h > amp * 0.78) peaks.push({ x: wx, y: py });
  }
  ctx.lineTo(CANVAS_W + span, baseY + 12);
  ctx.closePath();
  ctx.fill();

  // Sunlit ridge highlights on high peaks
  if (snowCaps && peaks.length) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    for (const p of peaks) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 18, p.y + 22);
      ctx.lineTo(p.x + 16, p.y + 18);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function wrapX(v, period) {
  const r = v % period;
  return r < 0 ? r + period : r;
}
