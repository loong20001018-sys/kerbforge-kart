// Kart-to-kart elastic bumps, shield bump-boost & Tier III orbital knockers,
// and soft arena containment within the 1280x800 diorama.

import { CANVAS_H, CANVAS_W, KART_RADIUS } from '../config.js';
import { triggerSpinOut } from './physics.js';

export function stepCollisions(state, dt) {
  const karts = state.karts;
  const minDist = KART_RADIUS * 2;
  const minDist2 = minDist * minDist;

  // Pairwise kart separation & bump resolution
  for (let i = 0; i < karts.length; i++) {
    const a = karts[i];
    for (let j = i + 1; j < karts.length; j++) {
      const b = karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;

      if (d2 < minDist2 && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (minDist - d) * 0.52;

        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const impulse = 58;
        a.knockVx -= nx * impulse;
        a.knockVy -= ny * impulse;
        b.knockVx += nx * impulse;
        b.knockVy += ny * impulse;

        // Tier II / III Shield bump-boost and invincible Jet knockback
        applyContactEffect(a, b, nx, ny, state);
        applyContactEffect(b, a, -nx, -ny, state);
      }

      // Tier III Shield orbital knocker aura (radius 38px)
      checkOrbitalKnocker(a, b, d2, state);
      checkOrbitalKnocker(b, a, d2, state);
    }
  }

  // Keep all karts comfortably inside the sculpted diorama margins
  const marginX = 36;
  const marginTop = 86;
  const marginBottom = 42;
  for (const k of karts) {
    if (k.x < marginX) {
      k.x = marginX;
      k.vx = Math.abs(k.vx) * 0.4;
    } else if (k.x > CANVAS_W - marginX) {
      k.x = CANVAS_W - marginX;
      k.vx = -Math.abs(k.vx) * 0.4;
    }
    if (k.y < marginTop) {
      k.y = marginTop;
      k.vy = Math.abs(k.vy) * 0.4;
    } else if (k.y > CANVAS_H - marginBottom) {
      k.y = CANVAS_H - marginBottom;
      k.vy = -Math.abs(k.vy) * 0.4;
    }
    // Advance orbital angle for rendering
    if (k.shieldTier === 3 && k.shieldTimer > 0) {
      k.orbitalAngle = (k.orbitalAngle || 0) + 5.6 * dt;
    }
  }
}

function applyContactEffect(attacker, victim, nx, ny, state) {
  if (attacker.invincibleTimer > 0 && victim.invincibleTimer <= 0) {
    victim.knockVx += nx * 165;
    victim.knockVy += ny * 165;
    triggerSpinOut(victim, state, 1.0);
  } else if (attacker.shieldTimer > 0 && attacker.shieldTier >= 2) {
    attacker.boostTimer = Math.max(attacker.boostTimer, 0.75);
    attacker.boostAmount = Math.max(attacker.boostAmount, 115);
    victim.knockVx += nx * 125;
    victim.knockVy += ny * 125;
  }
}

function checkOrbitalKnocker(owner, rival, d2, state) {
  if (owner.shieldTimer > 0 && owner.shieldTier === 3 && d2 < 38 * 38 && rival.hitCooldown <= 0) {
    const dx = rival.x - owner.x;
    const dy = rival.y - owner.y;
    const d = Math.hypot(dx, dy) || 1;
    rival.knockVx += (dx / d) * 190;
    rival.knockVy += (dy / d) * 190;
    triggerSpinOut(rival, state, 1.15);
  }
}
