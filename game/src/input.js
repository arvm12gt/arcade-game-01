// Emberkeeper — keyboard and mouse state.
// One job: turn raw DOM events into one tidy per-frame input snapshot
// the game logic reads (move vector, aim point, beam held, edge presses).

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: cleared each frame
  let mouseX = 640;
  let mouseY = 300;
  let mouseDown = false;
  let mouseSeen = false;
  let lastGesture = 0;

  function keyOf(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) pressed.add(k);
    keys.add(k);
    lastGesture = performance.now();
  });
  window.addEventListener('keyup', (e) => keys.delete(keyOf(e)));
  window.addEventListener('blur', () => { keys.clear(); mouseDown = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    mouseSeen = true;
    lastGesture = performance.now();
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouseDown = true;
    if (e.button === 2) pressed.add('burst');
    lastGesture = performance.now();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  return {
    // Held state.
    get beamHeld() { return mouseDown || keys.has(' '); },
    get mouseSeen() { return mouseSeen; },
    get mouse() { return { x: mouseX, y: mouseY }; },
    get lastGesture() { return lastGesture; },
    moveVector,
    down(k) { return keys.has(k); },
    // Edge-triggered: true once per physical press.
    wasPressed(k) { return pressed.has(k); },
    // Called at the end of each game step.
    endFrame() { pressed.clear(); },
  };
}
