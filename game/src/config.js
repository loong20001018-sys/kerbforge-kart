// Core constants, logical dimensions, sunlit enamel palette, and tuning knobs.

export const GAME_TITLE =
  'KERBFORGE KART — Brake Early to Temper Exit Items (Tiers I–III) · 12 Circuits, 24 Layouts, 96 Named Corners, 6 Tiered Items, 8 Karts';

export const SHORT_TITLE = 'KERBFORGE KART';
export const HOOK_LINE =
  'Brake before the chevron board & drift clean to Temper I→III. Grab corner-exit crates to forge tiered weapons.';

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const FIXED_DT = 1 / 60;
export const TOTAL_LAPS = 3;
export const KART_COUNT = 8;

// Track & diorama geometry
export const TRACK_WIDTH = 72;
export const TRACK_HALF_WIDTH = TRACK_WIDTH * 0.5;
export const KERB_WIDTH = 9;
export const SPLINE_SAMPLES = 360;

// Chunky enamel kart dimensions (at least 30px long for 320px thumbnail legibility)
export const KART_LENGTH = 36;
export const KART_WIDTH = 22;
export const KART_RADIUS = 13.5;

// Arcade driving & drift tuning
export const BASE_TOP_SPEED = 248;
export const BASE_ACCEL = 235;
export const BASE_BRAKE = 340;
export const COAST_DRAG = 90;
export const OFFTRACK_DRAG = 2.6;
export const OFFTRACK_SPEED_CAP = 0.56;
export const BASE_TURN_RATE = 3.25;
export const DRIFT_TURN_MULT = 1.32;
export const DRIFT_SPEED_MULT = 0.91;
export const SPINOUT_DURATION = 1.2;

// Temper & crate rules
export const MAX_TEMPER = 3;
export const CRATE_RESPAWN_TIME = 4.2;
export const CRATE_PICKUP_RADIUS = 24;
export const COUNTDOWN_SECONDS = 3.4;

// Sunlit enamel / riso print palette (warm bone, terracotta, cobalt, vermilion, forest, slate)
export const PALETTE = {
  bone: '#F3EDE0',
  boneLight: '#FAF6EC',
  boneDark: '#E4DAC6',
  ink: '#1E242B',
  slate: '#374452',
  slateLight: '#5C6D7E',
  vermilion: '#D94326',
  terracotta: '#C15836',
  cobalt: '#1E5AA8',
  cobaltLight: '#3B7DD8',
  forest: '#236B4E',
  forestLight: '#3A8B66',
  ochre: '#E29E2B',
  gold: '#F2C14E',
  cream: '#FFFDF7',
  shadow: 'rgba(30, 36, 43, 0.22)',
  shadowDeep: 'rgba(30, 36, 43, 0.34)',
};

// Temper tier visual badges
export const TIER_STYLE = [
  null,
  { roman: 'I', label: 'TIER I', fill: '#5C6D7E', border: '#2B3440', text: '#FAF6EC', glow: 'rgba(92,109,126,0.30)' },
  { roman: 'II', label: 'TIER II', fill: '#1E5AA8', border: '#143B6E', text: '#FAF6EC', glow: 'rgba(30,90,168,0.40)' },
  { roman: 'III', label: 'TIER III', fill: '#D94326', border: '#8E2411', text: '#FFF5D6', glow: 'rgba(217,67,38,0.52)' },
];

export const FONT_DISPLAY = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
