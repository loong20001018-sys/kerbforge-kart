// 6 forged items x 3 Temper tiers (18 distinct weapon/utility tiers) with gameplay & visual specs.

export const ITEMS = [
  {
    id: 'bolt', name: 'BOLT', color: '#D94326', accent: '#F2C14E',
    tiers: {
      1: { label: 'Single Bolt', desc: '1 forward iron bolt', count: 1, spread: 0, homing: 0, speed: 560, radius: 10, rings: 1, life: 2.0 },
      2: { label: 'Twin Bolts', desc: '2 spread bolts', count: 2, spread: 0.19, homing: 0.5, speed: 600, radius: 11, rings: 2, life: 2.3 },
      3: { label: 'Triple Homing', desc: '3 homing forge bolts', count: 3, spread: 0.24, homing: 4.8, speed: 650, radius: 13, rings: 3, life: 2.9 },
    },
  },
  {
    id: 'jet', name: 'JET', color: '#E29E2B', accent: '#D94326',
    tiers: {
      1: { label: 'Jet Burst', desc: 'Short speed burst', duration: 0.95, boost: 108, invincible: false, shockwave: 0, flames: 1 },
      2: { label: 'Flame Surge', desc: 'Long surge + flame trail', duration: 1.55, boost: 145, invincible: false, shockwave: 0, flames: 2 },
      3: { label: 'Super-Surge', desc: 'Invincible surge + shockwave', duration: 2.15, boost: 185, invincible: true, shockwave: 130, flames: 3 },
    },
  },
  {
    id: 'tar', name: 'TAR', color: '#2B3440', accent: '#C15836',
    tiers: {
      1: { label: 'Tar Slick', desc: '1 oil slick behind', count: 1, spacing: 0, radius: 21, life: 10.5, rings: 1 },
      2: { label: 'Twin Slicks', desc: '2 wide tar slicks', count: 2, spacing: 24, radius: 24, life: 12.5, rings: 2 },
      3: { label: 'Tar Barrier', desc: '3-slick roadblock', count: 3, spacing: 25, radius: 26, life: 15.0, rings: 3 },
    },
  },
  {
    id: 'pulse', name: 'PULSE', color: '#1E5AA8', accent: '#F2C14E',
    tiers: {
      1: { label: 'Pulse Ring', desc: 'Small knockback ring', radius: 76, force: 190, stealBoost: 0, stun: false, rings: 1 },
      2: { label: 'Siphon Ring', desc: 'Knockback + speed steal', radius: 96, force: 245, stealBoost: 95, stun: false, rings: 2 },
      3: { label: 'Mega Pulse', desc: 'Mega shock ring + stun', radius: 112, force: 310, stealBoost: 130, stun: true, rings: 3 },
    },
  },
  {
    id: 'shield', name: 'SHIELD', color: '#236B4E', accent: '#FAF6EC',
    tiers: {
      1: { label: 'Iron Shield', desc: '1-hit barrier', duration: 6.0, hits: 1, bumpBoost: 0, orbitals: 0, rings: 1 },
      2: { label: 'Ram Shield', desc: 'Barrier + bump boost', duration: 7.5, hits: 1, bumpBoost: 115, orbitals: 0, rings: 2 },
      3: { label: 'Orbital Forge', desc: '2-hit + orbital knockers', duration: 9.2, hits: 2, bumpBoost: 135, orbitals: 3, rings: 3 },
    },
  },
  {
    id: 'magnet', name: 'MAGNET', color: '#7A3254', accent: '#F2C14E',
    tiers: {
      1: { label: 'Crate Pull', desc: 'Pulls nearest crate', range: 270, mode: 'crate', boost: 45, rings: 1 },
      2: { label: 'Speed Siphon', desc: 'Siphons speed ahead', range: 330, mode: 'siphon', boost: 120, rings: 2 },
      3: { label: 'Forge Snatch', desc: 'Snatches rival item + boost', range: 420, mode: 'snatch', boost: 155, rings: 3 },
    },
  },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));
export const ITEM_IDS = ITEMS.map((item) => item.id);
