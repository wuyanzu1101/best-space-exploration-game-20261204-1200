// The galaxy: twelve systems on one seeded map, each with a star, one to
// three planets, and — in some — a station, an asteroid belt or a derelict
// worth salvaging. Generation is pure: the same seed always builds the
// same galaxy, so staged screenshots are reproducible.
import { makeRng } from './random.js';
import {
  GALAXY_SEED, WORLD_WIDTH, WORLD_HEIGHT, SYSTEM_COUNT,
  SYSTEM_NAMES, PLANET_NAMES, PLANET_PALETTES, STAR_COLORS,
} from './config.js';

/** Build the whole galaxy from the fixed seed. */
export function generateGalaxy() {
  const rng = makeRng(GALAXY_SEED);
  const usedNames = new Set();
  const systems = [];
  for (let i = 0; i < SYSTEM_COUNT; i += 1) {
    const x = 500 + (i % 4) * 1750 + rng.range(-260, 260);
    const y = 500 + Math.floor(i / 4) * 1350 + rng.range(-260, 260);
    const starColor = rng.pick(STAR_COLORS);
    const planets = [];
    const planetCount = 1 + Math.floor(rng.next() * 3);
    for (let p = 0; p < planetCount; p += 1) {
      let name = rng.pick(PLANET_NAMES);
      while (usedNames.has(name)) name = rng.pick(PLANET_NAMES);
      usedNames.add(name);
      const palette = rng.pick(PLANET_PALETTES);
      const angle = rng.range(0, Math.PI * 2);
      const orbit = 150 + p * 130 + rng.range(0, 60);
      planets.push({
        id: `p${i}-${p}`,
        name,
        kind: rng.pick(['rocky', 'ocean', 'gas', 'ice', 'desert']),
        x: x + Math.cos(angle) * orbit,
        y: y + Math.sin(angle) * orbit,
        radius: rng.range(30, 62),
        palette,
        hasRing: rng.chance(0.3),
        ringColor: '#d8c9a3',
        charted: false,
        scanned: false,
        scanProgress: 0,
        // What a scan finds here: one rich resource and a little of another.
        yield: pickYield(rng),
        discovery: rng.pick([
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
        ]),
      });
    }
    systems.push({
      id: `s${i}`,
      name: SYSTEM_NAMES[i],
      x,
      y,
      starRadius: rng.range(34, 52),
      starColor,
      planets,
      charted: false,
      station: null,
      derelict: null,
    });
  }

  // Two stations anchor the map: fuel and trade, one near each end.
  systems[0].station = makeStation(systems[0], 'Meridian Gate Station');
  systems[SYSTEM_COUNT - 1].station = makeStation(systems[SYSTEM_COUNT - 1], 'Farlight Depot');

  // Three derelicts drift between systems, each a salvage choice.
  const derelictSpots = [2, 5, 9];
  for (const idx of derelictSpots) {
    const s = systems[idx];
    systems[idx].derelict = {
      id: `d${idx}`,
      name: ['SS Kestrel', 'The Pale Gull', 'Vessel 7-Anchor'][derelictSpots.indexOf(idx)],
      x: s.x + rng.range(-420, 420),
      y: s.y + rng.range(-320, 320),
      salvaged: false,
      reward: { helium: rng.int(4, 8), titanium: rng.int(2, 5), credits: rng.int(40, 90) },
    };
  }

  // Asteroid belts: drifting rocks to mine, and to bump into.
  const asteroids = [];
  for (let i = 0; i < 90; i += 1) {
    const s = systems[Math.floor(rng.next() * SYSTEM_COUNT)];
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(320, 620);
    asteroids.push({
      id: `a${i}`,
      x: s.x + Math.cos(angle) * dist,
      y: s.y + Math.sin(angle) * dist,
      radius: rng.range(7, 18),
      vx: rng.range(-9, 9),
      vy: rng.range(-9, 9),
      kind: rng.chance(0.55) ? 'titanium' : 'helium',
      amount: rng.int(2, 5),
      mined: false,
      spin: rng.range(-0.6, 0.6),
      rot: rng.range(0, Math.PI * 2),
    });
  }

  // Background stars are decoration only: fixed, never simulated.
  const backgroundStars = [];
  for (let i = 0; i < 420; i += 1) {
    backgroundStars.push({
      x: rng.range(0, WORLD_WIDTH),
      y: rng.range(0, WORLD_HEIGHT),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }

  return { systems, asteroids, backgroundStars, width: WORLD_WIDTH, height: WORLD_HEIGHT };
}

function makeStation(system, name) {
  return {
    id: `st-${system.id}`,
    name,
    x: system.x + 260,
    y: system.y - 180,
    radius: 46,
  };
}

/** One rich resource and a smaller second one; xeno only on far systems. */
function pickYield(rng) {
  const rich = rng.pick(['helium', 'titanium', 'helium', 'titanium', 'xeno']);
  const second = rich === 'xeno' ? 'data' : rng.pick(['helium', 'titanium', 'data']);
  return {
    [rich]: rng.int(6, 12),
    [second]: rng.int(2, 5),
  };
}

/** The nearest chartable thing to a point: a planet, station or derelict. */
export function nearestTarget(galaxy, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  const consider = (thing, type) => {
    const d = Math.hypot(thing.x - x, thing.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = { thing, type, dist: d };
    }
  };
  for (const s of galaxy.systems) {
    for (const p of s.planets) consider(p, 'planet');
    if (s.station) consider(s.station, 'station');
    if (s.derelict && !s.derelict.salvaged) consider(s.derelict, 'derelict');
  }
  return best;
}

/** How many systems are fully charted (every planet scanned). */
export function chartedSystemCount(galaxy) {
  return galaxy.systems.filter((s) => s.charted).length;
}
