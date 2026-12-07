// Team AI: every player who is not the human's runs a role. Teammates hold a formation that
// shifts with the ball and make runs ahead of it; opponents press the ball carrier, mark the
// nearest threat, and drop back when beaten. The keeper shadows the ball line. The same code
// drives both teams in autopilot (screenshot staging and the title-screen demo), so what the
// screenshots show is what the game really does.
import { FORMATION, GOAL_MOUTH, PHYSICS, PITCH } from './config.js';
import { topSpeed } from './stamina.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** Where a player stands when their team has the ball: formation shifted toward the attack. */
export function attackingSpot(player, ball) {
  const slot = FORMATION[player.slot];
  const sign = player.attacksRight ? 1 : -1;
  const baseX = player.attacksRight
    ? PITCH.x + PITCH.width * (1 - slot.x)
    : PITCH.x + PITCH.width * slot.x;
  const push = sign * (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
  const x = clamp(baseX + push + sign * 40, PITCH.x + 30, PITCH.x + PITCH.width - 30);
  // A lane of their own: the midfielder and the forward share the centre line in formation,
  // so each takes a side of it and they never stack on one spot.
  const lane = (player.slot - 2) * 26;
  const y = PITCH.y + PITCH.height * slot.y + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.25 + lane;
  return { x, y: clamp(y, PITCH.y + 30, PITCH.y + PITCH.height - 30) };
}

/** Where a player stands when the other team has the ball: goal-side, between ball and goal. */
export function defendingSpot(player, ball) {
  const slot = FORMATION[player.slot];
  const ownGoalX = player.attacksRight ? PITCH.x : PITCH.x + PITCH.width;
  const t = 0.35 + slot.x * 0.4; // defenders stay nearer their goal
  const x = ownGoalX + (ball.x - ownGoalX) * t;
  const lane = (player.slot - 2) * 26;
  const y = PITCH.y + PITCH.height * slot.y + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.2 + lane;
  return { x: clamp(x, PITCH.x + 30, PITCH.x + PITCH.width - 30), y: clamp(y, PITCH.y + 30, PITCH.y + PITCH.height - 30) };
}

/** The keeper's spot: on the line, sliding with the ball, a step out when the ball is close. */
export function keeperSpot(keeper, ball) {
  const goalX = keeper.attacksRight ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
  const cy = PITCH.y + PITCH.height / 2;
  const ballDist = Math.abs(ball.x - goalX);
  const out = ballDist < 320 ? 26 : 8;
  const x = keeper.attacksRight ? goalX + out : goalX - out;
  const y = clamp(cy + (ball.y - cy) * 0.42, cy - GOAL_MOUTH / 2 - 10, cy + GOAL_MOUTH / 2 + 10);
  return { x, y };
}

/**
 * One AI step for a non-human player. Returns the movement vector {x, y, sprint}.
 * `hasBall` is the ball's carrier (or null); `presser` marks the one opponent who hunts the ball.
 */
export function aiMove(player, ball, hasBall, isPresser, dt) {
  const myTeamHasBall = hasBall && hasBall.team === player.team;
  const iHaveBall = hasBall === player;
  if (iHaveBall) {
    // The carrier dribbles toward the goal they attack, veering away from the nearest opponent.
    const goalX = player.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
    const cy = PITCH.y + PITCH.height / 2;
    let dx = goalX - player.x;
    let dy = (cy - player.y) * 0.4;
    const foe = player.nearestOpponent;
    if (foe) {
      const away = Math.hypot(player.x - foe.x, player.y - foe.y) || 1;
      dx += ((player.x - foe.x) / away) * 0.7;
      dy += ((player.y - foe.y) / away) * 0.7;
    }
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len, sprint: false };
  }
  if (player.role === 'keeper') {
    const spot = keeperSpot(player, ball);
    return moveToward(player, spot.x, spot.y, false);
  }
  if (isPresser && hasBall) {
    // Pressing: hunt the carrier, cut the lane to their goal, sprint when close.
    const dx = hasBall.x - player.x;
    const dy = hasBall.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const dist = len;
    return { x: dx / len, y: dy / len, sprint: dist < 190 && player.stamina > 30 };
  }
  const spot = myTeamHasBall ? attackingSpot(player, ball) : defendingSpot(player, ball);
  return moveToward(player, spot.x, spot.y, false);
}

export function moveToward(player, tx, ty, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { x: 0, y: 0, sprint: false };
  return { x: dx / len, y: dy / len, sprint };
}

/** Apply a movement vector to a player: accelerate, cap at top speed, integrate, clamp to pitch. */
export function stepPlayer(player, move, dt) {
  const speed = topSpeed(player, move.sprint);
  if (move.sprint && (move.x !== 0 || move.y !== 0)) {
    player.stamina = Math.max(0, player.stamina - 26 * dt);
  }
  player.vx += move.x * PHYSICS.acceleration * dt;
  player.vy += move.y * PHYSICS.acceleration * dt;
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }
  if (move.x === 0 && move.y === 0) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x + 14, PITCH.x + PITCH.width - 14);
  player.y = clamp(player.y, PITCH.y + 14, PITCH.y + PITCH.height - 14);
  if (Math.hypot(player.vx, player.vy) > 20) {
    player.faceX = player.vx / Math.hypot(player.vx, player.vy);
    player.faceY = player.vy / Math.hypot(player.vx, player.vy);
  }
}
