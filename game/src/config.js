// Tuning and flavour for the Meridian Survey: a solo survey ship charting
// twelve unmapped systems, trading what it finds for fuel and credits.
// Nothing here is copied from another game: the names, the resources and
// the numbers are this game's own.
export const GALAXY_SEED = 20261204;
export const WORLD_WIDTH = 6400;
export const WORLD_HEIGHT = 4200;
export const SYSTEM_COUNT = 12;
export const XENOCRYSTAL_GOAL = 12;

// Ship handling: thrust is a decision because fuel is the clock.
export const SHIP_THRUST = 260;
export const SHIP_TURN = 3.4;
export const SHIP_MAX_SPEED = 320;
export const SHIP_DRAG = 0.35;
export const FUEL_BURN_PER_SECOND = 2.2;
export const FUEL_CAPACITY = 100;
export const HULL_MAX = 100;
export const ASTEROID_HIT_DAMAGE = 9;

// Scanning: a scan takes time, answers, and only works up close.
export const SCAN_RANGE = 260;
export const SCAN_SECONDS = 2.0;
export const MINING_RANGE = 46;
export const DOCK_RANGE = 150;
export const FUEL_PRICE_PER_UNIT = 2;
export const RESCUE_FEE = 60;

// What a planet can hold, and what the market pays for it.
export const RESOURCES = {
  helium: { name: 'Helium-3', icon: '◐', color: '#7fd4ff', price: 6 },
  titanium: { name: 'Titanium', icon: '⬡', color: '#c9d4e3', price: 9 },
  xeno: { name: 'Xenocrystal', icon: '✦', color: '#c58cff', price: 40 },
  data: { name: 'Survey data', icon: '▤', color: '#8affc1', price: 12 },
};

// Star colours, planet palettes and the names the survey gives its finds.
export const STAR_COLORS = ['#ffd27f', '#ffb36b', '#fff3c4', '#ff9d7a', '#9fd8ff'];
export const PLANET_PALETTES = [
  { body: '#c96f3f', land: '#8a4a26', sea: '#3f6fc9', cloud: '#f2e3c9' },
  { body: '#7fb069', land: '#4e7a3d', sea: '#2f6f8f', cloud: '#e8f2e0' },
  { body: '#b08968', land: '#7a5a38', sea: '#c9a86a', cloud: '#efe0c0' },
  { body: '#6a8caf', land: '#3d5a7a', sea: '#274b63', cloud: '#dfe9f2' },
  { body: '#a06ab0', land: '#6f3f80', sea: '#8f5ab0', cloud: '#e8d5f2' },
  { body: '#c9c9c9', land: '#8f8f8f', sea: '#5a5a5a', cloud: '#ffffff' },
];
export const SYSTEM_NAMES = [
  'Meridian Gate', 'Vesper Reef', 'Hollow Choir', 'Tarnished Crown',
  'Emberwake', 'Quiet Orchard', 'Glass Tide', 'Lantern Deep',
  'Widow’s Lantern', 'Pale Cartographer', 'Sable Drift', 'First Light',
];
export const PLANET_NAMES = [
  'Aurel', 'Bex', 'Caelum', 'Draya', 'Eos', 'Fenris', 'Gala', 'Hesper',
  'Ivo', 'Juno', 'Kestrel', 'Lyra', 'Merope', 'Nadir', 'Orin', 'Pell',
  'Quill', 'Rhea', 'Sable', 'Tethys', 'Umbra', 'Vela', 'Wren', 'Xan',
  'Yara', 'Zephyr',
];
export const DISCOVERY_LINES = [
  'Ancient relay, still warm. Someone was here first.',
  'Crystalline forest hums at a frequency the ship can almost read.',
  'Fossilised tide-marks: this world once had an ocean.',
  'A signal repeats prime numbers, then stops, as if listening.',
  'Glass dunes sing when the wind crosses them.',
  'Ruined observatory points at a star that is no longer there.',
  'Bioluminescent spores drift in the upper air like slow snow.',
  'A monolith, perfectly smooth, perfectly silent, perfectly old.',
  'Frozen rivers of methane braid the poles in blue.',
  'The scan finds a city grid under the dust. No one answers.',
];
