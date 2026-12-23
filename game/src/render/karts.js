// Chunky sunlit-enamel kart renderer (36x22px): drop shadow, bold white outline,
// livery + racing stripe, steering front tires, directional nose, helmet dot,
// visible Temper tier pips above every kart, shield/orbital/jet overlays, and spin stars.

import { FONT_DISPLAY, KART_LENGTH, KART_WIDTH, PALETTE, TIER_STYLE } from '../config.js';
import { roundRect } from '../track/renderer.js';

export function drawKarts(ctx, state) {
  // Draw AI karts first, player kart last so the player is always crisp on top
  const ordered = [...state.karts].sort((a, b) => (a.isPlayer ? 1 : b.isPlayer ? -1 : a.y - b.y));
  for (const kart of ordered) {
    drawSingleKart(ctx, kart, state.elapsed);
  }
}

function drawSingleKart(ctx, kart, elapsed) {
  const rumble = kart.onKerb && Math.abs(kart.speed) > 70 ? Math.sin(kart.rumblePhase) * 1.6 : 0;
  const kx = kart.x + rumble;
  const ky = kart.y - rumble * 0.5;
  const visualAngle = kart.heading + kart.slipAngle * 0.75 + kart.spinAngle;

  ctx.save();
  ctx.translate(kx, ky);

  // Player-only hero marker: crisp white/gold under-kart ring (visible in all shots)
  if (kart.isPlayer) {
    const pulse = 1 + Math.sin(elapsed * 6) * 0.04;
    ctx.save();
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 24.5 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 21.8 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Invincible Tier III Jet golden corona
  if (kart.invincibleTimer > 0) {
    ctx.save();
    ctx.strokeStyle = PALETTE.gold;
    ctx.fillStyle = 'rgba(242, 193, 78, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Active Shield rings + Tier III Orbital Knockers
  if (kart.shieldTimer > 0 && kart.shieldHits > 0) {
    drawShieldOverlay(ctx, kart);
  }

  // Rotate into kart body frame
  ctx.save();
  ctx.rotate(visualAngle);

  const halfL = KART_LENGTH * 0.5;
  const halfW = KART_WIDTH * 0.5;

  // 1. Grounded enamel drop shadow
  ctx.save();
  ctx.translate(2.5, 4.5);
  ctx.fillStyle = 'rgba(22, 27, 34, 0.38)';
  traceKartHull(ctx, halfL + 2.5, halfW + 2.5);
  ctx.fill();
  ctx.restore();

  // 2. Jet exhaust flames (behind rear bumper)
  if (kart.jetTimer > 0) {
    drawJetFlames(ctx, kart, halfL, elapsed);
  }

  // 3. Four chunky tires (front tires steer visibly)
  drawWheel(ctx, -halfL + 6, -halfW - 2.5, 9, 5, 0);
  drawWheel(ctx, -halfL + 6, halfW - 2.5, 9, 5, 0);
  drawWheel(ctx, halfL - 11, -halfW - 2, 8.5, 4.6, kart.steerVisual * 0.38);
  drawWheel(ctx, halfL - 11, halfW - 2.6, 8.5, 4.6, kart.steerVisual * 0.38);

  // 4. White enamel rim + 2px dark enamel outer stroke (crisp separation at 320px thumbnail)
  ctx.fillStyle = PALETTE.cream;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  traceKartHull(ctx, halfL + 2.4, halfW + 2.2);
  ctx.fill();
  ctx.stroke();

  // 5. Colored livery chassis
  ctx.fillStyle = kart.spec.body;
  traceKartHull(ctx, halfL - 0.5, halfW - 0.8);
  ctx.fill();

  // 6. Contrasting center racing stripe
  ctx.fillStyle = kart.spec.stripe;
  ctx.fillRect(-halfL + 4, -3.4, KART_LENGTH - 12, 6.8);

  // 7. Crisp directional nose cone (clear forward reading)
  ctx.fillStyle = kart.spec.nose;
  ctx.beginPath();
  ctx.moveTo(halfL - 6, -halfW * 0.55);
  ctx.lineTo(halfL + 1, 0);
  ctx.lineTo(halfL - 6, halfW * 0.55);
  ctx.closePath();
  ctx.fill();

  // 8. Rear spoiler bar
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-halfL + 1, -halfW + 1, 4.5, KART_WIDTH - 2);

  // 9. Driver helmet dot with white rim + visor bar
  ctx.fillStyle = kart.spec.helmet;
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-2, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor slit facing forward
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0.5, -3.2, 3.2, 6.4);

  // Forge flash highlight on chassis
  if (kart.forgeFlash > 0) {
    ctx.fillStyle = `rgba(255, 245, 214, ${Math.min(0.65, kart.forgeFlash)})`;
    traceKartHull(ctx, halfL, halfW);
    ctx.fill();
  }

  ctx.restore(); // end rotated body

  // 10. Overhead Temper tier pips (visible on both player and AI karts)
  drawTemperPips(ctx, kart);

  // 11. Spin-out stars
  if (kart.spinTimer > 0) {
    drawSpinStars(ctx, elapsed);
  }

  ctx.restore();
}

function traceKartHull(ctx, halfL, halfW) {
  ctx.beginPath();
  ctx.moveTo(-halfL + 4, -halfW);
  ctx.lineTo(halfL - 9, -halfW);
  ctx.lineTo(halfL, -halfW * 0.45);
  ctx.lineTo(halfL + 2, 0);
  ctx.lineTo(halfL, halfW * 0.45);
  ctx.lineTo(halfL - 9, halfW);
  ctx.lineTo(-halfL + 4, halfW);
  ctx.quadraticCurveTo(-halfL, halfW, -halfL, halfW - 4);
  ctx.lineTo(-halfL, -halfW + 4);
  ctx.quadraticCurveTo(-halfL, -halfW, -halfL + 4, -halfW);
  ctx.closePath();
}

function drawWheel(ctx, x, y, w, h, angle) {
  ctx.save();
  ctx.translate(x + w * 0.5, y + h * 0.5);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 1;
  roundRect(ctx, -w * 0.5, -h * 0.5, w, h, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawJetFlames(ctx, kart, halfL, elapsed) {
  const flames = kart.jetTier || 1;
  const flicker = 0.85 + Math.sin(elapsed * 45) * 0.2;
  for (let i = 0; i < flames; i++) {
    const oy = flames === 1 ? 0 : (i - (flames - 1) * 0.5) * 7;
    const len = (14 + flames * 7) * flicker;
    ctx.fillStyle = PALETTE.vermilion;
    ctx.beginPath();
    ctx.moveTo(-halfL, oy - 4.5);
    ctx.lineTo(-halfL - len, oy);
    ctx.lineTo(-halfL, oy + 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(-halfL, oy - 2.3);
    ctx.lineTo(-halfL - len * 0.62, oy);
    ctx.lineTo(-halfL, oy + 2.3);
    ctx.closePath();
    ctx.fill();
  }
}

function drawShieldOverlay(ctx, kart) {
  const tier = kart.shieldTier || 1;
  ctx.save();
  for (let r = 0; r < tier; r++) {
    ctx.strokeStyle = r === 0 ? '#236B4E' : r === 1 ? '#F2C14E' : '#FAF6EC';
    ctx.lineWidth = r === 0 ? 3.2 : 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 23 + r * 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(35, 107, 78, 0.14)';
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.fill();

  // Tier III Orbital Forge Knockers
  if (tier === 3) {
    const base = kart.orbitalAngle || 0;
    for (let i = 0; i < 3; i++) {
      const a = base + (i * Math.PI * 2) / 3;
      const ox = Math.cos(a) * 33;
      const oy = Math.sin(a) * 33;
      ctx.fillStyle = PALETTE.vermilion;
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTemperPips(ctx, kart) {
  const y = -23;
  const gap = 8;
  const startX = -gap;
  ctx.save();
  for (let i = 1; i <= 3; i++) {
    const px = startX + (i - 1) * gap;
    const lit = i <= kart.temper;
    const style = TIER_STYLE[kart.temper];
    ctx.fillStyle = lit ? (i === 3 ? PALETTE.vermilion : i === 2 ? PALETTE.cobalt : PALETTE.gold) : 'rgba(250, 246, 236, 0.72)';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, y, lit ? 3.6 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (lit && i === 3 && kart.temper === 3) {
      ctx.strokeStyle = style.text;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, y, 5.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (kart.isPlayer) {
    // Compact overhead gold/white hero chevron above Temper pips
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7.5, -39);
    ctx.lineTo(7.5, -39);
    ctx.lineTo(0, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpinStars(ctx, elapsed) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const a = elapsed * 8 + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * 16;
    const sy = -18 + Math.sin(a) * 7;
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
