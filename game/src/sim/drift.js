// Arcade segmented-road driving physics, centrifugal push, off-road slowdown,
// Shift drift + mini-turbo release boost, and exact single-360° hit spin with clean recovery.

import {
  BASE_ACCEL,
  BASE_BRAKE,
  BASE_MAX_SPEED,
  CENTRIFUGAL_FORCE,
  COAST_DECEL,
  DRIFT_CHARGE_RATE,
  DRIFT_MIN_TURBO,
  HIT_RECOVERY_INVULN,
  HIT_SPIN_DURATION,
  MINI_TURBO_BOOST,
  MINI_TURBO_TIME,
  OFFROAD_DECEL,
  OFFROAD_MAX_RATIO,
  SHORTCUT_SPEED_BONUS,
  STEER_SPEED,
} from '../config.js';
import { classifyBankLine } from '../road/bankedCorners.js';
import { findSegment, wrapZ } from '../road/segments.js';

export function stepKartDriving(kart, ctrl, state, dt) {
  const track = state.track;
  const spec = kart.spec;
  const seg = findSegment(track, kart.z);

  // Decrement active timers
  if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  if (kart.jetTimer > 0) kart.jetTimer = Math.max(0, kart.jetTimer - dt);
  if (kart.slowTimer > 0) kart.slowTimer = Math.max(0, kart.slowTimer - dt);
  if (kart.invincibleTimer > 0) kart.invincibleTimer = Math.max(0, kart.invincibleTimer - dt);
  if (kart.hitCooldown > 0) kart.hitCooldown = Math.max(0, kart.hitCooldown - dt);
  if (kart.surgeFlash > 0) kart.surgeFlash = Math.max(0, kart.surgeFlash - dt);
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    if (kart.shieldTimer === 0) { kart.shieldHits = 0; kart.shieldTier = 0; }
  }

  // Exact single 360° hit spin: advances spinAngle cleanly 0 -> 2π, brief slow, clean recovery
  if (kart.spinTimer > 0) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    const prog = 1 - kart.spinTimer / kart.spinDuration;
    kart.spinAngle = Math.min(Math.PI * 2, prog * Math.PI * 2);
    kart.speed = Math.max(2400, kart.speed - 9500 * dt);
    kart.drifting = false;
    kart.driftCharge = 0;
    kart.driftDir = 0;
    kart.driftVisual *= 0.82;
    advanceAlongRoad(kart, track, dt, 1.0);
    if (kart.spinTimer === 0) {
      kart.spinAngle = Math.PI * 2;
      kart.lastCompletedSpin = Math.PI * 2;
    }
    return;
  }

  const line = classifyBankLine(seg, kart.x);
  kart.bankLine = line;

  const invincible = kart.invincibleTimer > 0;
  // On banked wall or inner apex shortcut strip, kart stays fast (not off-road!)
  const inBankOrShortcut = line === 'high_bank' || line === 'low_apex';
  const offRoad = Math.abs(kart.x) > 1.04 && !inBankOrShortcut && !invincible;
  kart.offRoad = offRoad;

  // Compute effective max speed
  let maxSpeed = BASE_MAX_SPEED * spec.topSpeed;
  if (kart.jetTimer > 0) maxSpeed += kart.jetBoost;
  if (kart.boostTimer > 0) maxSpeed += kart.boostAmount;
  if (kart.slowTimer > 0 && !invincible) maxSpeed *= 0.76;
  if (offRoad) maxSpeed *= OFFROAD_MAX_RATIO;

  // Longitudinal speed control
  if (kart.jetTimer > 0) {
    kart.speed += BASE_ACCEL * 1.9 * dt;
  } else if (ctrl.brake) {
    kart.speed = Math.max(0, kart.speed - BASE_BRAKE * dt);
  } else if (ctrl.throttle) {
    kart.speed += BASE_ACCEL * spec.accel * (offRoad ? 0.65 : 1.0) * dt;
  } else {
    kart.speed = Math.max(0, kart.speed - COAST_DECEL * dt);
  }

  if (offRoad && kart.speed > maxSpeed) {
    kart.speed = Math.max(maxSpeed, kart.speed - OFFROAD_DECEL * dt);
  } else if (kart.speed > maxSpeed) {
    kart.speed += (maxSpeed - kart.speed) * Math.min(1, 3.8 * dt);
  }

  // Drift engagement, charge build, and Mini-Turbo release
  const speedRatio = Math.min(1.2, kart.speed / BASE_MAX_SPEED);
  const wantsDrift = Boolean(ctrl.drift) && kart.speed > 4200;

  if (wantsDrift) {
    if (!kart.drifting) {
      kart.drifting = true;
      kart.driftDir = ctrl.steer !== 0 ? Math.sign(ctrl.steer) : (seg.curve !== 0 ? Math.sign(seg.curve) : 1);
    }
    const chargeBoost = line === 'high_bank' ? 1.35 : 1.0;
    kart.driftCharge = Math.min(1.0, kart.driftCharge + DRIFT_CHARGE_RATE * chargeBoost * dt);
    kart.driftVisual += (kart.driftDir - kart.driftVisual) * Math.min(1, 10 * dt);
  } else {
    if (kart.drifting) {
      // Drift released -> grant Mini-Turbo if charged!
      if (kart.driftCharge >= DRIFT_MIN_TURBO) {
        kart.boostTimer = Math.max(kart.boostTimer, MINI_TURBO_TIME * (0.75 + 0.5 * kart.driftCharge));
        kart.boostAmount = Math.max(kart.boostAmount, MINI_TURBO_BOOST);
        kart.speed = Math.min(BASE_MAX_SPEED * 1.35, kart.speed + 1400);
        kart.stats.miniTurbos += 1;
        if (kart.isPlayer && state.audio) state.audio.playBoost();
      }
      kart.drifting = false;
      kart.driftCharge = 0;
      kart.driftDir = 0;
    }
    kart.driftVisual += (0 - kart.driftVisual) * Math.min(1, 10 * dt);
  }

  // Lateral steering + centrifugal curve push
  const steerInput = ctrl.steer || 0;
  kart.steerVisual += (steerInput - kart.steerVisual) * Math.min(1, 12 * dt);
  const driftSteerBonus = kart.drifting ? 1.24 : 1.0;
  const dx = steerInput * STEER_SPEED * spec.grip * driftSteerBonus * Math.min(1, speedRatio + 0.15) * dt;

  // Centrifugal force pushes toward the outer bank wall on curves (reduced slightly while drifting)
  const cfMult = kart.drifting ? 0.72 : 1.0;
  const centrifugal = seg.curve * speedRatio * speedRatio * CENTRIFUGAL_FORCE * cfMult * dt;
  kart.x += dx - centrifugal + kart.bumpVx * dt;
  kart.bumpVx *= Math.pow(0.04, dt);

  // Clamp lateral bounds: banked outer wall catches the kart cleanly like a raised rail!
  const leftLimit = seg.bankSide < 0 && seg.bankStrength > 0.2 ? -0.96 : (seg.shortcutSide < 0 ? -1.16 : -1.55);
  const rightLimit = seg.bankSide > 0 && seg.bankStrength > 0.2 ? 0.96 : (seg.shortcutSide > 0 ? 1.16 : 1.55);
  kart.x = Math.max(leftLimit, Math.min(rightLimit, kart.x));

  // Inner apex shortcut grants a shorter-arc forward progress bonus (zero Surge charge)
  const arcBonus = line === 'low_apex' ? SHORTCUT_SPEED_BONUS : 1.0;
  advanceAlongRoad(kart, track, dt, arcBonus);
}

function advanceAlongRoad(kart, track, dt, arcBonus) {
  const dz = kart.speed * dt * arcBonus;
  kart.z = wrapZ(kart.z + dz, track.trackLength);
  kart.distanceTraveled += dz;
}

/** Triggers exactly one 360° hit spin with clean recovery and anti-spinlock invulnerability. */
export function triggerHitSpin(kart, state) {
  if (kart.invincibleTimer > 0 || kart.hitCooldown > 0 || kart.spinTimer > 0) return false;
  if (kart.shieldTimer > 0 && kart.shieldHits > 0) {
    kart.shieldHits -= 1;
    kart.hitCooldown = 0.65;
    if (kart.shieldHits <= 0) { kart.shieldTimer = 0; kart.shieldTier = 0; }
    if (kart.isPlayer && state.audio) state.audio.playShieldBlock();
    return false;
  }
  kart.spinDuration = HIT_SPIN_DURATION;
  kart.spinTimer = HIT_SPIN_DURATION;
  kart.spinAngle = 0;
  kart.hitCooldown = HIT_SPIN_DURATION + HIT_RECOVERY_INVULN;
  kart.speed = Math.max(3000, kart.speed * 0.58);
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.stats.timesHit += 1;
  if (kart.isPlayer && state.audio) state.audio.playHit();
  return true;
}
