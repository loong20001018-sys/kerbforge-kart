// Screen-space & kart-anchored arcade particles: tire smoke, bank-wall spark showers,
// boost speed lines around viewport borders, magnet beams, and finish confetti.

import { CANVAS_H, CANVAS_W } from '../config.js';

export function emitKartParticles(state, dt) {
  if (!state.enableFx) return;
  const player = state.karts.find((k) => k.isPlayer);
  if (!player) return;

  const offsetX = Math.max(-185, Math.min(185, player.x * 0.45 * 440 + player.driftDir * 12));
  const cx = CANVAS_W * 0.5 + offsetX;
  const cy = CANVAS_H - 96;

  // Drift tire smoke & sparks
  if (player.drifting && player.speed > 4200) {
    player.fxAcc = (player.fxAcc || 0) + dt * 55;
    while (player.fxAcc >= 1) {
      player.fxAcc -= 1;
      for (const side of [-1, 1]) {
        state.fx.particles.push({
          kind: 'smoke',
          x: cx + side * 82 + state.rng.range(-8, 8),
          y: cy + 16 + state.rng.range(-4, 6),
          vx: -player.driftDir * state.rng.range(60, 150) + side * 25,
          vy: state.rng.range(-25, 35),
          size: state.rng.range(10, 18),
          color: '#FFFFFF',
          life: 0.34,
          maxLife: 0.34,
        });
      }
      const sparkColor =
        player.bankLine === 'high_bank'
          ? (player.surgeTier >= 3 ? '#FF5400' : '#FFB703')
          : '#00E5FF';
      state.fx.particles.push({
        kind: 'spark',
        x: cx + (player.driftDir || 1) * 76,
        y: cy + 18,
        vx: -player.driftDir * state.rng.range(130, 290),
        vy: state.rng.range(-120, -20),
        size: state.rng.range(5, 9),
        color: sparkColor,
        life: 0.28,
        maxLife: 0.28,
      });
    }
  }

  // Extra glowing neon-amber bank-wall sparks whenever carving high on the bank
  if (player.bankLine === 'high_bank' && player.speed > 3500) {
    player.bankSparkAcc = (player.bankSparkAcc || 0) + dt * 42;
    while (player.bankSparkAcc >= 1) {
      player.bankSparkAcc -= 1;
      const side = state.track.segments[Math.floor(player.z / 200) % state.track.segmentCount].bankSide || 1;
      state.fx.particles.push({
        kind: 'spark',
        x: cx + side * 96,
        y: cy + state.rng.range(-12, 18),
        vx: -side * state.rng.range(90, 240),
        vy: state.rng.range(-140, -30),
        size: state.rng.range(5, 10),
        color: state.rng.next() > 0.35 ? '#FFB703' : '#00E5FF',
        life: 0.32,
        maxLife: 0.32,
      });
    }
  }
}

export function stepParticles(state, dt) {
  if (!state.enableFx) return;
  const { particles, confetti } = state.fx;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 320 * dt;
    else p.size += 14 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = 0; i < confetti.length; i++) {
    const c = confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
    if (c.y > CANVAS_H + 20) {
      c.y = -18;
      c.x = state.rng.range(60, CANVAS_W - 60);
    }
  }
}

export function drawParticlesAndSpeedLines(ctx, state) {
  const player = state.karts.find((k) => k.isPlayer);

  // Radial arcade speed lines around viewport perimeter during Boost / Jet / Mini-Turbo
  if (player && (player.boostTimer > 0 || player.jetTimer > 0)) {
    drawSpeedLines(ctx, state.elapsed, player.jetTimer > 0 ? 1.0 : 0.7);
  }

  // Particles (tire smoke puffs & glowing sparks)
  ctx.save();
  for (const p of state.fx.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke') {
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.min(1, a * 1.2);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.size);
      ctx.lineTo(p.x + p.size * 0.85, p.y);
      ctx.lineTo(p.x, p.y + p.size);
      ctx.lineTo(p.x - p.size * 0.85, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Confetti ribbons on race finish
  if (state.fx.confetti.length) {
    ctx.save();
    for (const c of state.fx.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawSpeedLines(ctx, elapsed, intensity) {
  ctx.save();
  const cx = CANVAS_W * 0.5;
  const cy = CANVAS_H * 0.44;
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * intensity})`;
  ctx.lineWidth = 2.6;
  const count = 22;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(elapsed * 18 + i) * 0.04;
    const r0 = 430 + ((i * 37) % 90);
    const r1 = 760;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.72);
    ctx.stroke();
  }
  ctx.restore();
}
