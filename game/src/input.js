// Keyboard + mouse input: arrows/WASD drive, Shift drifts, Space fires the
// item, mouse position steers and a click fires. Edge-triggered presses are
// queued so the game loop can consume them once.
export const keys = {};
const pressedQueue = [];
export const mouse = { x: 0.5, down: false, active: false };

export function initInput(canvas, onAnyKey) {
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code))
      e.preventDefault();
    if (!keys[e.code]) pressedQueue.push(e.code);
    keys[e.code] = true;
    if (onAnyKey) onAnyKey(e.code);
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.active = true;
  });
  canvas.addEventListener('mousedown', () => {
    mouse.down = true;
    pressedQueue.push('MouseClick');
    if (onAnyKey) onAnyKey('MouseClick');
  });
  addEventListener('mouseup', () => { mouse.down = false; });
}

export function consumePress(code) {
  const i = pressedQueue.indexOf(code);
  if (i < 0) return false;
  pressedQueue.splice(i, 1);
  return true;
}
export function clearPresses() { pressedQueue.length = 0; }

export function steerInput() {
  let s = 0;
  if (keys.ArrowLeft || keys.KeyA) s -= 1;
  if (keys.ArrowRight || keys.KeyD) s += 1;
  if (s === 0 && mouse.active && mouse.down)
    s = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 3));
  return s;
}
export function throttleInput() {
  if (keys.ArrowUp || keys.KeyW) return 1;
  if (keys.ArrowDown || keys.KeyS) return -1;
  return 0;
}
export function driftHeld() {
  return !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyX);
}
