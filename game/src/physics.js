// Ball physics: the ball is a free body with velocity, friction and a height (z) above the pitch.
// A shot rises: z climbs and falls over the flight, so a rising shot reads as rising on screen
// (the ball draws above its shadow by z). Boards bounce the ball back in play everywhere except
// inside a goal mouth, where crossing the line is a goal.
import { BALL_RADIUS, CROSSBAR_Z, GOAL_DEPTH, GOAL_MOUTH, PHYSICS, PITCH } from './config.js';

export function createBall(x, y) {
  return { x, y, z: 0, vz: 0, vx: 0, vy: 0, lastTouch: -1, trail: [] };
}

function goalMouthY() {
  const cy = PITCH.y + PITCH.height / 2;
  return { top: cy - GOAL_MOUTH / 2, bottom: cy + GOAL_MOUTH / 2 };
}

export function ballInMouth(ball) {
  const m = goalMouthY();
  return ball.y > m.top && ball.y < m.bottom;
}

/**
 * Advance the ball one step. Returns 'goal-left' / 'goal-right' when it crosses a goal line
 * inside the mouth and under the crossbar, 'bounce' when it hits a board, else null.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const fall = Math.max(0, 1 - PHYSICS.ballFriction * dt);
    ball.vx *= fall;
    ball.vy *= fall;
    if (Math.hypot(ball.vx, ball.vy) < 4) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  // Height arc: a shot climbs, then gravity pulls it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 340 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 7) ball.trail.pop();

  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const mouth = ballInMouth(ball);
  if (ball.x - BALL_RADIUS < left) {
    if (mouth && ball.z < CROSSBAR_Z) return 'goal-left';
    ball.x = left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.82;
    return 'bounce';
  }
  if (ball.x + BALL_RADIUS > right) {
    if (mouth && ball.z < CROSSBAR_Z) return 'goal-right';
    ball.x = right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.82;
    return 'bounce';
  }
  if (ball.y - BALL_RADIUS < top) {
    ball.y = top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.82;
    return 'bounce';
  }
  if (ball.y + BALL_RADIUS > bottom) {
    ball.y = bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.82;
    return 'bounce';
  }
  return null;
}

/** Launch the ball toward (tx, ty) at `speed`, with a rising arc when `lift` is set. */
export function launchBall(ball, tx, ty, speed, lift) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift ? lift * 260 : 0;
  ball.z = 0;
}

/** The ball hugs its carrier while dribbling: it sits ahead of the carrier's facing. */
export function dribbleBall(ball, carrier) {
  const fx = carrier.faceX;
  const fy = carrier.faceY;
  ball.x = carrier.x + fx * PHYSICS.dribbleOffset;
  ball.y = carrier.y + fy * PHYSICS.dribbleOffset;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

export function goalCentre(teamAttacksRight) {
  const cy = PITCH.y + PITCH.height / 2;
  return teamAttacksRight
    ? { x: PITCH.x + PITCH.width + GOAL_DEPTH, y: cy }
    : { x: PITCH.x - GOAL_DEPTH, y: cy };
}
