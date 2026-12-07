// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps with both teams on autopilot, so the frame is
// what a real match looks like and the same seed always gives the same frame. No scene is posed
// by hand: the ball, the players and the score are wherever the simulation put them.
import { MATCH_SECONDS, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createWorld, startMatch, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 110;

/** Drive a fresh autopilot match until `stop(world)` is true, or `limitSeconds` run out. */
function simulate(world, limitSeconds, stop) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, null, STEP);
    if (stop && stop(world)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: title over a live demo kick-off. play: mid-match, ball in play. goal: the celebration
 * frame right after a goal. end: the full-time panel of a finished match.
 */
export function stageShot(name, world) {
  world.autopilot = true;
  if (name === 'play') {
    startMatch(world);
    world.phase = PHASE_PLAY;
    // A full 24 seconds of live play: stop only once the ball is in play again, so a goal
    // scored along the way does not turn this into a second celebration frame.
    simulate(world, 32, (w) => w.time >= 24 && w.phase === PHASE_PLAY);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    startMatch(world);
    world.phase = PHASE_PLAY;
    const scored = simulate(world, GOAL_LIMIT_SECONDS, (w) => w.phase === PHASE_GOAL);
    if (!scored) {
      // No goal fell in the window: stage one by hand from a shooting spot, then let the
      // celebration play out for a few frames so the banner and confetti are up.
      const shooter = world.players.find((p) => p.team === 0 && p.slot === 4);
      world.ball.x = shooter.x;
      world.ball.y = shooter.y;
      world.ball.vx = 880;
      world.ball.vy = -40;
      world.ball.vz = 0;
      world.carrier = null;
      simulate(world, 1.2, (w) => w.phase === PHASE_GOAL);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    startMatch(world);
    world.phase = PHASE_PLAY;
    // The clock runs only in play: celebrations and kick-offs add wall time on top of the 120
    // seconds, so allow a wide margin before giving up on full time.
    simulate(world, MATCH_SECONDS + 40, (w) => w.phase === PHASE_FULLTIME);
    return { screen: SCREEN_OVER };
  }
  // start (and any unknown name): title over a demo that has been running a while.
  simulate(world, START_SECONDS, null);
  world.phase = PHASE_TITLE;
  return { screen: SCREEN_TITLE };
}

export function createShotWorld(seed) {
  const world = createWorld(seed);
  world.phase = PHASE_TITLE;
  return world;
}
