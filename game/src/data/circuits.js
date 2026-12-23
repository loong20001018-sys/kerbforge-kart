// 12 distinct closed-spline circuits (24 layouts forward/reverse), 4 surfaces, enamel palettes.

import { CIRCUIT_CORNERS } from './corners.js';

const RAW = [
  ['terrazza', 'Terrazza Corso', 'Sunlit Grand Prix Terrace', 'tarmac', 'villa',
    ['#F3EDE0', '#EAE1CE', '#236B4E', '#D94326', '#4E87B8', '#C9BFA9'],
    [[420,650],[740,650],[1055,625],[1115,455],[940,380],[1085,210],[840,150],[585,250],[330,155],[160,295],[270,455],[170,600]]],
  ['sienna', 'Sienna Bowl', 'Terracotta Kiln Basin', 'clay', 'mesa',
    ['#F5ECDC', '#ECDAC0', '#B85432', '#1E5AA8', '#497CA3', '#D2B593'],
    [[395,652],[725,652],[1045,632],[1120,445],[1020,195],[775,152],[645,330],[495,160],[215,185],[155,360],[315,460],[175,610]]],
  ['pietra', 'Pietra Piazza', 'Old-Town Cobble Square', 'cobble', 'plaza',
    ['#F2EDE1', '#E7DFCD', '#1E5AA8', '#C84B2E', '#4C84B3', '#C7BDA7'],
    [[430,650],[760,650],[1080,628],[1095,440],[885,385],[1075,225],[875,155],[630,160],[455,295],[210,180],[160,420],[220,625]]],
  ['cava', 'Cava Azzurra', 'Cobalt Slate Quarry', 'slate', 'quarry',
    ['#EBEEE8', '#DCE4DF', '#1E5AA8', '#E29E2B', '#2F6DA8', '#A8B7BC'],
    [[400,650],[740,650],[1065,610],[1110,365],[925,165],[690,170],[670,390],[470,420],[420,175],[185,195],[160,435],[210,620]]],
  ['bosco', 'Bosco Verde', 'Pinewood Ridge Ribbon', 'tarmac', 'forest',
    ['#EEF1E4', '#DFEAD4', '#236B4E', '#D94326', '#3E82A8', '#B7C1AA'],
    [[410,652],[735,652],[1035,615],[1115,475],[950,370],[1100,200],[815,152],[575,205],[400,335],[190,188],[158,415],[235,612]]],
  ['fornace', 'Fornace Rossa', 'Brick Kiln Foundry', 'clay', 'foundry',
    ['#F6EDE0', '#EAD9C3', '#C14628', '#374452', '#507D9E', '#CEB49D'],
    [[405,650],[745,650],[1085,625],[1095,465],[855,395],[1080,235],[910,152],[525,165],[245,185],[380,365],[160,465],[215,628]]],
  ['porto', 'Porto Vecchio', 'Limestone Harbor Breakwater', 'cobble', 'harbor',
    ['#EFEFE7', '#DCE7EA', '#1E5AA8', '#D94326', '#3A79B0', '#C1C5BC'],
    [[430,652],[770,652],[1095,605],[1110,355],[985,168],[745,250],[600,152],[360,168],[165,255],[350,405],[165,515],[240,635]]],
  ['monte', 'Monte Grigio', 'Alpine Switchback Pass', 'slate', 'alpine',
    ['#ECEEEB', '#DFE5E2', '#355E4B', '#E29E2B', '#4B82AD', '#AEB8B5'],
    [[410,650],[745,650],[1065,630],[1115,495],[875,425],[1100,275],[995,155],[665,175],[470,295],[235,165],[162,375],[205,612]]],
  ['vigna', "Vigna d'Oro", 'Golden Vineyard Estate', 'tarmac', 'vineyard',
    ['#F5F0DF', '#EAE1C3', '#3B754B', '#D98C26', '#4F89B5', '#CDC1A0'],
    [[415,650],[755,650],[1075,600],[1105,415],[935,325],[1085,175],[770,155],[565,320],[375,162],[168,225],[180,465],[225,622]]],
  ['cratere', 'Cratere Ocra', 'Ochre Caldera Bowl', 'clay', 'canyon',
    ['#F4E9D8', '#E9D6B9', '#B8502D', '#236B4E', '#4A829C', '#D0B28F'],
    [[420,652],[760,652],[1075,600],[1110,330],[970,162],[725,200],[575,158],[295,168],[162,295],[355,420],[168,535],[240,638]]],
  ['ponte', 'Ponte Antico', 'Stone Arch Riverfront', 'cobble', 'river',
    ['#F3EFE3', '#E4E2D2', '#1E5AA8', '#C84B2E', '#3D7FB2', '#C2BEAD'],
    [[420,652],[750,652],[1065,625],[1105,460],[910,370],[1075,195],[820,155],[635,290],[435,158],[188,205],[162,440],[220,622]]],
  ['bastione', 'Bastione Ferro', 'Iron Citadel Ramparts', 'slate', 'fortress',
    ['#EBEEEA', '#DDE3DF', '#374452', '#D94326', '#3C729E', '#ADB5B0'],
    [[415,650],[765,650],[1095,612],[1105,435],[885,365],[1085,185],[790,155],[585,235],[390,158],[168,225],[285,425],[178,600]]],
];

export const CIRCUITS = RAW.map(([id, name, subtitle, surface, decoTheme, p, points]) => ({
  id, name, subtitle, surface, decoTheme,
  palette: { bg: p[0], infield: p[1], accentA: p[2], accentB: p[3], water: p[4], stone: p[5] },
  points,
  corners: CIRCUIT_CORNERS[id],
}));

export const CIRCUIT_BY_ID = Object.fromEntries(CIRCUITS.map((c) => [c.id, c]));
