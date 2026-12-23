// Dynamic world FX renderer: glowing hexagonal exit item crates, tiered bolts & homing trails,
// tar slicks, expanding pulse shock rings, magnet beams, drift sparks, forge bursts, and confetti.

import { FONT_DISPLAY, PALETTE } from '../config.js';

export function drawWorldFxUnderKarts(ctx, state) {
  drawTarSlicks(ctx, state.hazards.tars);
  drawExitCrates(ctx, state.crates, state.elapsed);
  drawPulseRings(ctx, state.hazards.pulses);
}

export function drawWorldFxOverKarts(ctx, state) {
  drawMagnetBeams(ctx, state.hazards.beams);
  drawBolts(ctx, state.hazards.bolts);
  drawParticlesAndRings(ctx, state.fx);
  drawConfetti(ctx, state.fx.confetti);
}

function drawExitCrates(ctx, crates, elapsed) {
  ctx.save();
  for (const c of crates) {
    if (!c.active) {
      // Subtle respawn ghost ring on corner exit
      ctx.strokeStyle = 'rgba(250, 246, 236, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      drawHexPath(ctx, c.baseX, c.baseY, 11);
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }

    const pulse = 1 + Math.sin(c.pulsePhase + elapsed * 2) * 0.08;
    const r = 14 * pulse;

    // Warm sunlit halo behind crate so exit crates jump out at thumbnail size
    ctx.fillStyle = 'rgba(242, 193, 78, 0.34)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, r + 7, 0, Math.PI * 2);
    ctx.fill();

    // Drop shadow
    ctx.fillStyle = PALETTE.shadowDeep;
    drawHexPath(ctx, c.x + 2.5, c.y + 4, r);
    ctx.fill();

    // Enamel gold hexagonal crate
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    drawHexPath(ctx, c.x, c.y, r);
    ctx.fill();
    ctx.stroke();

    // Inner cream hex bevel
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 1.6;
    drawHexPath(ctx, c.x, c.y, r - 3.5);
    ctx.stroke();

    // Center forge-star / anvil emblem
    ctx.fillStyle = PALETTE.vermilion;
    ctx.font = `900 13px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', c.x, c.y + 0.8);
  }
  ctx.restore();
}

function drawTarSlicks(ctx, tars) {
  ctx.save();
  for (const t of tars) {
    ctx.fillStyle = '#232A32';
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, t.radius, t.radius * 0.82, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tier indicator enamel rings inside tar slick
    for (let r = 1; r <= t.rings; r++) {
      ctx.strokeStyle = r === 3 ? PALETTE.vermilion : r === 2 ? PALETTE.ochre : 'rgba(250,246,236,0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, t.radius * (0.28 * r), t.radius * 0.82 * (0.28 * r), 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBolts(ctx, bolts) {
  ctx.save();
  for (const b of bolts) {
    // Narrow, tapered, segmented trail (never smears horizontally across karts)
    const n = b.trail.length;
    if (n >= 2) {
      const baseColor = b.tier === 3 ? PALETTE.vermilion : b.tier === 2 ? PALETTE.cobalt : PALETTE.slate;
      ctx.lineCap = 'round';
      for (let i = 1; i < n; i++) {
        if (n > 4 && i % 2 === 1 && i < n - 1) continue; // crisp segmented gaps
        const t = i / (n - 1);
        const a = b.trail[i - 1];
        const c = b.trail[i];
        ctx.globalAlpha = 0.25 + 0.72 * t;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 1.2 + t * (2.2 + b.tier * 0.7);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 0.7 + t * 1.1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Bolt head + tier rings
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.heading);

    // Outer tier glow rings for Tier II / III
    for (let r = 1; r < b.rings; r++) {
      ctx.strokeStyle = r === 2 ? PALETTE.gold : PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + r * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = b.tier === 3 ? PALETTE.vermilion : b.tier === 2 ? PALETTE.cobalt : PALETTE.ink;
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(b.radius + 5, 0);
    ctx.lineTo(-b.radius + 1, -b.radius * 0.72);
    ctx.lineTo(-b.radius * 0.45, 0);
    ctx.lineTo(-b.radius + 1, b.radius * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawPulseRings(ctx, pulses) {
  ctx.save();
  for (const p of pulses) {
    const drawR = Math.min(p.r, 112); // Clamp diameter <= 224px (<= 18% of 1280px screen width)
    const alpha = Math.max(0.18, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    // Low-alpha interior disk so karts & track remain crisp inside ring
    ctx.fillStyle = p.color === '#D94326' ? 'rgba(217, 67, 38, 0.06)' : 'rgba(30, 90, 168, 0.06)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, drawR, 0, Math.PI * 2);
    ctx.fill();

    // Thin concentric enamel shockwave rings (1/2/3 by tier)
    for (let i = 0; i < p.rings; i++) {
      const rr = Math.max(4, drawR - i * 11);
      ctx.strokeStyle = i === 0 ? p.color : i === 1 ? p.accent : PALETTE.cream;
      ctx.lineWidth = i === 0 ? 2.8 : 1.7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMagnetBeams(ctx, beams) {
  ctx.save();
  for (const m of beams) {
    const alpha = Math.max(0.25, m.life / m.maxLife);
    ctx.globalAlpha = alpha;
    const dx = m.toX - m.fromX;
    const dy = m.toY - m.fromY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = 7;

    ctx.beginPath();
    ctx.moveTo(m.fromX, m.fromY);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const zig = (i % 2 === 0 ? 1 : -1) * (8 + m.tier * 3);
      ctx.lineTo(m.fromX + dx * t + nx * zig, m.fromY + dy * t + ny * zig);
    }
    ctx.lineTo(m.toX, m.toY);

    ctx.strokeStyle = m.color;
    ctx.lineWidth = 4 + m.tier * 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticlesAndRings(ctx, fx) {
  ctx.save();
  for (const r of fx.rings) {
    const alpha = Math.max(0.15, r.life / r.maxLife);
    ctx.globalAlpha = alpha;
    for (let k = 0; k < (r.rings || 1); k++) {
      const rr = Math.max(3, r.r - k * 8);
      ctx.strokeStyle = k === 0 ? r.color : r.accent || PALETTE.gold;
      ctx.lineWidth = k === 0 ? 4.2 : 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  for (const p of fx.particles) {
    const alpha = Math.max(0.2, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.1;
    if (p.kind === 'spark') {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.size);
      ctx.lineTo(p.x + p.size, p.y);
      ctx.lineTo(p.x, p.y + p.size);
      ctx.lineTo(p.x - p.size, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawConfetti(ctx, confetti) {
  if (!confetti.length) return;
  ctx.save();
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
    ctx.strokeRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
    ctx.restore();
  }
  ctx.restore();
}

function drawHexPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
