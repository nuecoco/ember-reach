// Ember Reach — the game loop and screens. Wires input to the world,
// advances physics on a fixed tick, and repaints through render.js. A
// ?shot= URL stages a deterministic scene instead of live play, for the
// screenshots; anything else is the title screen, then the live game.

import { createWorld, stepShip, autopilotStep, startTravel, scan } from './world.js';
import { buildMap, render, resetTrail } from './render.js';
import { createInput } from './input.js';
import { stageScene, sceneFromUrl } from './shots.js';

const SEED = 1;

let world = createWorld(SEED);
let ui = { screen: 'start', scanResult: null };
let input = null;
let lastTime = 0;
let accumulator = 0;
const TICK_MS = 1000 / 60;

function showToast(message) {
  const line = document.getElementById('statusLine');
  if (line) line.textContent = message;
}

function tryScan() {
  const result = scan(world);
  if (result === null) {
    showToast('Nothing in scan range — burn to a planet first.');
    return;
  }
  if (result.already) {
    showToast(`${result.planet.name} is already surveyed.`);
    return;
  }
  // The beacon scan ends the mission: go straight to the end screen, whose
  // own text carries the discovery, instead of stacking two overlays.
  if (result.complete) {
    ui.scanResult = null;
    ui.screen = 'end';
    return;
  }
  ui.scanResult = result;
}

function tryTravel(planetId) {
  const res = startTravel(world, planetId);
  if (!res.ok && res.why) showToast(res.why);
}

function newGame() {
  world = createWorld(SEED);
  ui = { screen: 'playing', scanResult: null };
  resetTrail();
  buildMap(world, callbacks);
  render(world, ui);
}

const callbacks = {
  onPlanetClick: (id) => {
    if (ui.screen === 'playing') tryTravel(id);
  },
  onScan: () => tryScan(),
  onScanClose: () => { ui.scanResult = null; },
  onStart: () => { ui.screen = 'playing'; },
  onRestart: () => newGame(),
};

function frame(time) {
  const dt = Math.min(100, time - lastTime);
  lastTime = time;
  accumulator += dt;

  // Fixed 60 Hz ticks so flight feels the same on any machine.
  while (accumulator >= TICK_MS) {
    accumulator -= TICK_MS;
    tick(1);
  }
  render(world, ui);
  requestAnimationFrame(frame);
}

function tick(dt) {
  const pressed = input.consumePressed();
  if (ui.screen === 'start') {
    if (pressed.has('confirm')) ui.screen = 'playing';
    return;
  }
  if (ui.screen === 'end') {
    if (pressed.has('restart') || pressed.has('confirm')) newGame();
    return;
  }
  if (world.status !== 'playing') {
    ui.screen = 'end';
    return;
  }
  if (pressed.has('scan')) tryScan();
  if (pressed.has('restart')) newGame();
  if (pressed.has('escape')) ui.scanResult = null;
  if (ui.scanResult) return;

  if (world.travelling) {
    autopilotStep(world, dt);
    return;
  }
  const t = input.thrust();
  stepShip(world, t.x, t.y, dt);
}

function boot() {
  const { shot, seed } = sceneFromUrl();
  input = createInput();

  if (shot) {
    // Screenshot scene: stage it, paint it once, and hold still.
    const staged = stageScene(shot, seed);
    world = staged.world;
    ui = staged.ui;
    buildMap(world, callbacks);
    render(world, ui);
    document.title = `Ember Reach — ${shot} scene`;
    return;
  }

  buildMap(world, callbacks);
  render(world, ui);
  lastTime = performance.now();
  requestAnimationFrame(frame);
}

boot();
