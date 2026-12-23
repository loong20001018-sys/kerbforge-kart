// 6 Overdrive items x 3 Surge tiers (18 functional tiers) with gameplay and visual parameters.

export const ITEMS = [
  {
    id: 'bolt', name: 'BOLT', color: '#FF3B30', accent: '#FFD43B',
    tiers: {
      1: { label: 'Homing Bolt', count: 1, spreadX: 0, speed: 17500, homing: 2.2, life: 2.6 },
      2: { label: 'Twin Bolts', count: 2, spreadX: 0.28, speed: 18500, homing: 2.8, life: 2.9 },
      3: { label: 'Triple Homing', count: 3, spreadX: 0.34, speed: 19600, homing: 3.6, life: 3.3 },
    },
  },
  {
    id: 'jet', name: 'JET', color: '#FF9500', accent: '#FFE66D',
    tiers: {
      1: { label: 'Jet Boost', duration: 1.1, boost: 2800, invincible: false },
      2: { label: 'Long Jet', duration: 1.75, boost: 3600, invincible: false },
      3: { label: 'Invincible Surge', duration: 2.35, boost: 4500, invincible: true },
    },
  },
  {
    id: 'tar', name: 'TAR', color: '#1B2230', accent: '#FF7A00',
    tiers: {
      1: { label: 'Tar Slick', count: 1, spacingX: 0, width: 0.26, life: 12 },
      2: { label: 'Twin Slicks', count: 2, spacingX: 0.38, width: 0.28, life: 14 },
      3: { label: 'Tar Barrier', count: 3, spacingX: 0.44, width: 0.30, life: 16 },
    },
  },
  {
    id: 'pulse', name: 'PULSE', color: '#00B4D8', accent: '#FFD43B',
    tiers: {
      1: { label: 'Pulse Ring', rangeZ: 950, rangeX: 0.65, pushX: 0.45, stun: false, stealBoost: 0 },
      2: { label: 'Siphon Pulse', rangeZ: 1400, rangeX: 0.85, pushX: 0.62, stun: false, stealBoost: 2200 },
      3: { label: 'Mega Pulse', rangeZ: 1950, rangeX: 1.15, pushX: 0.82, stun: true, stealBoost: 3000 },
    },
  },
  {
    id: 'shield', name: 'SHIELD', color: '#14B866', accent: '#A7F3D0',
    tiers: {
      1: { label: '1-Hit Shield', duration: 6.5, hits: 1, bumpBoost: 0, orbitals: 0 },
      2: { label: 'Bump Shield', duration: 8.0, hits: 1, bumpBoost: 2500, orbitals: 0 },
      3: { label: 'Orbital Shield', duration: 9.5, hits: 2, bumpBoost: 3200, orbitals: 3 },
    },
  },
  {
    id: 'magnet', name: 'MAGNET', color: '#9D4EDD', accent: '#00E5FF',
    tiers: {
      1: { label: 'Crate Pull', rangeZ: 2800, mode: 'crate', boost: 1400 },
      2: { label: 'Speed Siphon', rangeZ: 3400, mode: 'siphon', boost: 2800 },
      3: { label: 'Item Steal', rangeZ: 4200, mode: 'steal', boost: 3400 },
    },
  },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const ITEM_IDS = ITEMS.map((i) => i.id);
