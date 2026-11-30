// Keyboard and mouse. Two players share one keyboard: P1 on WASD + F/G/H, P2 on the arrows +
// , . / (or numpad 1 2 3). Each frame the game reads a pad per player: held buttons plus the
// ones pressed this frame. The CPU fills the same pad shape, so the engine never knows who plays.

const P1 = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], light: ['KeyF'], heavy: ['KeyG'], special: ['KeyH'] };
const P2 = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  light: ['Comma', 'Numpad1', 'KeyK'], heavy: ['Period', 'Numpad2', 'KeyL'], special: ['Slash', 'Numpad3', 'Semicolon'],
};
export const KEYMAPS = [P1, P2];
export const BUTTONS = ['left', 'right', 'up', 'down', 'light', 'heavy', 'special'];

export function emptyPad() {
  const pad = { pressed: {} };
  for (const b of BUTTONS) { pad[b] = false; pad.pressed[b] = false; }
  return pad;
}

export function createKeys(canvas) {
  const down = new Set();
  const hits = new Set();
  const mouse = { x: 0, y: 0, clicked: false, right: false, moved: false };

  const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash']);
  window.addEventListener('keydown', (e) => {
    if (block.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) hits.add(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', (e) => { toCanvas(e); mouse.moved = true; });
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    if (e.button === 2) mouse.right = true; else mouse.clicked = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    mouse,
    held: (code) => down.has(code),
    hit: (code) => hits.has(code),
    anyHit: (...codes) => codes.some((c) => hits.has(c)),
    /** The pad of player 0 or 1 from the keyboard. */
    pad(player) {
      const map = KEYMAPS[player];
      const pad = emptyPad();
      for (const b of BUTTONS) {
        pad[b] = map[b].some((c) => down.has(c));
        pad.pressed[b] = map[b].some((c) => hits.has(c));
      }
      return pad;
    },
    /** Called once a frame after everything read this frame's presses. */
    endFrame() {
      hits.clear();
      mouse.clicked = false;
      mouse.right = false;
    },
  };
}

/** Menu helpers: up/down/left/right/confirm/back from either player's keys or Enter/Escape. */
export function menuInput(keys) {
  return {
    up: keys.anyHit('KeyW', 'ArrowUp'),
    down: keys.anyHit('KeyS', 'ArrowDown'),
    left: keys.anyHit('KeyA', 'ArrowLeft'),
    right: keys.anyHit('KeyD', 'ArrowRight'),
    confirm: keys.anyHit('Enter', 'Space', 'KeyF', 'Comma', 'Numpad1'),
    back: keys.anyHit('Escape', 'Backspace'),
  };
}
