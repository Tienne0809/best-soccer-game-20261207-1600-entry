// Passing: pick the teammate a pass should find, lead them with the ball, and track whether it
// arrives. A pass is aimed, not magnetic — it goes where the passer faces (or where the mouse
// points), and the receiver is the teammate best placed to meet it, so shaping a move matters.
import { PHYSICS } from './config.js';
import { launchBall } from './physics.js';

export function createPassState() {
  return { active: false, target: null, fromTeam: -1, fromPlayer: -1, flight: 0 };
}

/** The teammate best placed to receive a pass from `passer` toward direction (dx, dy). */
export function choosePassTarget(players, passer, dx, dy) {
  const mates = players.filter((p) => p.team === passer.team && p !== passer && p.role !== 'keeper');
  if (mates.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const mx = mate.x - passer.x;
    const my = mate.y - passer.y;
    const dist = Math.hypot(mx, my) || 1;
    const along = (mx * dx + my * dy) / dist; // 1 = straight ahead, -1 = behind
    const aheadBonus = along * 120;
    const space = mate.nearestOpponentDist || 60;
    const score = aheadBonus + Math.min(space, 160) - dist * 0.22;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Start a pass from `passer` to `target`, leading the target along their run. */
export function startPass(ball, pass, passer, target) {
  const lead = 0.28;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = Math.min(PHYSICS.passSpeed + dist * 0.55, 860);
  launchBall(ball, tx, ty, speed, false);
  pass.active = true;
  pass.target = target;
  pass.fromTeam = passer.team;
  pass.fromPlayer = passer.index;
  pass.flight = 0;
  return target;
}

/** Start a pass toward a point on the pitch (mouse click): the nearest teammate to the point. */
export function startPointPass(ball, pass, players, passer, point) {
  const mates = players.filter((p) => p.team === passer.team && p !== passer);
  if (mates.length === 0) return null;
  let best = mates[0];
  let bestDist = Infinity;
  for (const mate of mates) {
    const d = Math.hypot(mate.x - point.x, mate.y - point.y);
    if (d < bestDist) {
      bestDist = d;
      best = mate;
    }
  }
  return startPass(ball, pass, passer, best);
}

/** Has the pass reached its target? True when the ball is close and slow enough to trap. */
export function passArrived(ball, pass, dt) {
  if (!pass.active || !pass.target) return false;
  pass.flight += dt;
  const d = Math.hypot(ball.x - pass.target.x, ball.y - pass.target.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  return (d < 30 && speed < 520) || pass.flight > 1.6;
}
