// Keyboard and mouse, read once per frame. Movement is WASD or arrows; SPACE passes to the best
// teammate in the direction you face (or toward the mouse when you click the pitch); F or X shoots
// at the goal you attack, held briefly to charge power; SHIFT sprints and drains stamina; P pauses.
import { KEYS } from './config.js';

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_RESTART = 16;

function keyIn(list, code) {
  return list.indexOf(code) !== -1;
}

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let shootHeldSeconds = 0;
  let shootWasDown = false;

  function onKeyDown(event) {
    if (keyIn(KEYS.up, event.code) || keyIn(KEYS.down, event.code) || keyIn(KEYS.left, event.code) || keyIn(KEYS.right, event.code) || keyIn(KEYS.pass, event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    down.add(event.code);
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Movement vector of the human player this frame, normalised, plus sprint held. */
    move() {
      let x = 0;
      let y = 0;
      if ([...down].some((c) => keyIn(KEYS.left, c))) x -= 1;
      if ([...down].some((c) => keyIn(KEYS.right, c))) x += 1;
      if ([...down].some((c) => keyIn(KEYS.up, c))) y -= 1;
      if ([...down].some((c) => keyIn(KEYS.down, c))) y += 1;
      const len = Math.hypot(x, y);
      if (len > 0) {
        x /= len;
        y /= len;
      }
      const sprint = [...down].some((c) => keyIn(KEYS.sprint, c));
      return { x, y, sprint };
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
    /** A click this frame to pass toward: {x, y} in canvas pixels, or null. */
    takeClickPass() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    /** Edge-triggered actions since the last call; shoot charge 0..1 while F/X is held. */
    takeActions(dt) {
      let actions = 0;
      if ([...pressed].some((c) => keyIn(KEYS.pass, c))) actions |= ACTION_PASS;
      if ([...pressed].some((c) => keyIn(KEYS.pause, c))) actions |= ACTION_PAUSE;
      if ([...pressed].some((c) => keyIn(KEYS.confirm, c))) actions |= ACTION_CONFIRM;
      if ([...pressed].some((c) => keyIn(KEYS.restart, c))) actions |= ACTION_RESTART;
      pressed.clear();
      const shooting = [...down].some((c) => keyIn(KEYS.shoot, c));
      if (shooting) shootHeldSeconds = Math.min(shootHeldSeconds + dt, 0.6);
      else if (shootWasDown) actions |= ACTION_SHOOT;
      if (!shooting) shootHeldSeconds = 0;
      shootWasDown = shooting;
      return { actions, shootCharge: shootHeldSeconds / 0.6 };
    },
  };
}
