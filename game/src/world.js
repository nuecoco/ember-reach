// Ember Reach — the world: a seeded star map, the ship, fuel, days and the
// discoveries waiting on each planet. This file owns the rules and nothing
// else: no DOM, no input, no rendering. Every rule runs the same way in live
// play and in the scripted screenshot scenes, because both call the same
// functions below.

import { makeRng, range, shuffle } from './rng.js';

export const MAP_W = 880;
export const MAP_H = 560;
export const FUEL_START = 100;
export const DAY_LIMIT = 18;
export const SCAN_RANGE = 78;
export const THRUST = 0.55;
export const MAX_SPEED = 4.2;
export const DAMPING = 0.985;

// A hop costs fuel by distance, so a long detour is a real decision.
export function travelFuelCost(distance) {
  return Math.max(4, Math.ceil(distance * 0.045));
}

// One day passes for every hop completed and every scan made.
export const TRAVEL_DAYS = 1;
export const SCAN_DAYS = 1;

// The eight places worth reaching. Each carries one discovery: what the
// scan finds, what it pays, and what it changes about the next move.
const PLANET_DEFS = [
  { id: 'vela', name: 'Vela Prime', kind: 'Home port', color: '#7fd4ff', size: 34,
    find: 'Home Port', text: 'Fuel tanks topped, charts checked. Every survey starts here.',
    credits: 0, effect: 'none' },
  { id: 'cinder', name: 'Cinder Rock', kind: 'Volcanic rock', color: '#ff9a5c', size: 26,
    find: 'Ember Crystals', text: 'Crystals that hold heat for weeks. The lab will pay well.',
    credits: 120, effect: 'none' },
  { id: 'tidepool', name: 'Tidepool', kind: 'Ice ocean', color: '#9fe8ff', size: 30,
    find: 'Ice Ocean', text: 'Fresh water ice under the crust. Cracked and tanked: +30 fuel.',
    credits: 90, effect: 'fuel' },
  { id: 'hollow', name: 'Hollow Moon', kind: 'Dead moon', color: '#c9c2b8', size: 24,
    find: 'Derelict Freighter', text: 'A freighter, cold for decades, its fuel scoop intact. Thrust now burns half.',
    credits: 150, effect: 'efficiency' },
  { id: 'rust', name: 'Rust Garden', kind: 'Fungal world', color: '#b98cff', size: 28,
    find: 'Fungal Bloom', text: 'Spores that glow in the dark. Biologists bid for a sample.',
    credits: 80, effect: 'none' },
  { id: 'glass', name: 'Glass Storm', kind: 'Storm world', color: '#ffe066', size: 26,
    find: 'Lightning Glass', text: 'Sand fused by endless storms into perfect lenses.',
    credits: 140, effect: 'none' },
  { id: 'choir', name: 'Silent Choir', kind: 'Ruined world', color: '#8affc1', size: 30,
    find: 'Ancient Relay', text: 'A relay still humming after a thousand years. It answers with coordinates: the Ember Gate is open.',
    credits: 200, effect: 'unlock' },
  { id: 'gate', name: 'Ember Gate', kind: 'Far beacon', color: '#ff6b81', size: 36,
    find: 'First Light Beacon', text: 'The beacon at the edge of the chart. First light, first survey, mission complete.',
    credits: 300, effect: 'beacon' },
];

// Base anchor points on the map; the seeded stream jitters them so the map
// is the same for one seed and different for another.
const ANCHORS = [
  [110, 430], [300, 150], [470, 420], [620, 140],
  [760, 380], [250, 330], [560, 300], [800, 110],
];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const order = shuffle(rng, [1, 2, 3, 4, 5, 6, 7]);
  const planets = PLANET_DEFS.map((def, i) => {
    const anchor = i === 0 ? ANCHORS[0] : ANCHORS[order[i - 1]];
    return {
      ...def,
      x: Math.round(anchor[0] + range(rng, -28, 28)),
      y: Math.round(anchor[1] + range(rng, -24, 24)),
      scanned: def.id === 'vela',
      locked: def.id === 'gate',
    };
  });
  const home = planets[0];
  return {
    seed,
    planets,
    ship: { x: home.x, y: home.y + 52, vx: 0, vy: 0, heading: -Math.PI / 2, thrusting: false },
    fuel: FUEL_START,
    credits: 0,
    day: 1,
    scannedCount: 1,
    efficient: false,
    gateOpen: false,
    targetId: null,
    travelling: false,
    log: [
      { day: 1, text: 'Survey launched from Vela Prime. 8 sites on the chart, 18 days of fuel and time.' },
    ],
    status: 'playing', // playing | complete | stranded | recalled
    endReason: '',
  };
}

export function planetById(world, id) {
  return world.planets.find((p) => p.id === id);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestPlanet(world) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.planets) {
    const d = distance(world.ship, p);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { planet: best, dist: bestDist };
}

// One fixed physics step (dt = 1 tick). Keyboard thrust pushes the ship
// with drift: velocity persists, damping bleeds it off slowly, so stopping
// takes room. Manual thrust burns fuel; the freighter's scoop halves the
// burn. The autopilot never burns per tick (burnFuel false): a hop's price
// is paid up front by startTravel, so the quoted cost is the real cost.
export function stepShip(world, thrustX, thrustY, dt, burnFuel = true) {
  const ship = world.ship;
  const burning = thrustX !== 0 || thrustY !== 0;
  ship.thrusting = burning;
  if (burning && world.fuel > 0) {
    const len = Math.hypot(thrustX, thrustY) || 1;
    ship.vx += (thrustX / len) * THRUST * dt;
    ship.vy += (thrustY / len) * THRUST * dt;
    ship.heading = Math.atan2(thrustY, thrustX);
    if (burnFuel) {
      const burn = (world.efficient ? 0.03 : 0.06) * dt;
      world.fuel = Math.max(0, world.fuel - burn);
    }
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.vx *= Math.pow(DAMPING, dt);
  ship.vy *= Math.pow(DAMPING, dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(14, Math.min(MAP_W - 14, ship.x));
  ship.y = Math.max(14, Math.min(MAP_H - 14, ship.y));
  if (world.fuel <= 0 && world.status === 'playing') {
    endMission(world, 'stranded', 'Fuel tanks dry. The ship drifts, waiting for a tow that never comes.');
  }
}

// Autopilot: steer toward a planet in fixed steps. Used live (a few steps a
// frame) and by the screenshot scenes (the whole hop at once), so both play
// the same rules. Returns true when the ship arrives.
export function autopilotStep(world, dt) {
  const target = planetById(world, world.targetId);
  if (!target) {
    world.travelling = false;
    return true;
  }
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < SCAN_RANGE * 0.55) {
    ship.vx *= 0.8;
    ship.vy *= 0.8;
    world.travelling = false;
    world.targetId = null;
    world.day += TRAVEL_DAYS;
    addLog(world, `Arrived at ${target.name} after ${TRAVEL_DAYS} day. ${target.scanned ? 'Already surveyed.' : 'In scan range — press SPACE or SCAN.'}`);
    checkRecall(world);
    return true;
  }
  const want = Math.min(MAX_SPEED, dist / 18);
  const tx = (dx / dist) * want - ship.vx;
  const ty = (dy / dist) * want - ship.vy;
  const tlen = Math.hypot(tx, ty) || 1;
  stepShip(world, tx / tlen, ty / tlen, dt, false);
  return false;
}

// Start a hop. A locked planet refuses; a hop the tanks cannot pay refuses.
export function startTravel(world, planetId) {
  const planet = planetById(world, planetId);
  if (!planet || world.status !== 'playing' || world.travelling) return { ok: false, why: '' };
  if (planet.locked) {
    return { ok: false, why: `${planet.name} is locked — scan the Ancient Relay on Silent Choir first.` };
  }
  const cost = travelFuelCost(distance(world.ship, planet));
  if (cost > world.fuel) {
    return { ok: false, why: `Not enough fuel for ${planet.name} — that hop needs ${cost}, you have ${Math.floor(world.fuel)}.` };
  }
  world.fuel -= cost;
  world.targetId = planetId;
  world.travelling = true;
  addLog(world, `Burning for ${planet.name} — ${cost} fuel, ${TRAVEL_DAYS} day.`);
  return { ok: true, why: '' };
}

// Scan whatever is in range. A scan reveals the discovery, pays credits,
// applies its effect and writes the log — the moment a discovery lands.
// Pressing scan while the autopilot is still closing in cuts the burn
// short: the hop counts as arrived, then the scan goes ahead.
export function scan(world) {
  if (world.status !== 'playing') return null;
  const { planet, dist } = nearestPlanet(world);
  if (!planet || dist > SCAN_RANGE) return null;
  if (world.travelling) {
    world.travelling = false;
    world.targetId = null;
    world.day += TRAVEL_DAYS;
    addLog(world, `Arrived at ${planet.name} after ${TRAVEL_DAYS} day. In scan range — press SPACE or SCAN.`);
    checkRecall(world);
    if (world.status !== 'playing') return null;
  }
  if (planet.scanned) return { already: true, planet };
  planet.scanned = true;
  world.scannedCount += 1;
  world.credits += planet.credits;
  world.day += SCAN_DAYS;
  if (planet.effect === 'fuel') {
    world.fuel = Math.min(FUEL_START, world.fuel + 30);
  }
  if (planet.effect === 'efficiency') {
    world.efficient = true;
  }
  if (planet.effect === 'unlock') {
    world.gateOpen = true;
    planetById(world, 'gate').locked = false;
  }
  const entry = {
    day: world.day,
    text: `${planet.find} found on ${planet.name} — +${planet.credits} credits. ${planet.text}`,
  };
  world.log.push(entry);
  if (planet.effect === 'beacon') {
    endMission(world, 'complete', 'First Light Beacon surveyed. The chart is full — mission complete.');
    return { already: false, planet, entry, complete: true };
  }
  checkRecall(world);
  return { already: false, planet, entry };
}

export function addLog(world, text) {
  world.log.push({ day: world.day, text });
}

export function checkRecall(world) {
  if (world.status === 'playing' && world.day > DAY_LIMIT) {
    endMission(world, 'recalled', `Day ${DAY_LIMIT} passed with sites still unsurveyed. Command recalls the ship.`);
  }
}

export function endMission(world, status, reason) {
  world.status = status;
  world.endReason = reason;
  world.travelling = false;
  world.targetId = null;
  addLog(world, reason);
}

// Score: credits earned, plus a bonus for fuel left and days spare.
export function finalScore(world) {
  return world.credits + Math.floor(world.fuel) + Math.max(0, DAY_LIMIT - world.day) * 10;
}
