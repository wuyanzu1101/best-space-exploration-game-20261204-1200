// The interface around the canvas: the HUD chips, the discovery log,
// the station trade panel, the minimap, and the modals. The DOM is the
// game's voice; the canvas is its picture.
import { RESOURCES, FUEL_CAPACITY, SYSTEM_COUNT, XENOCRYSTAL_GOAL } from './config.js';
import { chartedSystemCount } from './galaxy.js';
import { buyFuel, sellCargo, repairHull, dockedStation } from './scan.js';

/** Cache the elements once; the game updates them every frame. */
export function bindUi(game) {
  const $ = (id) => document.getElementById(id);
  return {
    fuel: $('res-fuel'),
    fuelBar: $('fuel-bar-fill'),
    hull: $('res-hull'),
    hullBar: $('hull-bar-fill'),
    credits: $('res-credits'),
    cargo: $('res-cargo'),
    chart: $('res-chart'),
    objective: $('objective'),
    logList: $('log-list'),
    status: $('status-bar'),
    stationPanel: $('station-panel'),
    stationName: $('station-name'),
    fuelBtn: $('fuel-btn'),
    repairBtn: $('repair-btn'),
    sellButtons: $('sell-buttons'),
    planetPanel: $('planet-panel'),
    planetName: $('planet-name'),
    planetInfo: $('planet-info'),
    scanBtn: $('scan-btn'),
    minimap: $('minimap'),
    modal: $('event-modal'),
    modalTitle: $('event-title'),
    modalText: $('event-text'),
    modalChoices: $('event-choices'),
    gameOver: $('game-over'),
    gameOverText: $('game-over-text'),
    gameOverScore: $('game-over-score'),
    toastBox: $('toasts'),
  };
}

/** Refresh every HUD chip from the live game state. */
export function refreshHud(game, ui) {
  const ship = game.ship;
  ui.fuel.textContent = `⛽ ${Math.round(ship.fuel)}/${FUEL_CAPACITY}`;
  ui.fuelBar.style.width = `${(ship.fuel / FUEL_CAPACITY) * 100}%`;
  ui.fuelBar.style.background = ship.fuel < 25 ? '#e5534b' : '#7fd4ff';
  ui.hull.textContent = `🛡️ ${Math.round(ship.hull)}`;
  ui.hullBar.style.width = `${ship.hull}%`;
  ui.hullBar.style.background = ship.hull < 30 ? '#e5534b' : '#8affc1';
  ui.credits.textContent = `💳 ${game.credits} cr`;
  const cargoText = Object.entries(RESOURCES)
    .map(([k, def]) => `${def.icon} ${game.cargo[k] || 0}`)
    .join('  ');
  ui.cargo.textContent = cargoText;
  const charted = chartedSystemCount(game.galaxy);
  ui.chart.textContent = `🗺️ ${charted}/${SYSTEM_COUNT} systems`;
  const xeno = game.cargo.xeno || 0;
  ui.objective.textContent = game.missionComplete
    ? '★ Chart complete — the Meridian is mapped!'
    : `Objective: chart ${SYSTEM_COUNT} systems · Xenocrystals ${xeno}/${XENOCRYSTAL_GOAL}`;
}

/** Rewrite the discovery log panel from the log, newest first. */
export function refreshLog(game, ui) {
  const items = game.log.slice(0, 14);
  ui.logList.innerHTML = items.map((entry) => {
    const cls = entry.kind === 'good' ? 'log-good' : entry.kind === 'warn' ? 'log-warn' : entry.kind === 'discovery' ? 'log-disc' : '';
    return `<div class="log-entry ${cls}"><span class="log-time">${entry.at}</span> ${escapeHtml(entry.text)}</div>`;
  }).join('') || '<div class="log-entry">No discoveries yet. Fly to a planet and press E to scan.</div>';
}

/** A short-lived toast over the map's corner. */
export function toast(game, ui, text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  ui.toastBox.appendChild(el);
  while (ui.toastBox.children.length > 4) ui.toastBox.firstChild.remove();
  setTimeout(() => el.remove(), 4200);
}

/** The station panel: shown only while docked, with live prices. */
export function refreshStationPanel(game, ui) {
  const station = dockedStation(game);
  if (!station) {
    ui.stationPanel.style.display = 'none';
    return;
  }
  ui.stationPanel.style.display = 'block';
  ui.stationName.textContent = `⬢ ${station.name} — docked`;
  const room = Math.floor(FUEL_CAPACITY - game.ship.fuel);
  ui.fuelBtn.textContent = room > 0
    ? `Buy fuel — ${room} units · ${room * 2} cr`
    : 'Fuel tanks full';
  ui.fuelBtn.disabled = room <= 0 || game.credits < room * 2;
  const missing = Math.round(100 - game.ship.hull);
  ui.repairBtn.textContent = missing > 0
    ? `Repair hull — ${missing} plating · ${missing} cr`
    : 'Hull at full strength';
  ui.repairBtn.disabled = missing <= 0 || game.credits < missing;
  ui.sellButtons.innerHTML = Object.entries(RESOURCES).map(([key, def]) => {
    const amount = game.cargo[key] || 0;
    return `<button data-sell="${key}" ${amount <= 0 ? 'disabled' : ''}>Sell ${amount} ${def.name} · +${amount * def.price} cr</button>`;
  }).join('');
  for (const btn of ui.sellButtons.querySelectorAll('[data-sell]')) {
    btn.onclick = () => {
      if (sellCargo(game, btn.dataset.sell) === 'ok') refreshHud(game, ui);
    };
  }
  ui.fuelBtn.onclick = () => {
    if (buyFuel(game, room) === 'ok') refreshHud(game, ui);
  };
  ui.repairBtn.onclick = () => {
    if (repairHull(game) === 'ok') refreshHud(game, ui);
  };
}

/** The selected planet's panel: what is known, what a scan would find. */
export function refreshPlanetPanel(game, ui) {
  const planet = game.selectedPlanet;
  if (!planet) {
    ui.planetPanel.style.display = 'none';
    return;
  }
  ui.planetPanel.style.display = 'block';
  ui.planetName.textContent = `${planet.scanned ? '✓ ' : ''}${planet.name} · ${planet.kind}`;
  if (planet.scanned) {
    const found = Object.entries(planet.yield)
      .map(([k, v]) => `${v} ${RESOURCES[k].name}`)
      .join(', ');
    ui.planetInfo.innerHTML = `<p>Charted. Yield taken: ${escapeHtml(found)}.</p><p class="muted">${escapeHtml(planet.discovery)}</p>`;
    ui.scanBtn.style.display = 'none';
  } else {
    ui.planetInfo.innerHTML = '<p>Unscanned. Fly within range and hold the scan — the planet answers with its yield and one discovery.</p>';
    ui.scanBtn.style.display = 'block';
    ui.scanBtn.textContent = game.scanningPlanet === planet
      ? `Scanning… ${Math.round(planet.scanProgress * 100)}%`
      : 'Scan this planet (E)';
  }
}

/** Draw the galaxy minimap: systems, the ship, and what is charted. */
export function drawMinimap(game, ui) {
  const canvas = ui.minimap;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const sx = w / 6400;
  const sy = h / 4200;
  ctx.fillStyle = '#0a0e20';
  ctx.fillRect(0, 0, w, h);
  for (const s of game.galaxy.systems) {
    ctx.fillStyle = s.charted ? '#8affc1' : s.starColor;
    ctx.beginPath();
    ctx.arc(s.x * sx, s.y * sy, s.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.arc(game.ship.x * sx, game.ship.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 201, 76, 0.6)';
  ctx.strokeRect(game.view.x * sx, game.view.y * sy, game.view.w * sx, game.view.h * sy);
}

/** A modal with a title, text and one button per choice. */
export function showModal(ui, title, text, choices) {
  ui.modalTitle.textContent = title;
  ui.modalText.textContent = text;
  ui.modalChoices.innerHTML = '';
  for (const choice of choices) {
    const btn = document.createElement('button');
    btn.textContent = choice.label;
    btn.onclick = () => {
      ui.modal.style.display = 'none';
      choice.onPick();
    };
    ui.modalChoices.appendChild(btn);
  }
  ui.modal.style.display = 'block';
}

export function hideModal(ui) {
  ui.modal.style.display = 'none';
}

/** The end screen: mission complete, stranded, or hull lost. */
export function showGameOver(game, ui, kind) {
  const charted = chartedSystemCount(game.galaxy);
  const score = charted * 100 + game.surveyData * 25 + game.credits + Object.values(game.cargo).reduce((a, b) => a + b, 0) * 5;
  if (kind === 'complete') {
    ui.gameOver.querySelector('h2').textContent = 'The Meridian is mapped';
    ui.gameOverText.textContent = `All ${SYSTEM_COUNT} systems charted and ${XENOCRYSTAL_GOAL} Xenocrystals secured. The survey ship Meridian Dart returns home a legend.`;
  } else if (kind === 'stranded') {
    ui.gameOver.querySelector('h2').textContent = 'Adrift in the dark';
    ui.gameOverText.textContent = 'Fuel gone, hull gone — the Dart drifts silent between the stars. The survey ends here.';
  } else {
    ui.gameOver.querySelector('h2').textContent = 'Hull breach — the Dart is lost';
    ui.gameOverText.textContent = 'The ship came apart on the rocks. The survey ends here.';
  }
  ui.gameOverScore.textContent = `Score ${score} · Systems charted ${charted}/${SYSTEM_COUNT} · Discoveries ${game.surveyData}`;
  ui.gameOver.style.display = 'block';
}

export function hideGameOver(ui) {
  ui.gameOver.style.display = 'none';
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
