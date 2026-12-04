// Ember Reach — input. Keyboard thrust (WASD or arrows) plus mouse clicks
// on planets and buttons. This file only reports what the player is doing;
// main.js decides what it means.

const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput() {
  const held = new Set();
  const pressed = new Set();

  function onKeyDown(e) {
    const action = KEYS[e.code];
    if (action) {
      held.add(action);
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') { pressed.add('scan'); e.preventDefault(); }
    if (e.code === 'Enter') pressed.add('confirm');
    if (e.code === 'KeyR') pressed.add('restart');
    if (e.code === 'Escape') pressed.add('escape');
  }

  function onKeyUp(e) {
    const action = KEYS[e.code];
    if (action) held.delete(action);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    // Thrust vector for this frame: -1..1 on each axis.
    thrust() {
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      return { x, y };
    },
    // One-shot actions pressed since the last consume, then cleared.
    consumePressed() {
      const out = new Set(pressed);
      pressed.clear();
      return out;
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
