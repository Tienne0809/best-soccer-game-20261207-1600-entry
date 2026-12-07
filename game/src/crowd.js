// The crowd: a ring of supporters around the pitch who watch the ball, murmur when it nears a
// goal, and erupt when it crosses the line — a wave, raised arms, and confetti over the stands.
// Excitement is a number the match feeds (near-misses, shots, goals); the render reads it.
import { PITCH } from './config.js';

export function createCrowd(random) {
  const dots = [];
  const cols = ['#f5d76e', '#e8e8e8', '#ff9d5c', '#7ec8ff', '#ff7d9c', '#b8f28a', '#d3a6ff'];
  // Ring the pitch: two rows deep on all four sides, skipping the goal mouths' sightlines.
  for (let x = 28; x < 1252; x += 26) {
    for (const y of [26, 52]) dots.push({ x, y, baseY: y, color: random.pick(cols), phase: random.range(0, 6.28), size: random.range(3.4, 5.2) });
    for (const y of [668, 694]) dots.push({ x, y, baseY: y, color: random.pick(cols), phase: random.range(0, 6.28), size: random.range(3.4, 5.2) });
  }
  for (let y = 100; y < 620; y += 26) {
    for (const x of [24, 50]) dots.push({ x, y, baseY: y, color: random.pick(cols), phase: random.range(0, 6.28), size: random.range(3.4, 5.2) });
    for (const x of [1230, 1256]) dots.push({ x, y, baseY: y, color: random.pick(cols), phase: random.range(0, 6.28), size: random.range(3.4, 5.2) });
  }
  return { dots, excitement: 0.25, wave: 0, confetti: [] };
}

/** Feed the crowd: call every step with how close the ball is to a goal (0 far, 1 on the line). */
export function crowdStep(crowd, danger, celebrating, dt) {
  const target = celebrating ? 1 : 0.2 + danger * 0.75;
  crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * (celebrating ? 6 : 1.2));
  if (celebrating) crowd.wave += dt * 3.2;
  for (const piece of crowd.confetti) {
    piece.y += piece.vy * dt;
    piece.x += piece.vx * dt;
    piece.vy += 60 * dt;
    piece.rot += piece.spin * dt;
    piece.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((p) => p.life > 0 && p.y < 730);
}

/** Let the confetti fly over the stands: called once, when a goal is scored. */
export function crowdCelebrate(crowd, random, goalOnRight) {
  crowd.wave = 0.01;
  crowd.excitement = 1;
  const cx = goalOnRight ? PITCH.x + PITCH.width - 120 : PITCH.x + 120;
  const colors = ['#ffd94d', '#ff5c5c', '#5c9dff', '#7dff8a', '#ffffff'];
  for (let i = 0; i < 160; i += 1) {
    crowd.confetti.push({
      x: cx + random.range(-260, 260),
      y: random.range(60, 200),
      vx: random.range(-40, 40),
      vy: random.range(10, 70),
      rot: random.range(0, 6.28),
      spin: random.range(-6, 6),
      color: random.pick(colors),
      life: random.range(1.6, 3.2),
    });
  }
}

/** How high a crowd dot jumps this frame: excitement lifts them, the wave lifts them in turn. */
export function crowdLift(crowd, dot, time) {
  const wave = crowd.wave > 0 ? Math.max(0, Math.sin(dot.x * 0.02 - crowd.wave * 6)) * 9 : 0;
  const bob = Math.sin(time * 2.2 + dot.phase) * 1.6 * crowd.excitement;
  return -(wave + Math.max(0, bob));
}
