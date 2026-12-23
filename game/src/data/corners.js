// 96 named corners (8 per circuit x 12 circuits).
// Each corner maps to a distinct bend control point around the full perimeter of its circuit.

const CORNER_SLOTS = [2, 3, 4, 5, 7, 8, 10, 11];

const RAW_CORNER_NAMES = {
  terrazza: ['Piazza Sweep', 'Kiln Hairpin', 'Cypress Chicane', 'Ochre Bend', 'Foundry S', 'Loggia Curve', 'Archway Switch', 'Gantry Kink'],
  sienna: ['Adobe Entry', 'Kiln Wall', 'Cactus Fork', 'Mesa Switch', 'Canyon Dip', 'Redrock Sweep', 'Pottery Hook', 'Dusty Return'],
  pietra: ['Fountain Square', 'Bell Tower', 'Bakers Lane', 'Cobble Pinch', 'Wellhead Turn', 'Archway Cut', 'Market Chicane', 'Clock Gate'],
  cava: ['Quarry Drop', 'Cobalt Basin', 'Chisel Hairpin', 'Ledge Sweep', 'Sluice Chicane', 'Crane Bend', 'Derrick Loop', 'Rift Exit'],
  bosco: ['Timber Gate', 'Fern Hollow', 'Sawmill Hook', 'Pine Crest', 'Mossy S', 'Canopy Arc', 'Brook Bridge', 'Glade Return'],
  fornace: ['Bellows Turn', 'Anvil Corner', 'Slag Chute', 'Hearth Loop', 'Tongs Chicane', 'Ember Bend', 'Hammer Sweep', 'Quench Exit'],
  porto: ['Harbor Wall', 'Slipway Hook', 'Beacon Hairpin', 'Jetty S', 'Tidewater Arc', 'Bollard Pinch', 'Customhouse', 'Mooring Sweep'],
  monte: ['Ridge Entry', 'Cairn Hairpin', 'Scree Switch', 'Summit Arc', 'Gorge Notch', 'Talus Bend', 'Pass Chicane', 'Chalet Return'],
  vigna: ['Cellar Bend', 'Trellis S', 'Press Hairpin', 'Sunlit Crest', 'Barrels Turn', 'Terrace Hook', 'Arbor Chicane', 'Manor Sweep'],
  cratere: ['Rim Entry', 'Caldera Arc', 'Silt Switch', 'Butte Hairpin', 'Arroyo S', 'Flint Bend', 'Gully Cut', 'Basin Return'],
  ponte: ['Arch Entry', 'Millrace Bend', 'Weir Hairpin', 'Cobble S', 'Keystone Turn', 'Towpath Sweep', 'Lock Chicane', 'Parapet Curve'],
  bastione: ['Rampart Entry', 'Iron Gate', 'Turret Hairpin', 'Moat S', 'Foundry Notch', 'Parapet Sweep', 'Forge Chicane', 'Citadel Curve'],
};

export const CIRCUIT_CORNERS = Object.fromEntries(
  Object.entries(RAW_CORNER_NAMES).map(([circuitId, names]) => [
    circuitId,
    names.map((name, i) => ({ name, pointIndex: CORNER_SLOTS[i] })),
  ]),
);

export const ALL_CORNERS = Object.entries(CIRCUIT_CORNERS).flatMap(([circuitId, corners]) =>
  corners.map((corner, index) => ({ circuitId, index, ...corner })),
);
