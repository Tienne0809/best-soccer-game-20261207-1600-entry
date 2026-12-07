// Shooting: a shot is aimed at the goal you attack, with power from how long F/X was held.
// Power lifts the ball — a charged shot rises over the keeper — and tired legs shoot weaker.
// The keeper gets a dive: a well-placed shot beats them, a straight one does not.
import { GOAL_MOUTH, PHYSICS, PITCH, STAMINA } from './config.js';
import { launchBall } from './physics.js';

export function shootAtGoal(ball, shooter, charge, random) {
  const goalX = shooter.teamAttacksRight ? PITCH.x + PITCH.width + 10 : PITCH.x - 10;
  const cy = PITCH.y + PITCH.height / 2;
  // Aim: charge picks a corner; a tired shooter sprays it wider.
  const corner = random.next() < 0.5 ? -1 : 1;
  const aimY = cy + corner * (GOAL_MOUTH / 2 - 18) * (0.55 + charge * 0.45);
  const wobble = (1 - shooter.stamina / STAMINA.max) * 26;
  const targetY = aimY + random.range(-wobble, wobble);
  const tired = shooter.stamina < STAMINA.tiredBelow ? 0.82 : 1;
  const speed = (PHYSICS.shotMinSpeed + (PHYSICS.shotMaxSpeed - PHYSICS.shotMinSpeed) * charge) * tired;
  launchBall(ball, goalX, targetY, speed, 0.35 + charge * 0.65);
  shooter.stamina = Math.max(0, shooter.stamina - STAMINA.shotCost);
  return { speed, targetY };
}

/** The keeper's dive: move toward where the ball will cross the goal line, if it can get there. */
export function keeperDive(keeper, ball, dt) {
  const goalX = keeper.attacksRight ? PITCH.x : PITCH.x + PITCH.width;
  const movingToward = keeper.attacksRight ? ball.vx < -40 : ball.vx > 40;
  if (!movingToward || Math.hypot(ball.vx, ball.vy) < 200) return;
  const distX = Math.abs(ball.x - goalX);
  const vx = Math.abs(ball.vx) || 1;
  const timeToLine = distX / vx;
  if (timeToLine > 0.55) return; // too far out to commit
  const predictedY = ball.y + ball.vy * timeToLine;
  const cy = PITCH.y + PITCH.height / 2;
  if (Math.abs(predictedY - cy) > GOAL_MOUTH / 2 + 30) return; // not on target
  const dy = predictedY - keeper.y;
  const step = Math.sign(dy) * Math.min(Math.abs(dy), PHYSICS.keeperDiveSpeed * dt);
  keeper.y += step;
  keeper.x += (goalX - keeper.x) * 0.02;
}

/** Did the keeper smother this shot? A save when the ball is close, low and slow enough. */
export function keeperSave(keeper, ball) {
  const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  return d < PHYSICS.keeperReach && ball.z < 30 && speed < 780;
}
