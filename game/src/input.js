// Ember Circuit — input. Keyboard (arrows / WASD) plus mouse steering:
// holding the mouse button steers the car toward the pointer. Also owns
// the edge-triggered keys (Enter to start, R to restart, P to pause).
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
    pressed: new Set(),
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    if (!input.mouseDown) input.pressed.add('mouse');
    input.mouseDown = true;
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return input;
}

// True once for the frame in which the key went down.
export function wasPressed(input, key) {
  return input.pressed.has(key);
}

export function endFrame(input) {
  input.pressed.clear();
}

function keyDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

// Drive intent for this frame: throttle / brake / steer in [-1, 1].
// Keyboard wins; if no steering key is held and the mouse button is down,
// steer toward the pointer instead.
export function driveIntent(input, car) {
  const throttle = keyDown(input, 'arrowup', 'w') ? 1 : 0;
  const brake = keyDown(input, 'arrowdown', 's') ? 1 : 0;
  let steer = 0;
  if (keyDown(input, 'arrowleft', 'a')) steer -= 1;
  if (keyDown(input, 'arrowright', 'd')) steer += 1;
  if (steer === 0 && input.mouseDown) {
    const want = Math.atan2(input.mouseY - car.y, input.mouseX - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, diff * 2.2));
  }
  return { throttle, brake, steer };
}
