// The survey ship: thrust, drift, and an autopilot that flies a clicked
// destination. Fuel is the game's clock — every burn spends it, and the
// only way back is a station.
import {
  SHIP_THRUST, SHIP_TURN, SHIP_MAX_SPEED, SHIP_DRAG,
  FUEL_BURN_PER_SECOND, FUEL_CAPACITY, HULL_MAX,
} from './config.js';

/** A fresh ship, parked beside the Meridian Gate station. */
export function makeShip(startX, startY) {
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: FUEL_CAPACITY,
    hull: HULL_MAX,
    thrusting: false,
    // Autopilot: { x, y } or null. Clicking the map sets it; any manual
    // thrust key cancels it, so the player is always in charge.
    navTarget: null,
    trail: [],
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
}

function angleDifference(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One physics step. `keys` is the held-key set; `dt` seconds. Returns the
 * fuel burned this step so the game can show it and the log can note it.
 */
export function stepShip(ship, keys, dt) {
  ship.thrusting = false;
  let burned = 0;
  const manual = keys.has('KeyW') || keys.has('ArrowUp')
    || keys.has('KeyA') || keys.has('ArrowLeft')
    || keys.has('KeyD') || keys.has('ArrowRight')
    || keys.has('KeyS') || keys.has('ArrowDown');
  if (manual) ship.navTarget = null;

  if ((keys.has('KeyA') || keys.has('ArrowLeft')) && ship.fuel > 0) ship.angle -= SHIP_TURN * dt;
  if ((keys.has('KeyD') || keys.has('ArrowRight')) && ship.fuel > 0) ship.angle += SHIP_TURN * dt;

  const wantThrust = keys.has('KeyW') || keys.has('ArrowUp');
  if (wantThrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
    ship.thrusting = true;
    burned = FUEL_BURN_PER_SECOND * dt;
  }

  // Autopilot: turn toward the target, burn while the nose is close, and
  // cut the engine early so drift carries the ship in.
  if (ship.navTarget && ship.fuel > 0) {
    const dx = ship.navTarget.x - ship.x;
    const dy = ship.navTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 30 || (dist < 60 && speed < 25)) {
      ship.navTarget = null;
    } else {
      const want = Math.atan2(dy, dx);
      const diff = angleDifference(ship.angle, want);
      ship.angle += Math.max(-SHIP_TURN * dt, Math.min(SHIP_TURN * dt, diff));
      const stopDist = (speed * speed) / (2 * SHIP_THRUST * 0.55) + 40;
      if (Math.abs(diff) < 0.5 && dist > stopDist) {
        ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
        ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
        ship.thrusting = true;
        burned = FUEL_BURN_PER_SECOND * dt;
      }
    }
  }

  // Brake: kill velocity without turning.
  if ((keys.has('KeyS') || keys.has('ArrowDown')) && ship.fuel > 0) {
    const brake = Math.exp(-2.4 * dt);
    ship.vx *= brake;
    ship.vy *= brake;
    burned = Math.max(burned, FUEL_BURN_PER_SECOND * 0.4 * dt);
  }

  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(6360, ship.x));
  ship.y = Math.max(40, Math.min(4160, ship.y));
  ship.fuel = Math.max(0, ship.fuel - burned);

  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  return burned;
}
