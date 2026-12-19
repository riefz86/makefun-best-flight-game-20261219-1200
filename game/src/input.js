// input.js — keyboard and mouse flight controls. One job: turn raw events
// into a tidy control state the physics step can poll each frame.

export const keysDown = new Set();
export const mouse = { x: 640, y: 360, active: false, down: false };
const pressedOnce = new Set();

/** Attach listeners to the window and canvas. Call once at startup. */
export function installInput(canvas) {
  window.addEventListener("keydown", (event) => {
    const key = normalizeKey(event);
    if (!keysDown.has(key)) pressedOnce.add(key);
    keysDown.add(key);
    if (FLIGHT_KEYS.has(key)) event.preventDefault();
  });
  window.addEventListener("keyup", (event) => keysDown.delete(normalizeKey(event)));
  window.addEventListener("blur", () => { keysDown.clear(); mouse.down = false; });

  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width * canvas.width;
    mouse.y = (event.clientY - rect.top) / rect.height * canvas.height;
    mouse.active = true;
  });
  canvas.addEventListener("mousedown", () => { mouse.down = true; });
  window.addEventListener("mouseup", () => { mouse.down = false; });
  canvas.addEventListener("mouseleave", () => { mouse.active = false; });
}

const FLIGHT_KEYS = new Set([
  "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "w", "a", "s", "d",
  "q", "e", "f", "g", "x", "c", "p", "m", "r",
]);

function normalizeKey(event) {
  return event.key.length === 1 ? event.key.toLowerCase() : event.key.toLowerCase();
}

export function isDown(...keys) {
  return keys.some((key) => keysDown.has(key));
}

/** True exactly once per physical press — for toggles like flaps and gear. */
export function wasPressed(key) {
  if (pressedOnce.has(key)) { pressedOnce.delete(key); return true; }
  return false;
}

/** Drop stale one-shot presses (called when leaving the title screen). */
export function clearPressed() {
  pressedOnce.clear();
}
