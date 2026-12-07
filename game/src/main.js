// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints what is there. Screens: title, play, paused, goal (inside play) and
// full time. ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createSoundBoard } from './audio.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, createWorld, startMatch, stepWorld } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const sounds = createSoundBoard();

// The world calls back for sound: kicks, saves, goals and the final whistle.
world.onKick = (power) => sounds.kick(power);
world.onSave = () => sounds.bounce();
world.onBounce = () => sounds.bounce();
world.onGoal = () => {
  sounds.cheer();
  sounds.whistle(false);
};
world.onFullTime = () => sounds.whistle(true);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sounds.unlock();
    sounds.click();
    startMatch(world);
    screen = SCREEN_PLAY;
    announce('Playing. Redcliff kick off. Two minutes on the clock.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions(dt);
    const clickPass = input.takeClickPass();
    const move = input.move();

    if (actions.actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions.actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions.actions & ACTION_RESTART && (screen === SCREEN_OVER || world.phase === PHASE_FULLTIME)) {
      startGame();
    }
    // A click on the title screen kicks off too.
    if (clickPass && screen === SCREEN_TITLE) startGame();

    if ((screen === SCREEN_PLAY && world.phase !== PHASE_FULLTIME) || screen === SCREEN_TITLE) {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepWorld(world, screen === SCREEN_TITLE ? null : {
          move,
          actions: {
            pass: Boolean(actions.actions & ACTION_PASS),
            shoot: Boolean(actions.actions & ACTION_SHOOT),
          },
          shootCharge: actions.shootCharge,
          clickPass,
        }, STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (world.phase === PHASE_FULLTIME && screen === SCREEN_PLAY) screen = SCREEN_OVER;
    renderer.draw(world, screen, 0, actions.shootCharge);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Two-Minute Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
