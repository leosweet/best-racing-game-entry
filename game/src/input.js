// EMBER CIRCUIT input: keyboard (WASD / arrows + Shift drift) and mouse.
// Mouse: click the big buttons on the title / results screens; holding the
// left button on the track steers toward the pointer while throttling.
export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    throttle: 0,
    brake: 0,
    steer: 0,
    drift: false,
    pointer: { x: 0, y: 0, down: false },
    pressed: new Set(), // keys pressed since last read (edge-triggered)
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'drift', ShiftRight: 'drift',
    Enter: 'confirm', Space: 'confirm',
    KeyR: 'restart', KeyP: 'pause', Escape: 'pause',
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (action === 'drift' || action === 'confirm') e.preventDefault();
    if (!keys.has(e.code)) state.pressed.add(action);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onPointerDown(e) {
    state.pointer.down = true;
    updatePointer(e);
  }
  function onPointerMove(e) {
    updatePointer(e);
  }
  function onPointerUp() {
    state.pointer.down = false;
  }
  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = e.clientX - rect.left;
    state.pointer.y = e.clientY - rect.top;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('blur', () => keys.clear());

  function has(...codes) {
    return codes.some((c) => keys.has(c));
  }

  /** Poll the held state into throttle / brake / steer / drift. */
  state.poll = function poll() {
    state.throttle = has('ArrowUp', 'KeyW') ? 1 : 0;
    state.brake = has('ArrowDown', 'KeyS') ? 1 : 0;
    state.steer = (has('ArrowLeft', 'KeyA') ? -1 : 0) + (has('ArrowRight', 'KeyD') ? 1 : 0);
    state.drift = has('ShiftLeft', 'ShiftRight');
    return state;
  };

  /** True once for a key pressed since the last call, then cleared. */
  state.wasPressed = function wasPressed(action) {
    const hit = state.pressed.has(action);
    state.pressed.delete(action);
    return hit;
  };
  state.clearPressed = function clearPressed() {
    state.pressed.clear();
  };
  return state;
}
