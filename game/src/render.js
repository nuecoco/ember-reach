// Ember Reach — rendering. DOM only: the star map is positioned divs, so the
// screenshots stay crisp and legible at a glance. This file builds the map
// once and repaints it from the world every frame; it never changes a rule.

import { MAP_W, MAP_H, DAY_LIMIT, FUEL_START, SCAN_RANGE, distance, finalScore } from './world.js';

let els = null;
let planetEls = new Map();
let trail = [];

// Build the static map: stars, planets, the ship, the trail layer. The
// callbacks wire clicks back to the game loop (main.js owns what a click does).
export function buildMap(world, callbacks) {
  els = {
    map: document.getElementById('map'),
    stars: document.getElementById('stars'),
    ship: document.getElementById('ship'),
    flame: document.getElementById('flame'),
    trail: document.getElementById('trail'),
    fuelFill: document.getElementById('fuelFill'),
    fuelNum: document.getElementById('fuelNum'),
    credits: document.getElementById('credits'),
    day: document.getElementById('day'),
    scanned: document.getElementById('scanned'),
    statusLine: document.getElementById('statusLine'),
    logList: document.getElementById('logList'),
    scanPanel: document.getElementById('scanPanel'),
    scanTitle: document.getElementById('scanTitle'),
    scanText: document.getElementById('scanText'),
    scanMeta: document.getElementById('scanMeta'),
    scanClose: document.getElementById('scanClose'),
    startOverlay: document.getElementById('startOverlay'),
    endOverlay: document.getElementById('endOverlay'),
    endTitle: document.getElementById('endTitle'),
    endText: document.getElementById('endText'),
    endStats: document.getElementById('endStats'),
    scanBtn: document.getElementById('scanBtn'),
    startBtn: document.getElementById('startBtn'),
    againBtn: document.getElementById('againBtn'),
  };

  // A field of background stars, seeded by hand so it never moves.
  let starsHtml = '';
  let s = 1234567;
  const starNext = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 130; i++) {
    const x = Math.floor(starNext() * MAP_W);
    const y = Math.floor(starNext() * MAP_H);
    const size = starNext() < 0.12 ? 3 : starNext() < 0.4 ? 2 : 1;
    const dim = starNext() < 0.5 ? ' dim' : '';
    starsHtml += `<span class="star${dim}" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px"></span>`;
  }
  els.stars.innerHTML = starsHtml;

  // One div per planet: a coloured disc, a name label, a state ring.
  planetEls = new Map();
  for (const p of world.planets) {
    const div = document.createElement('div');
    div.className = 'planet';
    div.dataset.id = p.id;
    div.style.left = `${p.x - p.size / 2}px`;
    div.style.top = `${p.y - p.size / 2}px`;
    div.style.width = `${p.size}px`;
    div.style.height = `${p.size}px`;
    div.style.setProperty('--c', p.color);
    div.innerHTML = `<span class="planet-label">${p.name}</span><span class="planet-mark"></span>`;
    div.addEventListener('click', () => callbacks.onPlanetClick(p.id));
    els.map.appendChild(div);
    planetEls.set(p.id, div);
  }

  els.scanClose.addEventListener('click', () => callbacks.onScanClose());
  els.scanBtn.addEventListener('click', () => callbacks.onScan());
  els.startBtn.addEventListener('click', () => callbacks.onStart());
  els.againBtn.addEventListener('click', () => callbacks.onRestart());
}

// Repaint everything from the world. Called every animation frame.
export function render(world, ui) {
  if (!els) return;
  const ship = world.ship;

  // Ship position, heading and thrust flame; a fading trail shows the drift.
  els.ship.style.left = `${ship.x - 13}px`;
  els.ship.style.top = `${ship.y - 13}px`;
  els.ship.style.transform = `rotate(${ship.heading + Math.PI / 2}rad)`;
  els.flame.style.opacity = ship.thrusting && world.fuel > 0 ? '1' : '0';
  trail.push({ x: ship.x, y: ship.y });
  if (trail.length > 26) trail.shift();
  let trailHtml = '';
  for (let i = 0; i < trail.length; i++) {
    const t = trail[i];
    const a = (i / trail.length) * 0.45;
    trailHtml += `<span class="trail-dot" style="left:${t.x - 2}px;top:${t.y - 2}px;opacity:${a.toFixed(2)}"></span>`;
  }
  els.trail.innerHTML = trailHtml;

  // Planets: scanned gets a check ring, locked stays dim, the in-range one glows.
  const near = world.planets.reduce((best, p) => {
    const d = distance(ship, p);
    return d < best.d ? { p, d } : best;
  }, { p: null, d: Infinity });
  for (const p of world.planets) {
    const div = planetEls.get(p.id);
    div.classList.toggle('scanned', p.scanned);
    div.classList.toggle('locked', p.locked);
    div.classList.toggle('in-range', near.p === p && near.d <= SCAN_RANGE && !p.scanned && world.status === 'playing');
    div.querySelector('.planet-mark').textContent = p.scanned ? '✓' : p.locked ? '🔒' : '';
  }

  // HUD: fuel bar and figure, credits, day, sites surveyed.
  const fuelPct = Math.max(0, (world.fuel / FUEL_START) * 100);
  els.fuelFill.style.width = `${fuelPct}%`;
  els.fuelFill.classList.toggle('low', fuelPct < 25);
  els.fuelNum.textContent = `${Math.floor(world.fuel)} / ${FUEL_START}`;
  els.credits.textContent = `${world.credits} cr`;
  els.day.textContent = `Day ${Math.min(world.day, DAY_LIMIT)} / ${DAY_LIMIT}`;
  els.scanned.textContent = `${world.scannedCount} / ${world.planets.length} sites`;
  els.statusLine.textContent = world.travelling
    ? `Burning for ${world.planets.find((p) => p.id === world.targetId)?.name ?? ''}…`
    : world.status === 'playing'
      ? (near.p && near.d <= SCAN_RANGE && !near.p.scanned ? `In range of ${near.p.name} — press SPACE or SCAN.` : 'Click a planet to burn for it, or fly with WASD / arrows.')
      : world.endReason;

  // Discovery log, newest at the bottom, scrolled into view.
  const html = world.log.map((e) => `<li><b>Day ${e.day}</b> — ${escapeHtml(e.text)}</li>`).join('');
  if (els.logList.dataset.rendered !== html) {
    els.logList.innerHTML = html;
    els.logList.dataset.rendered = html;
    els.logList.scrollTop = els.logList.scrollHeight;
  }

  // Scan result panel and end screen.
  els.scanPanel.classList.toggle('hidden', ui.scanResult === null);
  if (ui.scanResult && !ui.scanResult.already) {
    const p = ui.scanResult.planet;
    els.scanTitle.textContent = `${p.find} — ${p.name}`;
    els.scanText.textContent = p.text;
    els.scanMeta.textContent = `+${p.credits} credits  ·  Day ${world.day}  ·  ${world.scannedCount} of ${world.planets.length} sites surveyed`;
  }
  els.startOverlay.classList.toggle('hidden', ui.screen !== 'start');
  els.endOverlay.classList.toggle('hidden', ui.screen !== 'end');
  if (ui.screen === 'end') {
    els.endTitle.textContent = world.status === 'complete' ? 'MISSION COMPLETE' : world.status === 'stranded' ? 'STRANDED' : world.status === 'recalled' ? 'RECALL ORDER' : 'SURVEY ENDED';
    els.endText.textContent = world.endReason;
    els.endStats.textContent = `${world.credits} credits  ·  ${world.scannedCount} of ${world.planets.length} sites surveyed  ·  ${Math.floor(world.fuel)} fuel left  ·  Day ${world.day}  ·  Score ${finalScore(world)}`;
  }
  els.scanBtn.disabled = world.status !== 'playing' || world.travelling;
}

export function resetTrail() {
  trail = [];
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
