// Screenshot scenes behind ?shot=cover|scan|station|discovery. Each one
// plays the real rules forward — autopilot flights, real scans, real
// mining — from the fixed seed, so the frame is what a real survey looks
// like and the same seed always gives the same frame. No scene is painted:
// every pixel is the game drawing its own state.
import { SCAN_SECONDS, SYSTEM_COUNT } from './config.js';

const STEP = 1 / 60;

/** Fly the autopilot at (x, y) until it arrives or the budget runs out. */
function flyTo(game, x, y, maxSteps = 60 * 40) {
  game.ship.navTarget = { x, y };
  for (let i = 0; i < maxSteps; i += 1) {
    game.step(STEP);
    if (!game.ship.navTarget) return true;
    if (game.over) return false;
  }
  game.ship.navTarget = null;
  return false;
}

/** Park beside a planet and run its scan to completion. */
function scanPlanet(game, planet) {
  game.ship.x = planet.x + planet.radius + 130;
  game.ship.y = planet.y + 40;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.navTarget = null;
  game.selectedPlanet = planet;
  game.scanningPlanet = planet;
  const steps = Math.ceil(SCAN_SECONDS / STEP) + 5;
  for (let i = 0; i < steps; i += 1) {
    game.step(STEP);
    if (planet.scanned) return true;
  }
  return planet.scanned;
}

/** Park beside a planet and run its scan part-way, for a mid-scan frame. */
function scanPlanetPartway(game, planet, fraction) {
  game.ship.x = planet.x + planet.radius + 140;
  game.ship.y = planet.y - 30;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.navTarget = null;
  game.selectedPlanet = planet;
  game.scanningPlanet = planet;
  const steps = Math.ceil((SCAN_SECONDS * fraction) / STEP);
  for (let i = 0; i < steps; i += 1) game.step(STEP);
}

/** Drift through an asteroid so the mining log fills in. */
function mineRock(game, rock) {
  game.ship.x = rock.x - 60;
  game.ship.y = rock.y;
  game.ship.vx = 60;
  game.ship.vy = 0;
  game.ship.navTarget = null;
  for (let i = 0; i < 90; i += 1) {
    game.step(STEP);
    if (rock.mined) return;
  }
}

/**
 * Set `game` to the named scene and prepare the interface for the shot.
 * cover: mid-flight between two charted planets, log full, trail behind.
 * scan: a scan ring closing on a ringed planet, mid-scan.
 * station: docked at Meridian Gate Station, trade panel open.
 * discovery: three systems charted, rare finds in the log, Xenocrystals up.
 */
export function stageShot(game, name) {
  game.reset();
  const galaxy = game.galaxy;

  if (name === 'scan') {
    const system = galaxy.systems[1];
    const ringed = system.planets.find((p) => p.hasRing) || system.planets[0];
    scanPlanetPartway(game, ringed, 0.62);
    return;
  }
  if (name === 'station') {
    // A real round trip first: out to the far depot and back, so the tanks
    // are low and the holds carry something worth selling when we dock.
    const far = galaxy.systems[SYSTEM_COUNT - 1];
    flyTo(game, far.station.x + 120, far.station.y + 60, 60 * 90);
    scanPlanet(game, far.planets[0]);
    const station = galaxy.systems[0].station;
    flyTo(game, station.x + 100, station.y + 45, 60 * 90);
    game.ship.vx = 0;
    game.ship.vy = 0;
    for (let i = 0; i < 30; i += 1) game.step(STEP);
    return;
  }
  if (name === 'discovery') {
    for (const idx of [0, 1, 2]) {
      for (const planet of galaxy.systems[idx].planets) scanPlanet(game, planet);
    }
    const rock = galaxy.asteroids[3];
    mineRock(game, rock);
    const far = galaxy.systems[4].planets[0];
    flyTo(game, far.x + 200, far.y);
    return;
  }
  // cover
  const first = galaxy.systems[0].planets[0];
  scanPlanet(game, first);
  const second = galaxy.systems[1].planets[0];
  flyTo(game, second.x + 220, second.y + 60);
  game.selectedPlanet = second;
}
