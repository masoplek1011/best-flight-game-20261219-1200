// input.js — keyboard attitude, mouse look and aim, wheel throttle.
// Keyboard flies the aeroplane; the mouse only looks and points, so the
// two never fight over the same axis.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0.5, mouseY: 0.5, // 0..1 across the canvas
    lookYaw: 0, lookPitch: 0, // degrees of head movement
    clicked: false,
    pressed: new Set(), // edge-triggered keys, cleared each frame
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (!keys.has(key)) input.pressed.add(key);
    keys.add(key);
    if (hooks.onFirstGesture) hooks.onFirstGesture();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) / rect.width;
    input.mouseY = (event.clientY - rect.top) / rect.height;
    input.lookYaw = (input.mouseX - 0.5) * 46;
    input.lookPitch = (0.5 - input.mouseY) * 22;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.clicked = true;
    input.pressed.add('click');
    if (hooks.onFirstGesture) hooks.onFirstGesture();
    if (hooks.onClick) hooks.onClick(input.mouseX, input.mouseY, event.button);
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheelThrottle = (input.wheelThrottle || 0) + (event.deltaY < 0 ? 0.06 : -0.06);
  }, { passive: false });

  return input;
}

function held(input, names) {
  return names.some((name) => input.keys.has(name));
}

// Continuous flight controls for this frame, each -1..1.
export function pollControls(input) {
  let pitch = 0;
  if (held(input, ['w', 'arrowup'])) pitch += 1;   // W pulls the nose up
  if (held(input, ['s', 'arrowdown'])) pitch -= 1;
  let roll = 0;
  if (held(input, ['a', 'arrowleft'])) roll -= 1;
  if (held(input, ['d', 'arrowright'])) roll += 1;
  let throttleDelta = 0;
  if (held(input, ['shift', 'r'])) throttleDelta += 1;
  if (held(input, ['control', 'f'])) throttleDelta -= 1;
  if (input.wheelThrottle) {
    throttleDelta += input.wheelThrottle * 8;
    input.wheelThrottle = 0;
  }
  return { pitch, roll, throttleDelta };
}

export function wasPressed(input, names) {
  return names.some((name) => input.pressed.has(name));
}

export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}

export const CONTROL_LINES = [
  ['W / S or ↑ ↓', 'pitch the nose'],
  ['A / D or ← →', 'bank and turn'],
  ['Shift / Ctrl or R / F', 'throttle (wheel works too)'],
  ['Mouse', 'look around · click = drop / shoot'],
  ['Space', 'drop crate · take photo'],
  ['T', 'transfer fuel between tanks'],
  ['C', 'cockpit / chase camera'],
  ['B', 'mission board    P pause    M mute'],
  ['Enter', 'start the selected contract'],
];
