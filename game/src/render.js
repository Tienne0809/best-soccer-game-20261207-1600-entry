// The renderer: everything the eye sees is painted here from the world state — the striped pitch
// with its marked areas, the goals and nets, two readable kits, the ball with its shadow and
// trail, the crowd, and the scoreboard and clock. It also paints the title, pause and full-time
// screens, so the screenshots are the game itself, never a mock-up.
import { BALL_RADIUS, CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER_RADIUS, TEAMS } from './config.js';
import { crowdLift } from './crowd.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY, PHASE_TITLE, clockText, elapsedText } from './world.js';

export const SCREEN_TITLE = PHASE_TITLE;
export const SCREEN_PLAY = PHASE_PLAY;
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = PHASE_FULLTIME;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawStands(world) {
    ctx.fillStyle = '#101623';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Floodlight glow over the pitch.
    const glow = ctx.createRadialGradient(640, 360, 80, 640, 360, 720);
    glow.addColorStop(0, 'rgba(255,244,200,0.10)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // The crowd, a dot each, bobbing with the excitement of the match.
    for (const dot of world.crowd.dots) {
      const lift = crowdLift(world.crowd, dot, world.time);
      ctx.fillStyle = dot.color;
      ctx.globalAlpha = 0.55 + world.crowd.excitement * 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.baseY + lift, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Confetti over the stands after a goal.
    for (const piece of world.crowd.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rot);
      ctx.fillStyle = piece.color;
      ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawPitch() {
    const { x, y, width: w, height: h } = PITCH;
    // Mowing stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
      ctx.fillRect(x + (w / 12) * i, y, w / 12 + 1, h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? x : x + w - 158, y + h / 2 - 132, 158, 264);
      ctx.strokeRect(side === 0 ? x : x + w - 62, y + h / 2 - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(gx + dir * 108, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 158, y + h / 2, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [x, y, 0, Math.PI / 2],
      [x + w, y, Math.PI / 2, Math.PI],
      [x, y + h, -Math.PI / 2, 0],
      [x + w, y + h, Math.PI, Math.PI * 1.5],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const out = side === 0 ? -GOAL_DEPTH : GOAL_DEPTH;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + out), cy - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + (out / 4) * i, cy - GOAL_MOUTH / 2);
        ctx.lineTo(gx + (out / 4) * i, cy + GOAL_MOUTH / 2);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(Math.min(gx, gx + out), cy - GOAL_MOUTH / 2 + (GOAL_MOUTH / 6) * i);
        ctx.lineTo(Math.max(gx, gx + out), cy - GOAL_MOUTH / 2 + (GOAL_MOUTH / 6) * i);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, cy - GOAL_MOUTH / 2 - 4, 6, 8);
      ctx.fillRect(gx - 3, cy + GOAL_MOUTH / 2 - 4, 6, 8);
      ctx.fillRect(gx - 3, cy - GOAL_MOUTH / 2 - 4, 6, GOAL_MOUTH + 8);
    }
  }

  function drawPlayer(p, controlled, isHumanTeam) {
    const team = TEAMS[p.team];
    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, PLAYER_RADIUS * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring for the human's player.
    if (controlled) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER_RADIUS - 6);
      ctx.lineTo(p.x + 7, p.y - PLAYER_RADIUS - 6);
      ctx.closePath();
      ctx.fill();
    }
    // Kit: shirt circle, darker ring, number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_RADIUS - 2), p.y + p.faceY * (PLAYER_RADIUS - 2));
    ctx.stroke();
    // Number.
    ctx.fillStyle = team.numberColor;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Tired players get a grey puff above them.
    if (p.stamina < 25) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('…', p.x, p.y - PLAYER_RADIUS - 12);
    }
  }

  function drawBall(ball) {
    // Trail: the ball reads at speed.
    for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
      const t = ball.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.16 * (1 - i / ball.trail.length)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z, BALL_RADIUS * (1 - i * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow stays on the grass; the ball lifts above it by its height.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 3, BALL_RADIUS + 2 - Math.min(4, ball.z * 0.08), (BALL_RADIUS + 2) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(ball.x - 2, by - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 3, by + 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(world) {
    const cx = CANVAS_WIDTH / 2;
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    roundRect(ctx, cx - 250, 6, 500, 52, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillText('REDCLIFF', cx - 78, 32);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText('BLUEHARBOR', cx + 78, 32);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${world.score[0]} — ${world.score[1]}`, cx, 32);
    // Clock under the score, with a thin match-progress bar.
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(world.phase === PHASE_FULLTIME ? 'FULL TIME' : clockText(world), cx, 52 - 4);
    const played = 1 - world.clock / MATCH_SECONDS;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(cx - 250, 56, 500, 2);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(cx - 250, 56, 500 * Math.max(0, Math.min(1, played)), 2);
  }

  function drawHud(world, screen, shootCharge) {
    drawScoreboard(world);
    // Events ticker, bottom-left.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let ty = CANVAS_HEIGHT - 64;
    for (const ev of world.events.slice(0, 3)) {
      ctx.fillStyle = 'rgba(8,12,20,0.72)';
      const w = ctx.measureText(`${ev.time}  ${ev.text}`).width + 86;
      roundRect(ctx, 12, ty - 15, Math.min(560, w), 20, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '13px sans-serif';
      ctx.fillText(`${ev.time}  ${ev.text}`, 20, ty);
      ty += 22;
    }
    // Controls hint, bottom-right.
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    roundRect(ctx, CANVAS_WIDTH - 348, CANVAS_HEIGHT - 30, 336, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#e8ecf4';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Move WASD/←↑↓→ · Pass SPACE/click · Shoot F (hold) · Sprint SHIFT · Pause P', CANVAS_WIDTH - 20, CANVAS_HEIGHT - 14);
    // Stamina bar of the human's player + shot charge.
    const human = world.players[world.controlled];
    if (human && screen === SCREEN_PLAY) {
      const bx = CANVAS_WIDTH - 348;
      const by = CANVAS_HEIGHT - 58;
      ctx.fillStyle = 'rgba(8,12,20,0.72)';
      roundRect(ctx, bx, by, 336, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`#${human.number} STAMINA`, bx + 10, by + 14);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(bx + 96, by + 6, 150, 8);
      ctx.fillStyle = human.stamina < 25 ? '#ff5c5c' : '#7dff8a';
      ctx.fillRect(bx + 96, by + 6, 150 * (human.stamina / 100), 8);
      if (shootCharge > 0) {
        ctx.fillStyle = '#ffd94d';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('SHOT ' + '▮'.repeat(Math.ceil(shootCharge * 5)), bx + 258, by + 14);
      }
    }
  }

  function drawGoalBanner(world) {
    const team = TEAMS[world.lastGoalTeam];
    ctx.fillStyle = 'rgba(8,12,20,0.55)';
    ctx.fillRect(0, 250, CANVAS_WIDTH, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('GOAL!', CANVAS_WIDTH / 2, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${team.fullName}  ·  ${world.score[0]} — ${world.score[1]}`, CANVAS_WIDTH / 2, 368);
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(8,12,20,0.62)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('A TWO-MINUTE CUP FINAL', CANVAS_WIDTH / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 92px sans-serif';
    ctx.fillText('TWO-MINUTE CUP', CANVAS_WIDTH / 2, 258);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillText('REDCLIFF ROVERS', CANVAS_WIDTH / 2 - 190, 312);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('vs', CANVAS_WIDTH / 2, 312);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText('BLUEHARBOR CITY', CANVAS_WIDTH / 2 + 190, 312);
    ctx.fillStyle = '#e8ecf4';
    ctx.font = '19px sans-serif';
    ctx.fillText('A complete match — pitch, two goals, two teams, ball, scoreboard and clock.', CANVAS_WIDTH / 2, 356);
    ctx.fillText('Pass, press, sprint and shoot. First to the final whistle wins the cup.', CANVAS_WIDTH / 2, 384);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS_WIDTH / 2, 448);
    ctx.fillStyle = '#c9d2e0';
    ctx.font = '17px sans-serif';
    ctx.fillText('Move WASD / arrows · Pass SPACE or click the pitch · Shoot F (hold to charge)', CANVAS_WIDTH / 2, 500);
    ctx.fillText('Sprint SHIFT (drains stamina) · Pause P · A full match lasts 2 minutes', CANVAS_WIDTH / 2, 528);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,20,0.66)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PAUSED', CANVAS_WIDTH / 2, 350);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#c9d2e0';
    ctx.fillText('Press P to carry on', CANVAS_WIDTH / 2, 396);
  }

  function drawFullTime(world) {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const [a, b] = world.score;
    const result = a > b ? 'REDCLIFF WIN THE CUP' : b > a ? 'BLUEHARBOR WIN THE CUP' : 'IT ENDS ALL SQUARE';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(result, CANVAS_WIDTH / 2, 258);
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(`REDCLIFF ${a} — ${b} BLUEHARBOR`, CANVAS_WIDTH / 2, 322);
    const s = world.stats;
    const possTotal = Math.max(1, s.possession[0] + s.possession[1]);
    const possA = Math.round((s.possession[0] / possTotal) * 100);
    ctx.font = '21px sans-serif';
    ctx.fillStyle = '#e8ecf4';
    ctx.fillText(`Shots  ${s.shots[0]} — ${s.shots[1]}      Passes completed  ${s.completedPasses[0]} — ${s.completedPasses[1]}`, CANVAS_WIDTH / 2, 388);
    ctx.fillText(`Possession  ${possA}% — ${100 - possA}%`, CANVAS_WIDTH / 2, 422);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Press R for a rematch', CANVAS_WIDTH / 2, 486);
  }

  function draw(world, screen, best, shootCharge) {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawStands(world);
    drawPitch();
    drawGoals();
    // Ball under players when it is loose, over them when carried — always on top here, it reads.
    for (const p of world.players) {
      drawPlayer(p, p.index === world.controlled && screen === SCREEN_PLAY, p.team === 0);
    }
    drawBall(world.ball);
    if (screen === SCREEN_TITLE) drawTitle(world);
    else if (world.phase === PHASE_GOAL) drawGoalBanner(world);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (world.phase === PHASE_FULLTIME) drawFullTime(world);
    drawHud(world, screen, shootCharge || 0);
  }

  return { draw };
}
