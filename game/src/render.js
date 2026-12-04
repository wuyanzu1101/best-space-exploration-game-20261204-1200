// Drawing the galaxy: one canvas, no images, everything painted from the
// game's own state — stars, planets, the ship, the scan ring and the trail
// it leaves. What the screenshots show is exactly what the player sees.
import { SCAN_RANGE } from './config.js';

/** Paint one frame. `view` is { x, y, w, h } in world coordinates. */
export function render(ctx, game, view, time) {
  drawSpace(ctx, game, view, time);
  drawSystems(ctx, game, view, time);
  drawAsteroids(ctx, game, view, time);
  drawDerelicts(ctx, game, view);
  drawStations(ctx, game, view, time);
  drawNavLine(ctx, game, view);
  drawShip(ctx, game, view, time);
  drawScanRing(ctx, game, view, time);
}

function drawSpace(ctx, game, view, time) {
  const g = ctx.createRadialGradient(
    view.x + view.w / 2, view.y + view.h / 2, 80,
    view.x + view.w / 2, view.y + view.h / 2, 900,
  );
  g.addColorStop(0, '#0b1030');
  g.addColorStop(1, '#04050f');
  ctx.fillStyle = g;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Nebula washes: big soft ellipses, fixed to the world.
  const washes = [
    { x: 900, y: 800, r: 620, c: 'rgba(90, 60, 160, 0.10)' },
    { x: 4800, y: 2600, r: 700, c: 'rgba(40, 120, 140, 0.10)' },
    { x: 3000, y: 3400, r: 560, c: 'rgba(170, 70, 90, 0.08)' },
    { x: 5600, y: 700, r: 480, c: 'rgba(60, 90, 190, 0.09)' },
  ];
  for (const w of washes) {
    const grad = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r);
    grad.addColorStop(0, w.c);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of game.galaxy.backgroundStars) {
    if (s.x < view.x - 4 || s.x > view.x + view.w + 4 || s.y < view.y - 4 || s.y > view.y + view.h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.6 + s.twinkle);
    ctx.fillStyle = `rgba(230, 238, 255, ${tw.toFixed(2)})`;
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  // World edge: a faint boundary so the map reads as a place.
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.25)';
  ctx.setLineDash([8, 10]);
  ctx.strokeRect(20, 20, 6360, 4160);
  ctx.setLineDash([]);
}

function drawSystems(ctx, game, view, time) {
  for (const system of game.galaxy.systems) {
    if (system.x < view.x - 500 || system.x > view.x + view.w + 500
      || system.y < view.y - 500 || system.y > view.y + view.h + 500) continue;
    // Star glow, then the star.
    const glow = ctx.createRadialGradient(system.x, system.y, 0, system.x, system.y, system.starRadius * 3.2);
    glow.addColorStop(0, hexA(system.starColor, 0.5));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(system.x, system.y, system.starRadius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(system.x, system.y, system.starRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(system.x - system.starRadius * 0.3, system.y - system.starRadius * 0.3, system.starRadius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    // System label, brighter once charted.
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = system.charted ? '#8affc1' : 'rgba(220, 228, 255, 0.75)';
    ctx.fillText(system.charted ? `✓ ${system.name}` : system.name, system.x, system.y - system.starRadius - 14);
    // Orbit guide.
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(system.x, system.y, 280, 0, Math.PI * 2);
    ctx.stroke();
    for (const planet of system.planets) drawPlanet(ctx, planet, time, game.selectedPlanet === planet);
  }
}

function drawPlanet(ctx, planet, time, selected) {
  const p = planet.palette;
  ctx.fillStyle = p.body;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Terrain blobs: land, sea and cloud, fixed by the planet's own seed.
  ctx.save();
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = p.sea;
  ctx.beginPath();
  ctx.arc(planet.x - planet.radius * 0.35, planet.y + planet.radius * 0.2, planet.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(planet.x + planet.radius * 0.4, planet.y - planet.radius * 0.35, planet.radius * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.land;
  ctx.beginPath();
  ctx.arc(planet.x + planet.radius * 0.15, planet.y + planet.radius * 0.35, planet.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(planet.x - planet.radius * 0.45, planet.y - planet.radius * 0.4, planet.radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.cloud;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(planet.x - planet.radius * 0.2, planet.y - planet.radius * 0.55, planet.radius * 0.7, planet.radius * 0.16, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(planet.x + planet.radius * 0.3, planet.y + planet.radius * 0.5, planet.radius * 0.6, planet.radius * 0.13, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Night side shading.
  const shade = ctx.createLinearGradient(planet.x - planet.radius, planet.y, planet.x + planet.radius, planet.y);
  shade.addColorStop(0, 'rgba(0,0,10,0.45)');
  shade.addColorStop(0.55, 'rgba(0,0,10,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(planet.x - planet.radius, planet.y - planet.radius, planet.radius * 2, planet.radius * 2);
  ctx.restore();
  if (planet.hasRing) {
    ctx.strokeStyle = planet.ringColor;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(planet.x, planet.y, planet.radius * 1.7, planet.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
  }
  // Charted planets wear a green ring; unscanned ones a faint scan range.
  if (planet.scanned) {
    ctx.strokeStyle = '#8affc1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  } else if (selected) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (planet.scanProgress > 0 && !planet.scanned) {
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + 12, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.scanned ? '#8affc1' : 'rgba(220, 228, 255, 0.85)';
  ctx.fillText(planet.scanned ? `✓ ${planet.name}` : planet.name, planet.x, planet.y + planet.radius + 18);
}

function drawAsteroids(ctx, game, view, time) {
  for (const rock of game.galaxy.asteroids) {
    if (rock.mined) continue;
    if (rock.x < view.x - 30 || rock.x > view.x + view.w + 30 || rock.y < view.y - 30 || rock.y > view.y + view.h + 30) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = rock.kind === 'titanium' ? '#9aa7b8' : '#7fa8c9';
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const r = rock.radius * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    ctx.fillStyle = rock.kind === 'titanium' ? '#e8eef5' : '#bfe3ff';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.25, rock.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDerelicts(ctx, game, view) {
  for (const s of game.galaxy.systems) {
    const d = s.derelict;
    if (!d || d.salvaged) continue;
    if (d.x < view.x - 40 || d.x > view.x + view.w + 40 || d.y < view.y - 40 || d.y > view.y + view.h + 40) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(0.6);
    ctx.fillStyle = '#8a7f6a';
    ctx.fillRect(-22, -6, 44, 12);
    ctx.fillStyle = '#5a5344';
    ctx.fillRect(8, -10, 12, 20);
    ctx.fillStyle = '#c9b98a';
    ctx.fillRect(-26, -3, 6, 6);
    ctx.restore();
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8d9a0';
    ctx.fillText(`⚠ ${d.name} — derelict`, d.x, d.y + 30);
  }
}

function drawStations(ctx, game, view, time) {
  for (const s of game.galaxy.systems) {
    const st = s.station;
    if (!st) continue;
    if (st.x < view.x - 120 || st.x > view.x + view.w + 120 || st.y < view.y - 120 || st.y > view.y + view.h + 120) continue;
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2b3247';
    ctx.beginPath();
    ctx.arc(0, 0, st.radius - 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a93ad';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (st.radius - 8), Math.sin(a) * (st.radius - 8));
      ctx.lineTo(Math.cos(a) * st.radius, Math.sin(a) * st.radius);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(st.x, st.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2c94c';
    ctx.fillText(`⬢ ${st.name}`, st.x, st.y - st.radius - 12);
  }
}

function drawNavLine(ctx, game, view) {
  const target = game.ship.navTarget;
  if (!target) return;
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(game.ship.x, game.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(target.x, target.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(target.x - 16, target.y);
  ctx.lineTo(target.x + 16, target.y);
  ctx.moveTo(target.x, target.y - 16);
  ctx.lineTo(target.x, target.y + 16);
  ctx.stroke();
}

function drawShip(ctx, game, view, time) {
  const ship = game.ship;
  // Engine trail.
  if (ship.trail.length > 1) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.trail[0].x, ship.trail[0].y);
    for (const p of ship.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Meridian Dart: a dart silhouette you know at a glance.
  ctx.fillStyle = '#e8eef5';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hull warning ring when the plating is thin.
  if (ship.hull < 30) {
    ctx.strokeStyle = `rgba(255, 90, 70, ${0.4 + 0.3 * Math.sin(time * 5)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

function drawScanRing(ctx, game, view, time) {
  const planet = game.scanningPlanet;
  if (!planet) return;
  const pulse = 1 + 0.06 * Math.sin(time * 6);
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, (planet.radius + SCAN_RANGE) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText(
    `SCANNING ${planet.name}… ${Math.round(planet.scanProgress * 100)}%`,
    planet.x,
    planet.y - planet.radius - 28,
  );
}

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
