// Keyboard and pointer input. Held keys give steering; one-shot presses (start
// or restart, pause, scan) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
// Pointer: press and hold on the canvas to navigate toward that point — the
// ship steers and thrusts there itself; release to fly manually again.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const SURVEY = new Set(['KeyE']);
const SCAN = new Set(['KeyQ']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let thrust = false;
  let brake = false;
  let survey = false;
  let actions = 0;
  let navActive = false;
  let navX = 0;
  let navY = 0;

  // The canvas is scaled to fit the window; convert pointer pixels back to
  // playfield coordinates the same way the renderer maps them.
  function toField(event) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
  }

  function clearKeys() {
    left = false; right = false; thrust = false; brake = false; survey = false;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (SURVEY.has(event.code)) survey = true;
    else if (SCAN.has(event.code)) { if (!event.repeat) actions |= ACTION_SCAN; }
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (SURVEY.has(event.code)) survey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => { clearKeys(); navActive = false; });

  target.addEventListener('pointerdown', (event) => {
    const point = toField(event);
    navX = point.x;
    navY = point.y;
    navActive = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (!navActive) return;
    const point = toField(event);
    navX = point.x;
    navY = point.y;
  });
  window.addEventListener('pointerup', () => { navActive = false; });

  return {
    /** The live steering state for this frame. */
    read() {
      return {
        thrust, left, right, brake, survey,
        scan: Boolean(actions & ACTION_SCAN),
        navX, navY, navActive,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
