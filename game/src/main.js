// The Meridian Survey: a solo survey ship charting twelve unmapped
// systems. Fly with W/A/S/D or click the map to autopilot, scan planets
// with E, mine asteroids by flying through them, trade at stations, and
// mind the fuel — it is the only clock that matters.
import { generateGalaxy, nearestTarget } from './galaxy.js';
import { makeShip, stepShip } from './ship.js';
import {
  makeLog, addLog, stepScan, stepMining, stepFlares,
  salvageDerelict, dockedStation, rescueShip,
} from './scan.js';
import { render } from './render.js';
import {
  bindUi, refreshHud, refreshLog, refreshStationPanel,
  refreshPlanetPanel, drawMinimap, showModal, showGameOver, hideGameOver, toast,
} from './ui.js';
import { bindInput, inScanRange } from './input.js';
import { stageShot } from './shots.js';
import { SCAN_RANGE, SYSTEM_COUNT, XENOCRYSTAL_GOAL } from './config.js';

const VIEW_W = 960;
const VIEW_H = 640;
const STEP = 1 / 60;

class Game {
  constructor() {
    this.galaxy = generateGalaxy();
    const home = this.galaxy.systems[0];
    this.ship = makeShip(home.station.x + 160, home.station.y + 80);
    this.cargo = { helium: 0, titanium: 0, xeno: 0, data: 0 };
    this.credits = 120;
    this.surveyData = 0;
    this.log = makeLog();
    this.selectedPlanet = null;
    this.selectedDerelict = null;
    this.scanningPlanet = null;
    this.flareWarned = false;
    this.paused = false;
    this.over = false;
    this.missionComplete = false;
    this.time = 0;
    this.view = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
    this.lastLogCount = 0;
    addLog(this.log, 'Meridian Dart away. Chart 12 systems, bring home 12 Xenocrystals.', 'info');
    addLog(this.log, 'WASD to fly, click the map to autopilot, E to scan a planet.', 'info');
  }

  /** One fixed step of the whole simulation. */
  step(dt) {
    if (this.paused || this.over) return;
    this.time += dt;
    const burned = stepShip(this.ship, this.keys, dt);
    if (burned > 0 && this.ship.fuel <= 0 && !this.strandedWarned) {
      this.strandedWarned = true;
      addLog(this.log, 'Fuel empty! The Dart drifts. A rescue tug can tow you — for a fee.', 'warn');
    }
    stepMining(this, dt);
    stepFlares(this, dt);

    // Scanning: the selected planet, held in range, answers over time.
    const planet = this.scanningPlanet;
    if (planet) {
      const result = stepScan(this, planet, dt);
      if (result === 'done') {
        toast(this, this.ui, `Scanned ${planet.name} — charted!`);
        this.scanningPlanet = null;
      } else if (result === null) {
        this.scanningPlanet = null;
      }
    }

    // Stranded with no fuel and no speed: the rescue tug comes.
    const speed = Math.hypot(this.ship.vx, this.ship.vy);
    if (this.ship.fuel <= 0 && speed < 8 && !this.over) {
      rescueShip(this);
      this.strandedWarned = false;
    }

    // Hull gone: the survey ends.
    if (this.ship.hull <= 0 && !this.over) {
      this.over = true;
      showGameOver(this, this.ui, 'lost');
      return;
    }
    if (this.missionComplete && !this.over) {
      this.over = true;
      showGameOver(this, this.ui, 'complete');
      return;
    }

    // Camera follows the ship, clamped to the world.
    this.view.x = Math.max(0, Math.min(6400 - VIEW_W, this.ship.x - VIEW_W / 2));
    this.view.y = Math.max(0, Math.min(4200 - VIEW_H, this.ship.y - VIEW_H / 2));
  }

  /** Start a scan on the selected planet, if the ship is close enough. */
  tryScan() {
    if (this.over || this.paused) return;
    const planet = this.selectedPlanet;
    if (!planet) {
      toast(this, this.ui, 'Select a planet first — click one on the map.');
      return;
    }
    if (planet.scanned) {
      toast(this, this.ui, `${planet.name} is already charted.`);
      return;
    }
    if (!inScanRange(this, planet)) {
      toast(this, this.ui, `Too far from ${planet.name} — fly within scan range.`);
      return;
    }
    this.scanningPlanet = planet;
    addLog(this.log, `Scanning ${planet.name}… hold position.`, 'info');
  }

  /** Salvage a nearby derelict, or offer the choice when one is near. */
  trySalvage() {
    if (this.over || this.paused) return;
    const hit = nearestTarget(this.galaxy, this.ship.x, this.ship.y, 130);
    if (!hit || hit.type !== 'derelict') {
      toast(this, this.ui, 'No derelict in reach — fly close to a wreck to salvage it.');
      return;
    }
    const d = hit.thing;
    showModal(this.ui, `Salvage ${d.name}?`,
      `A dead ship, cold and dark. Its holds may still carry ${d.reward.helium} Helium-3, ${d.reward.titanium} Titanium and ${d.reward.credits} credits — but cutting in costs 4 hull plating.`,
      [
        { label: 'Cut her open', onPick: () => salvageDerelict(this, d) },
        { label: 'Leave her drifting', onPick: () => {} },
      ]);
  }

  cancel() {
    this.ship.navTarget = null;
    this.scanningPlanet = null;
    this.selectedPlanet = null;
    this.selectedDerelict = null;
    this.ui.modal.style.display = 'none';
  }

  togglePause() {
    if (this.over) return;
    this.paused = !this.paused;
  }

  /** Restart from a fresh galaxy with the same seed. */
  reset() {
    const keepUi = this.ui;
    const keepKeys = this.keys;
    const keepCanvas = this.canvas;
    const fresh = new Game();
    Object.assign(this, fresh);
    this.ui = keepUi;
    this.keys = keepKeys;
    this.canvas = keepCanvas;
    hideGameOver(this.ui);
  }

  /** Draw the frame and refresh the panels. */
  draw() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    ctx.translate(-this.view.x, -this.view.y);
    render(ctx, this, this.view, this.time);
    ctx.restore();
    refreshHud(this, this.ui);
    if (this.log.length !== this.lastLogCount) {
      refreshLog(this, this.ui);
      this.lastLogCount = this.log.length;
    }
    refreshStationPanel(this, this.ui);
    refreshPlanetPanel(this, this.ui);
    drawMinimap(this, this.ui);
    const station = dockedStation(this);
    this.ui.status.textContent = station
      ? `Docked at ${station.name} — buy fuel, sell cargo, repair the hull.`
      : this.scanningPlanet
        ? `Scanning ${this.scanningPlanet.name}… ${Math.round(this.scanningPlanet.scanProgress * 100)}% — hold position.`
        : this.ship.navTarget
          ? 'Autopilot engaged — click the map to change course, any thrust key to take over.'
          : 'WASD thrust · click map to autopilot · E scan · F salvage · Space pause';
  }
}

function start() {
  const game = new Game();
  game.canvas = document.getElementById('game');
  game.ui = bindUi(game);
  game.keys = bindInput(game, game.canvas, game.ui, {
    tryScan: () => game.tryScan(),
    trySalvage: () => game.trySalvage(),
    cancel: () => game.cancel(),
    togglePause: () => game.togglePause(),
  });
  document.getElementById('restart-btn').addEventListener('click', () => game.reset());
  document.getElementById('help-btn').addEventListener('click', () => {
    showModal(game.ui, 'How to fly the Meridian Dart',
      'Chart 12 systems and bring home 12 Xenocrystals. Thrust with W, turn with A/D, brake with S — every burn spends fuel, and only stations sell more. Click the map to autopilot. Fly close to a planet and press E to scan it: a scan reveals its yield and one discovery, and charting every planet in a system charts the system. Asteroids are mined by flying through them (slowly — fast mining scrapes the hull). Stars burn: keep your distance. Derelicts can be salvaged for a little hull. Out of fuel, a rescue tug tows you to the nearest station for a fee.',
      [{ label: 'Fly!', onPick: () => {} }]);
  });

  // Screenshot scenes (?shot=cover|scan|station|discovery) stage the real
  // game deterministically, then the first painted frame is the shot.
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) {
    stageShot(game, shot);
    game.draw();
    document.title = `shot:${shot}`;
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      game.step(STEP);
      acc -= STEP;
    }
    game.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Collect page errors where a headless check can read them back.
window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__errors.push(`unhandled: ${String(event.reason)}`);
});

start();
