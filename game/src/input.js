// Keyboard and mouse: thrust and turn on keys, click the map to set the
// autopilot, click a planet to select it, E to scan, F to salvage, Esc
// to cancel. Every action is also a button for mouse-only players.
import { nearestTarget } from './galaxy.js';
import { SCAN_RANGE } from './config.js';

/** Attach the listeners; returns the live held-key set. */
export function bindInput(game, canvas, ui, actions) {
  const keys = new Set();
  const gameKeys = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyE', 'KeyF', 'Space', 'Escape',
  ]);

  window.addEventListener('keydown', (event) => {
    if (!gameKeys.has(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyE') actions.tryScan();
    if (event.code === 'KeyF') actions.trySalvage();
    if (event.code === 'Escape') actions.cancel();
    if (event.code === 'Space') actions.togglePause();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const worldX = game.view.x + ((event.clientX - rect.left) / rect.width) * game.view.w;
    const worldY = game.view.y + ((event.clientY - rect.top) / rect.height) * game.view.h;
    // Clicking a planet selects it; clicking open space sets the autopilot.
    const hit = nearestTarget(game.galaxy, worldX, worldY, 70);
    if (hit && hit.type === 'planet') {
      game.selectedPlanet = hit.thing;
      return;
    }
    if (hit && hit.type === 'station') {
      game.ship.navTarget = { x: hit.thing.x + 120, y: hit.thing.y + 60 };
      return;
    }
    if (hit && hit.type === 'derelict') {
      game.ship.navTarget = { x: hit.thing.x, y: hit.thing.y };
      game.selectedDerelict = hit.thing;
      return;
    }
    game.ship.navTarget = { x: worldX, y: worldY };
    game.selectedPlanet = null;
  });

  ui.scanBtn.addEventListener('click', () => actions.tryScan());
  return keys;
}

/** Is the ship close enough to this planet to hold a scan? */
export function inScanRange(game, planet) {
  const dist = Math.hypot(planet.x - game.ship.x, planet.y - game.ship.y) - planet.radius;
  return dist <= SCAN_RANGE;
}
