// BANKSURGE KART core constants, camera geometry, physics tuning, and saturated arcade palette.

export const GAME_TITLE =
  'BANKSURGE KART — Ride High Banked Walls to Charge Overdrive Items (Tiers I–III) · 8 Banked Circuits, 16 Layouts, 6 Tiered Items, 8 Karts';
export const SHORT_TITLE = 'BANKSURGE KART';
export const HOOK_LINE =
  'Carve the glowing high-banked outer wall to charge Surge I–III for Overdrive items, or dive the low inner apex shortcut.';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const FIXED_DT = 1 / 60;
export const TOTAL_LAPS = 3;
export const KART_COUNT = 8;

// Segmented pseudo-3D road parameters
export const SEGMENT_LEN = 200;
export const ROAD_WIDTH = 2200;
export const RUMBLE_SEGMENTS = 3;
export const DRAW_DISTANCE = 155;
export const CAMERA_HEIGHT = 1080;
export const CAMERA_BASE_FOV = 100; // degrees
export const CAMERA_DEPTH = 1 / Math.tan(((CAMERA_BASE_FOV / 2) * Math.PI) / 180);
export const PLAYER_Z_OFFSET = CAMERA_HEIGHT * CAMERA_DEPTH; // distance from camera to player kart

// Arcade driving & drift tuning
export const BASE_MAX_SPEED = 11400; // road-units / sec (~57 segments/sec)
export const BASE_ACCEL = 7800;
export const BASE_BRAKE = 13500;
export const COAST_DECEL = 3200;
export const OFFROAD_DECEL = 11500;
export const OFFROAD_MAX_RATIO = 0.48;
export const STEER_SPEED = 2.45;
export const CENTRIFUGAL_FORCE = 0.34;
export const DRIFT_CHARGE_RATE = 0.85;
export const DRIFT_MIN_TURBO = 0.35;
export const MINI_TURBO_BOOST = 2600;
export const MINI_TURBO_TIME = 0.85;
export const HIT_SPIN_DURATION = 0.72; // exact single 360° spin duration
export const HIT_RECOVERY_INVULN = 1.6;

// Bank Surge rules
export const MAX_SURGE = 3;
export const HIGH_BANK_THRESHOLD = 0.42; // |x| on outer banked side
export const LOW_APEX_THRESHOLD = 0.40;  // |x| on inner apex shortcut side
export const SURGE_CHARGE_PER_SEC = 0.82;
export const SURGE_DRIFT_MULT = 1.65;
export const SHORTCUT_SPEED_BONUS = 1.12; // shorter inner arc advantage, zero surge
export const CRATE_RESPAWN_TIME = 4.5;
export const COUNTDOWN_SECONDS = 3.2;

// Saturated arcade palette & tier badge styles
export const PALETTE = {
  ink: '#101828',
  panel: '#142038',
  panelLight: '#1E3154',
  white: '#FFFFFF',
  cream: '#FFF9EB',
  amber: '#FFB703',
  amberGlow: '#FF9500',
  cyan: '#00E5FF',
  red: '#FF3B30',
  green: '#18C964',
  blue: '#1E6BFF',
  gold: '#FFD43B',
};

export const TIER_STYLE = [
  null,
  { roman: 'I', label: 'SURGE I', fill: '#2B4570', stroke: '#90CAF9', text: '#FFFFFF', glow: '#38BDF8' },
  { roman: 'II', label: 'SURGE II', fill: '#0096C7', stroke: '#00E5FF', text: '#FFFFFF', glow: '#00E5FF' },
  { roman: 'III', label: 'SURGE III', fill: '#FF5400', stroke: '#FFD43B', text: '#FFF9EB', glow: '#FFB703' },
];

export const FONT_DISPLAY = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
