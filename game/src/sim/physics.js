// Arcade kart physics: acceleration, braking, speed-scaled steering, drift slip & sparks,
// surface grip/speed effects, off-track slowdown, kerb rumble, jet surge, and spin-out recovery.

import {
  BASE_ACCEL,
  BASE_BRAKE,
  BASE_TOP_SPEED,
  BASE_TURN_RATE,
  COAST_DRAG,
  DRIFT_SPEED_MULT,
  DRIFT_TURN_MULT,
  OFFTRACK_DRAG,
  OFFTRACK_SPEED_CAP,
} from '../config.js';
import { SURFACES } from '../data/surfaces.js';
import { projectPointToTrack } from '../track/geometry.js';

export function stepKartPhysics(kart, ctrl, state, dt) {
  const surface = SURFACES[state.track.circuit.surface];
  const spec = kart.spec;

  // Decrement active timers
  if (kart.jetTimer > 0) kart.jetTimer = Math.max(0, kart.jetTimer - dt);
  if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  if (kart.slowTimer > 0) kart.slowTimer = Math.max(0, kart.slowTimer - dt);
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    if (kart.shieldTimer === 0) {
      kart.shieldHits = 0;
      kart.shieldTier = 0;
    }
  }
  if (kart.invincibleTimer > 0) kart.invincibleTimer = Math.max(0, kart.invincibleTimer - dt);
  if (kart.forgeFlash > 0) kart.forgeFlash = Math.max(0, kart.forgeFlash - dt);
  if (kart.hitCooldown > 0) kart.hitCooldown = Math.max(0, kart.hitCooldown - dt);

  const invincible = kart.invincibleTimer > 0;

  // Spin-out state: kart slows and spins smoothly for 1.2s with stars
  if (kart.spinTimer > 0) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    kart.spinAngle += 11.5 * dt;
    kart.speed = Math.max(38, kart.speed - 220 * dt);
    kart.vx = Math.cos(kart.heading) * kart.speed;
    kart.vy = Math.sin(kart.heading) * kart.speed;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    kart.drifting = false;
    kart.slipAngle *= 0.85;
    kart.proj = projectPointToTrack(state.track.spline, kart.x, kart.y, kart.proj ? kart.proj.index : -1);
    return;
  }

  kart.spinAngle = 0;
  const proj = kart.proj || projectPointToTrack(state.track.spline, kart.x, kart.y, -1);
  const offTrack = proj.offTrack && !invincible;
  const onKerb = proj.onKerb;

  // Compute effective speed cap
  let topSpeed = BASE_TOP_SPEED * spec.speed * surface.speedMult;
  if (kart.jetTimer > 0) topSpeed += kart.jetBoost;
  if (kart.boostTimer > 0) topSpeed += kart.boostAmount;
  if (kart.slowTimer > 0 && !invincible) topSpeed *= 0.72;
  if (offTrack) topSpeed *= OFFTRACK_SPEED_CAP;

  const wantsDrift = Boolean(ctrl.drift) && kart.speed > 95 && Math.abs(ctrl.steer) > 0.12;
  kart.drifting = wantsDrift;
  if (wantsDrift) {
    topSpeed *= DRIFT_SPEED_MULT;
  }

  // Longitudinal acceleration / braking / coasting
  if (kart.jetTimer > 0) {
    kart.speed += (BASE_ACCEL * 1.9) * dt;
  } else if (ctrl.brake) {
    if (kart.speed > 18) {
      kart.speed = Math.max(0, kart.speed - BASE_BRAKE * dt);
    } else {
      kart.speed = Math.max(-55, kart.speed - BASE_ACCEL * 0.55 * dt);
    }
  } else if (ctrl.throttle) {
    const accelMult = offTrack ? 0.65 : 1.0;
    kart.speed += BASE_ACCEL * accelMult * dt;
  } else {
    if (kart.speed > 0) kart.speed = Math.max(0, kart.speed - COAST_DRAG * dt);
    else if (kart.speed < 0) kart.speed = Math.min(0, kart.speed + COAST_DRAG * dt);
  }

  // Smoothly pull speed toward topSpeed (including off-track slowdown)
  if (kart.speed > topSpeed) {
    const dragRate = offTrack ? OFFTRACK_DRAG : 3.2;
    kart.speed += (topSpeed - kart.speed) * Math.min(1, dragRate * dt);
  }

  // Speed-scaled steering
  const speedRatio = Math.min(1, Math.abs(kart.speed) / 110);
  const steerScale = 0.35 + 0.65 * speedRatio;
  const gripFactor = surface.grip * spec.grip;
  const turnMult = wantsDrift ? DRIFT_TURN_MULT : 1.0;
  const steerDir = kart.speed >= -5 ? 1 : -1;
  kart.steerVisual += (ctrl.steer - kart.steerVisual) * Math.min(1, 14 * dt);

  const yawRate = ctrl.steer * BASE_TURN_RATE * steerScale * turnMult * (0.72 + 0.28 * gripFactor) * steerDir;
  kart.heading = normalizeAngle(kart.heading + yawRate * dt);

  // Visual drift slip angle
  const targetSlip = wantsDrift ? ctrl.steer * (surface.driftSlip + 0.14) : 0;
  kart.slipAngle += (targetSlip - kart.slipAngle) * Math.min(1, 10 * dt);

  // Blend velocity vector slightly for clay/drift feel, crisp on tarmac
  const moveAngle = kart.heading - kart.slipAngle * 0.55;
  const targetVx = Math.cos(moveAngle) * kart.speed;
  const targetVy = Math.sin(moveAngle) * kart.speed;
  const gripBlend = Math.min(1, (wantsDrift ? 7.5 : 13.5) * gripFactor * dt);
  kart.vx += (targetVx - kart.vx) * gripBlend;
  kart.vy += (targetVy - kart.vy) * gripBlend;

  // Apply external knockback impulse decay
  kart.x += (kart.vx + kart.knockVx) * dt;
  kart.y += (kart.vy + kart.knockVy) * dt;
  kart.knockVx *= Math.pow(0.06, dt);
  kart.knockVy *= Math.pow(0.06, dt);

  // Kerb rumble visual jitter
  kart.rumblePhase = onKerb && Math.abs(kart.speed) > 70 ? kart.rumblePhase + dt * 42 : 0;
  kart.onKerb = onKerb;
  kart.offTrack = offTrack;

  // Emit drift sparks & jet flames when running with visual FX enabled
  if (state.enableFx) {
    if (wantsDrift && Math.abs(kart.speed) > 105) {
      kart.sparkAcc += dt * (kart.temper >= 3 ? 34 : 22);
      while (kart.sparkAcc >= 1) {
        kart.sparkAcc -= 1;
        spawnDriftSpark(state, kart);
      }
    }
    if (kart.jetTimer > 0) {
      kart.flameAcc += dt * 36;
      while (kart.flameAcc >= 1) {
        kart.flameAcc -= 1;
        spawnJetFlame(state, kart);
      }
    }
  }

  // Update spline projection
  kart.proj = projectPointToTrack(state.track.spline, kart.x, kart.y, proj.index);
}

export function triggerSpinOut(kart, state, duration = 1.2) {
  if (kart.invincibleTimer > 0 || kart.hitCooldown > 0) return false;
  if (kart.shieldHits > 0 && kart.shieldTimer > 0) {
    kart.shieldHits -= 1;
    kart.hitCooldown = 0.55;
    if (kart.shieldHits <= 0) {
      kart.shieldTimer = 0;
      kart.shieldTier = 0;
    }
    if (state.enableFx) {
      state.fx.rings.push({
        x: kart.x,
        y: kart.y,
        r: 14,
        maxR: 46,
        color: '#236B4E',
        accent: '#FAF6EC',
        rings: 2,
        life: 0.35,
        maxLife: 0.35,
      });
    }
    return false;
  }
  kart.spinTimer = duration;
  kart.hitCooldown = duration + 0.35;
  kart.drifting = false;
  if (state.audio && kart.isPlayer) state.audio.playSpin();
  return true;
}

function spawnDriftSpark(state, kart) {
  const rearX = kart.x - Math.cos(kart.heading) * 15;
  const rearY = kart.y - Math.sin(kart.heading) * 15;
  const side = kart.steerVisual >= 0 ? -1 : 1;
  const ox = -Math.sin(kart.heading) * side * 8;
  const oy = Math.cos(kart.heading) * side * 8;
  const tierColors = ['#FAF6EC', '#F2C14E', '#3B7DD8', '#D94326'];
  const color = tierColors[kart.temper] || '#F2C14E';
  const a = kart.heading + Math.PI + (state.rng.next() - 0.5) * 0.9;
  const spd = state.rng.range(45, 115);
  state.fx.particles.push({
    kind: 'spark',
    x: rearX + ox,
    y: rearY + oy,
    vx: Math.cos(a) * spd,
    vy: Math.sin(a) * spd,
    size: kart.temper >= 3 ? 4.5 : 3.4,
    color,
    life: 0.28,
    maxLife: 0.28,
  });
}

function spawnJetFlame(state, kart) {
  const rearX = kart.x - Math.cos(kart.heading) * 18;
  const rearY = kart.y - Math.sin(kart.heading) * 18;
  const a = kart.heading + Math.PI + (state.rng.next() - 0.5) * 0.35;
  const spd = state.rng.range(70, 140);
  state.fx.particles.push({
    kind: 'flame',
    x: rearX,
    y: rearY,
    vx: Math.cos(a) * spd,
    vy: Math.sin(a) * spd,
    size: kart.invincibleTimer > 0 ? 7.5 : 5.5,
    color: state.rng.next() > 0.4 ? '#F2C14E' : '#D94326',
    life: 0.22,
    maxLife: 0.22,
  });
}

export function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
