// Ember Reach — deterministic screenshot scenes. Each scene starts a fresh
// world from seed 1 and plays the real rules forward with a scripted
// autopilot: the same hops, scans and fuel burns a player would make, run
// synchronously in fixed steps, so every render of a scene is identical.
// Scenes: start (title + rules), play (mid-game), scan (a discovery lands),
// end (mission complete).

import { createWorld, startTravel, autopilotStep, scan, distance, SCAN_RANGE } from './world.js';

// Run the autopilot to completion in fixed steps. A hop always finishes:
// the steering converges, and the step cap only guards against a bug.
export function flyTo(world, planetId) {
  const started = startTravel(world, planetId);
  if (!started.ok) return started;
  let steps = 0;
  while (world.travelling && steps < 4000) {
    autopilotStep(world, 1);
    steps++;
  }
  return started;
}

// Nudge the ship toward a planet and stop part-way, so the play scene shows
// a ship in flight between worlds instead of parked on one.
export function flyPartway(world, planetId, fraction) {
  const planet = world.planets.find((p) => p.id === planetId);
  const ship = world.ship;
  const start = { x: ship.x, y: ship.y };
  flyTo(world, planetId);
  ship.x = start.x + (planet.x - start.x) * fraction;
  ship.y = start.y + (planet.y - start.y) * fraction;
  ship.vx = (planet.x - start.x) * 0.02;
  ship.vy = (planet.y - start.y) * 0.02;
  ship.heading = Math.atan2(planet.y - start.y, planet.x - start.x);
  ship.thrusting = true;
}

// Stage one scene and hand back the world plus what the UI should show.
export function stageScene(scene, seed = 1) {
  const world = createWorld(seed);
  const ui = { screen: 'playing', scanResult: null };

  if (scene === 'start') {
    ui.screen = 'start';
    return { world, ui };
  }

  if (scene === 'play') {
    // Two surveys done, a third hop half-flown: fuel spent, credits earned,
    // the log already telling the story of the trip so far.
    flyTo(world, 'cinder');
    scan(world);
    flyTo(world, 'tidepool');
    scan(world);
    flyPartway(world, 'hollow', 0.45);
    return { world, ui };
  }

  if (scene === 'scan') {
    // Parked on Hollow Moon with the freighter's scan result open.
    flyTo(world, 'cinder');
    scan(world);
    flyTo(world, 'hollow');
    const result = scan(world);
    ui.scanResult = result;
    return { world, ui };
  }

  if (scene === 'end') {
    // The full survey, in chart order: every discovery found, the relay
    // unlocking the Ember Gate, the beacon scanned last.
    const order = ['cinder', 'tidepool', 'rust', 'glass', 'hollow', 'choir', 'gate'];
    for (const id of order) {
      flyTo(world, id);
      scan(world);
    }
    ui.screen = 'end';
    return { world, ui };
  }

  return { world, ui };
}

// The query string of a screenshot URL: ?shot=play&seed=1
export function sceneFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot') || '',
    seed: Number(params.get('seed') || 1) || 1,
  };
}

// Is the ship close enough to scan this planet right now?
export function inScanRange(world, planetId) {
  const planet = world.planets.find((p) => p.id === planetId);
  return planet && distance(world.ship, planet) <= SCAN_RANGE;
}
