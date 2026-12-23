// Procedural rear-3/4 kart sprite renderer:
// - HUGE player kart bottom-center (~220px wide, >17% frame width) with wheels, sculpted hull,
//   spoiler, twin chrome exhausts + boost flames, leaning driver helmet+shoulders, drift yaw,
//   bank tilt, white outer outline, grounded shadow, shield dome/orbitals, and exact 360° hit spin.
// - Depth-scaled rival karts with saturated liveries, overhead position pips, and hit impact ring + stars.

import { CANVAS_H, CANVAS_W, FONT_DISPLAY, PALETTE } from '../config.js';
import { lateralScreenPos } from '../road/projector.js';

export function drawPlayerKart(ctx, state, cam) {
  const player = state.karts.find((k) => k.isPlayer);
  if (!player) return;

  const baseScale = 1.0 + (player.boostTimer > 0 || player.jetTimer > 0 ? 0.045 : 0);
  const w = 224 * baseScale; // >= 200px wide (>17% of 1280px) for massive arcade presence
  const h = 132 * baseScale;
  const bounce = player.speed > 500 ? Math.sin(state.elapsed * 32) * (player.offRoad ? 5.5 : 1.6) : 0;
  const rawOffsetX = (cam.playerScreenOffsetX || 0) + player.driftDir * 12;
  const cx = CANVAS_W * 0.5 + Math.max(-185, Math.min(185, rawOffsetX));
  const cy = CANVAS_H - 134 + bounce;

  // Subtle bank roll tilt (clamped <= 4.3° so player kart stays grounded on asphalt/bank)
  const rawTilt =
    cam.playerSeg.bankSide !== 0 && cam.playerSeg.bankStrength > 0.2
      ? -cam.playerSeg.bankSide * cam.playerSeg.bankStrength * Math.max(0, player.x * cam.playerSeg.bankSide) * 0.08
      : 0;
  const bankTilt = Math.max(-0.075, Math.min(0.075, rawTilt));
  const yaw = player.driftVisual * 0.16 + player.steerVisual * 0.06;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bankTilt);

  // Active boost aura / invincible golden corona
  if (player.invincibleTimer > 0) {
    ctx.fillStyle = 'rgba(255, 212, 59, 0.24)';
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 6, w * 0.66, h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Draw kart body (rotates cleanly through 360° if hit)
  drawRearKartBody(ctx, player.spec, w, h, {
    yaw,
    steer: player.steerVisual + player.driftVisual * 0.6,
    boost: player.boostTimer > 0 || player.jetTimer > 0,
    boostStrength: player.jetTimer > 0 ? 1.35 : 1.0,
    spinProgress: player.spinTimer > 0 ? 1 - player.spinTimer / player.spinDuration : 0,
    elapsed: state.elapsed,
    isHero: true,
    onHighBank: player.bankLine === 'high_bank',
    surgeTier: player.surgeTier,
  });

  // Active Shield dome & Tier III orbital knockers
  if (player.shieldTimer > 0 && player.shieldHits > 0) {
    drawShieldVisual(ctx, w * 0.62, h * 0.56, player.shieldTier, state.elapsed);
  }

  // Spin impact ring & orbiting gold stars when player is hit
  if (player.spinTimer > 0) {
    drawSpinImpactFx(ctx, w * 0.58, state.elapsed);
  }

  ctx.restore();
}

export function drawRivalKart(ctx, seg, kart, cam, elapsed) {
  const p = seg.p1.screen;
  const pos = lateralScreenPos(seg, p.x, p.y, p.w, kart.x);
  const w = p.w * 0.31;
  if (w < 14 || pos.x < -160 || pos.x > CANVAS_W + 160) return;
  const h = w * 0.60;

  ctx.save();
  ctx.translate(pos.x, pos.y - h * 0.36);

  // Subtle tilt if rival rides a banked corner (clamped <= 4.3°)
  if (seg.bankSide !== 0 && seg.bankStrength > 0.25) {
    const tilt = Math.max(-0.075, Math.min(0.075, -seg.bankSide * seg.bankStrength * Math.max(0, kart.x * seg.bankSide) * 0.08));
    ctx.rotate(tilt);
  }

  const spinning = kart.spinTimer > 0;
  drawRearKartBody(ctx, kart.spec, w, h, {
    yaw: kart.steerVisual * 0.14,
    steer: kart.steerVisual,
    boost: kart.boostTimer > 0 || kart.jetTimer > 0,
    boostStrength: 0.9,
    spinProgress: spinning ? 1 - kart.spinTimer / kart.spinDuration : 0,
    elapsed,
    isHero: false,
    onHighBank: kart.bankLine === 'high_bank',
    surgeTier: kart.surgeTier,
  });

  if (kart.shieldTimer > 0 && kart.shieldHits > 0) {
    drawShieldVisual(ctx, w * 0.62, h * 0.58, kart.shieldTier, elapsed);
  }

  if (spinning) {
    drawSpinImpactFx(ctx, w * 0.68, elapsed);
  }

  // Crisp overhead position pip when rival is close enough to read cleanly (>= 14px)
  if (w >= 58) {
    const pillY = -h * 0.88;
    const label = `P${kart.rank}`;
    ctx.fillStyle = PALETTE.ink;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    roundBox(ctx, -20, pillY - 12, 40, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kart.spec.accent || '#FFD43B';
    ctx.font = `900 14px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, pillY - 0.5);
  }

  ctx.restore();
}

function drawRearKartBody(ctx, spec, w, h, opts) {
  const { yaw, steer, boost, boostStrength, spinProgress, elapsed, isHero, onHighBank, surgeTier } = opts;
  const hw = w * 0.5;
  const hh = h * 0.5;

  // Grounded oval shadow beneath kart
  ctx.fillStyle = 'rgba(10, 16, 28, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, hh * 0.82, hw * 1.06, hh * 0.30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Exact single 360° visual spin (cos/sin squash + rotation so the full kart visibly turns around!)
  ctx.save();
  if (spinProgress > 0) {
    const spinAngle = spinProgress * Math.PI * 2;
    ctx.rotate(Math.sin(spinAngle) * 0.28);
    ctx.scale(Math.cos(spinAngle) * 0.85 + Math.sign(Math.cos(spinAngle) || 1) * 0.15, 1);
  } else {
    ctx.transform(1, 0, yaw * 0.45, 1, 0, 0);
  }

  // High-bank charge underglow when carving the glowing wall
  if (onHighBank) {
    ctx.fillStyle = surgeTier >= 3 ? 'rgba(255, 84, 0, 0.34)' : 'rgba(255, 183, 3, 0.30)';
    ctx.beginPath();
    ctx.ellipse(0, hh * 0.72, hw * 0.95, hh * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const outlineW = Math.max(2, w * 0.022);

  // 1. Wide chunky rear rubber tires (left & right)
  const tireW = w * 0.23;
  const tireH = h * 0.48;
  for (const side of [-1, 1]) {
    const tx = side * (hw - tireW * 0.52);
    const ty = hh * 0.18;
    // White outer halo + dark ink rubber
    ctx.fillStyle = '#18202C';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = outlineW;
    roundBox(ctx, tx - tireW * 0.5, ty, tireW, tireH, tireW * 0.22);
    ctx.fill();
    ctx.stroke();

    // Inner tire tread grooves & metallic rim highlight
    ctx.strokeStyle = '#3B485E';
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    for (let g = 1; g <= 3; g++) {
      const gy = ty + tireH * (g * 0.24);
      ctx.beginPath();
      ctx.moveTo(tx - tireW * 0.34, gy);
      ctx.lineTo(tx + tireW * 0.34, gy);
      ctx.stroke();
    }
  }

  // 2. Main sculpted rear chassis & sidepods (bold saturated livery + crisp white outline)
  ctx.fillStyle = spec.body;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = outlineW * 1.1;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.74, hh * 0.58);
  ctx.lineTo(-hw * 0.82, hh * 0.06);
  ctx.lineTo(-hw * 0.52, -hh * 0.32);
  ctx.lineTo(hw * 0.52, -hh * 0.32);
  ctx.lineTo(hw * 0.82, hh * 0.06);
  ctx.lineTo(hw * 0.74, hh * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark enamel inner contour for razor-sharp figure-ground pop
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1.5, outlineW * 0.55);
  ctx.stroke();

  // Contrasting center racing stripe & rear diffuser
  ctx.fillStyle = spec.stripe;
  ctx.fillRect(-hw * 0.16, -hh * 0.30, hw * 0.32, hh * 0.82);

  ctx.fillStyle = '#182438';
  roundBox(ctx, -hw * 0.44, hh * 0.26, hw * 0.88, hh * 0.34, 6);
  ctx.fill();

  // 3. Driver shoulders + racing suit + leaning helmet
  const leanX = steer * hw * 0.18;
  ctx.fillStyle = '#1E2A40';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, outlineW * 0.75);
  ctx.beginPath();
  ctx.ellipse(leanX, -hh * 0.26, hw * 0.34, hh * 0.28, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Driver glossy helmet
  const helmR = w * 0.145;
  const hx = leanX * 1.25;
  const hy = -hh * 0.56;
  ctx.fillStyle = spec.helmet;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.arc(hx, hy, helmR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet racing stripe + bright specular glint
  ctx.fillStyle = spec.accent;
  ctx.fillRect(hx - helmR * 0.18, hy - helmR * 0.92, helmR * 0.36, helmR * 1.15);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(hx - helmR * 0.36, hy - helmR * 0.32, helmR * 0.22, helmR * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // 4. Sculpted rear wing spoiler with wing endplates
  const wingW = hw * 1.26;
  const wingH = hh * 0.24;
  const wingY = -hh * 0.16;
  ctx.fillStyle = '#142038';
  ctx.fillRect(-hw * 0.36, wingY + wingH * 0.6, hw * 0.10, hh * 0.36);
  ctx.fillRect(hw * 0.26, wingY + wingH * 0.6, hw * 0.10, hh * 0.36);

  ctx.fillStyle = spec.body;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, outlineW * 0.85);
  roundBox(ctx, -wingW * 0.5, wingY, wingW, wingH, 5);
  ctx.fill();
  ctx.stroke();

  // Spoiler accent stripe & endplates
  ctx.fillStyle = spec.accent;
  ctx.fillRect(-wingW * 0.44, wingY + wingH * 0.28, wingW * 0.88, wingH * 0.36);
  ctx.fillStyle = '#101828';
  ctx.fillRect(-wingW * 0.54, wingY - wingH * 0.22, wingW * 0.08, wingH * 1.44);
  ctx.fillRect(wingW * 0.46, wingY - wingH * 0.22, wingW * 0.08, wingH * 1.44);

  // 5. Twin chrome exhaust pipes + vibrant multi-layered boost flames!
  for (const side of [-1, 1]) {
    const ex = side * hw * 0.26;
    const ey = hh * 0.40;
    const er = Math.max(4, w * 0.056);
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex, ey, er * 0.58, 0, Math.PI * 2);
    ctx.fill();

    if (boost) {
      const flick = 0.86 + Math.sin(elapsed * 48 + side) * 0.18;
      const flLen = h * 0.52 * boostStrength * flick;
      // Outer orange-red flame cone
      ctx.fillStyle = '#FF4500';
      ctx.beginPath();
      ctx.moveTo(ex - er * 0.9, ey);
      ctx.lineTo(ex + er * 0.9, ey);
      ctx.lineTo(ex + side * er * 0.3, ey + flLen);
      ctx.closePath();
      ctx.fill();
      // Mid gold flame
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.moveTo(ex - er * 0.62, ey);
      ctx.lineTo(ex + er * 0.62, ey);
      ctx.lineTo(ex, ey + flLen * 0.72);
      ctx.closePath();
      ctx.fill();
      // Hot cyan-white core
      ctx.fillStyle = isHero ? '#E0FBFC' : '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(ex - er * 0.32, ey);
      ctx.lineTo(ex + er * 0.32, ey);
      ctx.lineTo(ex, ey + flLen * 0.40);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawShieldVisual(ctx, rx, ry, tier, elapsed) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 184, 102, 0.16)';
  ctx.strokeStyle = tier >= 3 ? '#00E5FF' : '#14B866';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (tier >= 3) {
    for (let i = 0; i < 3; i++) {
      const a = elapsed * 5 + (i * Math.PI * 2) / 3;
      const ox = Math.cos(a) * rx * 1.12;
      const oy = Math.sin(a) * ry * 0.55;
      ctx.fillStyle = '#FFB703';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(5, rx * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpinImpactFx(ctx, radius, elapsed) {
  ctx.save();
  // Thin, non-occluding impact halo around rival so spinning kart body stays 100% clear
  ctx.strokeStyle = 'rgba(255, 212, 59, 0.85)';
  ctx.lineWidth = Math.max(1.8, Math.min(3.2, radius * 0.036));
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.35, radius * 1.05, radius * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4 crisp orbiting stars above helmet
  for (let i = 0; i < 4; i++) {
    const a = elapsed * 10 + (i * Math.PI * 2) / 4;
    const sx = Math.cos(a) * radius * 0.72;
    const sy = -radius * 0.82 + Math.sin(a) * radius * 0.18;
    drawStar(ctx, sx, sy, Math.max(4.5, Math.min(9, radius * 0.14)), '#FFD43B');
  }
  ctx.restore();
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#101828';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function roundBox(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
