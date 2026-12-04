// Scanning, mining, salvage and trade: everything the ship finds out
// there, and the log that remembers it. A scan is the game's verb —
// get close, hold still, and the planet answers.
import {
  SCAN_RANGE, SCAN_SECONDS, MINING_RANGE, DOCK_RANGE,
  FUEL_PRICE_PER_UNIT, FUEL_CAPACITY, RESCUE_FEE, XENOCRYSTAL_GOAL,
  SYSTEM_COUNT, RESOURCES,
} from './config.js';
import { chartedSystemCount } from './galaxy.js';

/** The survey log: newest first, capped so the panel never floods. */
export function makeLog() {
  return [];
}

export function addLog(log, text, kind = 'info') {
  log.unshift({ text, kind, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  if (log.length > 40) log.length = 40;
}

/**
 * Advance a scan on `planet` while the ship stays in range. Returns
 * 'done' the step the scan completes, 'scanning' while it runs, or null
 * when the ship is out of range (progress decays back to zero).
 */
export function stepScan(game, planet, dt) {
  const ship = game.ship;
  const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
  if (dist > SCAN_RANGE) {
    planet.scanProgress = Math.max(0, planet.scanProgress - dt * 0.6);
    return null;
  }
  if (planet.scanned) return null;
  planet.scanProgress += dt / SCAN_SECONDS;
  if (planet.scanProgress >= 1) {
    planet.scanProgress = 1;
    planet.scanned = true;
    applyScanFindings(game, planet);
    return 'done';
  }
  return 'scanning';
}

function applyScanFindings(game, planet) {
  for (const [key, amount] of Object.entries(planet.yield)) {
    game.cargo[key] = (game.cargo[key] || 0) + amount;
  }
  game.surveyData += 1;
  const system = game.galaxy.systems.find((s) => s.planets.includes(planet));
  if (system && system.planets.every((p) => p.scanned) && !system.charted) {
    system.charted = true;
    addLog(game.log, `System charted: ${system.name} (${chartedSystemCount(game.galaxy)}/${SYSTEM_COUNT}).`, 'good');
  }
  const found = Object.entries(planet.yield)
    .map(([k, v]) => `${v} ${RESOURCES[k].name}`)
    .join(', ');
  addLog(game.log, `Scanned ${planet.name}: ${found}.`, 'good');
  addLog(game.log, `${planet.name} — ${planet.discovery}`, 'discovery');
  if ((game.cargo.xeno || 0) >= XENOCRYSTAL_GOAL && !game.missionComplete) {
    game.missionComplete = true;
    addLog(game.log, 'Mission complete: the Meridian chart is full. Head home a legend.', 'good');
  }
}

/** Fly through a rock to crack it open: cargo in, hull risk if too fast. */
export function stepMining(game, dt) {
  const ship = game.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  for (const rock of game.galaxy.asteroids) {
    if (rock.mined) continue;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < 20 || rock.x > 6380) rock.vx *= -1;
    if (rock.y < 20 || rock.y > 4180) rock.vy *= -1;
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + MINING_RANGE * 0.35) {
      rock.mined = true;
      game.cargo[rock.kind] = (game.cargo[rock.kind] || 0) + rock.amount;
      addLog(game.log, `Mined an asteroid: +${rock.amount} ${RESOURCES[rock.kind].name}.`, 'good');
      if (speed > 240) {
        game.ship.hull = Math.max(0, game.ship.hull - 9);
        addLog(game.log, 'Hull scrape! Fast mining costs plating.', 'warn');
      }
    }
  }
}

/** Solar flares: flying too close to a star cooks the hull. */
export function stepFlares(game, dt) {
  const ship = game.ship;
  for (const s of game.galaxy.systems) {
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < s.starRadius + 60) {
      ship.hull = Math.max(0, ship.hull - 6 * dt);
      if (!game.flareWarned) {
        game.flareWarned = true;
        addLog(game.log, 'Solar flare! Too close to the star — pull away!', 'warn');
      }
      return;
    }
  }
  game.flareWarned = false;
}

/** Salvage a derelict: the choice is the reward minus a little hull. */
export function salvageDerelict(game, derelict) {
  if (derelict.salvaged) return;
  derelict.salvaged = true;
  for (const [k, v] of Object.entries(derelict.reward)) {
    if (k === 'credits') game.credits += v;
    else game.cargo[k] = (game.cargo[k] || 0) + v;
  }
  game.ship.hull = Math.max(0, game.ship.hull - 4);
  addLog(game.log, `Salvaged ${derelict.name}: +${derelict.reward.credits} credits, +${derelict.reward.helium} Helium-3, +${derelict.reward.titanium} Titanium. Hull −4.`, 'good');
}

/** Docked at a station: buy fuel, sell cargo, repair the hull. */
export function dockedStation(game) {
  const ship = game.ship;
  for (const s of game.galaxy.systems) {
    if (!s.station) continue;
    if (Math.hypot(s.station.x - ship.x, s.station.y - ship.y) < DOCK_RANGE) return s.station;
  }
  return null;
}

export function buyFuel(game, units) {
  const station = dockedStation(game);
  if (!station) return 'not-docked';
  const room = Math.floor(FUEL_CAPACITY - game.ship.fuel);
  const want = Math.min(units, room);
  if (want <= 0) return 'full';
  const cost = want * FUEL_PRICE_PER_UNIT;
  if (game.credits < cost) return 'broke';
  game.credits -= cost;
  game.ship.fuel += want;
  addLog(game.log, `Refuelled ${want} units at ${station.name} (−${cost} credits).`, 'info');
  return 'ok';
}

export function sellCargo(game, key) {
  const station = dockedStation(game);
  if (!station) return 'not-docked';
  const amount = game.cargo[key] || 0;
  if (amount <= 0) return 'empty';
  const earned = amount * RESOURCES[key].price;
  game.credits += earned;
  game.cargo[key] = 0;
  addLog(game.log, `Sold ${amount} ${RESOURCES[key].name} at ${station.name} (+${earned} credits).`, 'good');
  return 'ok';
}

export function repairHull(game) {
  const station = dockedStation(game);
  if (!station) return 'not-docked';
  const missing = 100 - game.ship.hull;
  if (missing <= 0) return 'full';
  const cost = missing * 1;
  if (game.credits < cost) return 'broke';
  game.credits -= cost;
  game.ship.hull = 100;
  addLog(game.log, `Hull repaired at ${station.name} (−${cost} credits).`, 'info');
  return 'ok';
}

/** Out of fuel, adrift: a rescue tug tows the ship to the nearest station. */
export function rescueShip(game) {
  const fee = Math.min(RESCUE_FEE, game.credits);
  game.credits -= fee;
  let nearest = null;
  let best = Infinity;
  for (const s of game.galaxy.systems) {
    if (!s.station) continue;
    const d = Math.hypot(s.station.x - game.ship.x, s.station.y - game.ship.y);
    if (d < best) {
      best = d;
      nearest = s.station;
    }
  }
  game.ship.x = nearest.x + 120;
  game.ship.y = nearest.y + 60;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.navTarget = null;
  game.ship.fuel = 50;
  addLog(game.log, `Rescue tug towed the ship to ${nearest.name} (−${fee} credits, fuel topped to 50).`, 'warn');
}
