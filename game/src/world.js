// The match: state, rules and the step that advances them. Phases: title (demo behind the menu),
// kickoff (a breath before play), play (the clock runs), goal (celebration, then a new kickoff)
// and fulltime (the match can end: the whistle blows at 0:00 and the result stands). One step is
// 1/60 s of match; the renderer only paints what this module holds.
import {
  BALL_RADIUS,
  FORMATION,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_PAUSE_SECONDS,
  MATCH_SECONDS,
  PHYSICS,
  PITCH,
  PLAYER_NUMBERS,
  PLAYER_RADIUS,
  STEP,
  TEAMS,
} from './config.js';
import { createRandom } from './random.js';
import { createBall, dribbleBall, goalCentre, stepBall } from './physics.js';
import { choosePassTarget, createPassState, passArrived, startPass, startPointPass } from './passing.js';
import { keeperDive, keeperSave, shootAtGoal } from './shooting.js';
import { recoverStamina } from './stamina.js';
import { aiMove, stepPlayer } from './ai.js';
import { createCrowd, crowdCelebrate, crowdStep } from './crowd.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export function createWorld(seed) {
  const random = createRandom(seed);
  const world = {
    random,
    seed,
    players: [],
    ball: createBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2),
    carrier: null,
    pass: createPassState(),
    crowd: createCrowd(random),
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    time: 0, // seconds since the match began (drives crowd bobbing and the demo)
    controlled: 4, // index of the human's player (Redcliff's forward to start)
    kickingTeam: 0,
    lastGoalTeam: -1,
    goalScorer: null,
    stats: { shots: [0, 0], passes: [0, 0], completedPasses: [0, 0], possession: [0, 0] },
    events: [],
    autopilot: false,
    decideTimer: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 5; slot += 1) {
      world.players.push({
        index: world.players.length,
        team,
        slot,
        role: FORMATION[slot].role,
        attacksRight: TEAMS[team].attacksRight,
        number: PLAYER_NUMBERS[slot],
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        faceX: TEAMS[team].attacksRight ? 1 : -1,
        faceY: 0,
        stamina: 100,
        tackleTimer: 0,
        saveTimer: 0,
        nearestOpponent: null,
        nearestOpponentDist: 9999,
      });
    }
  }
  resetPositions(world, 0);
  return world;
}

function formationSpot(team, slot, random) {
  const f = FORMATION[slot];
  const attacksRight = TEAMS[team].attacksRight;
  const x = attacksRight
    ? PITCH.x + PITCH.width * f.x
    : PITCH.x + PITCH.width * (1 - f.x);
  const y = PITCH.y + PITCH.height * f.y + (slot === 4 ? random.range(-8, 8) : 0);
  return { x, y };
}

export function resetPositions(world, kickingTeam) {
  for (const p of world.players) {
    const spot = formationSpot(p.team, p.slot, world.random);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = p.attacksRight ? 1 : -1;
    p.faceY = 0;
    p.tackleTimer = 0;
  }
  world.ball.x = PITCH.x + PITCH.width / 2;
  world.ball.y = PITCH.y + PITCH.height / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.trail = [];
  const kicker = world.players.find((p) => p.team === kickingTeam && p.slot === 4);
  world.carrier = kicker;
  world.pass = createPassState();
  world.kickingTeam = kickingTeam;
  world.controlled = kicker.index;
}

function clockText(world) {
  const s = Math.max(0, Math.ceil(world.clock));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function elapsedText(world) {
  const s = Math.floor(MATCH_SECONDS - world.clock);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function addEvent(world, text) {
  world.events.unshift({ time: elapsedText(world), text });
  if (world.events.length > 4) world.events.pop();
}

function nearestOpponentOf(world, player) {
  let best = null;
  let bestD = Infinity;
  for (const other of world.players) {
    if (other.team === player.team) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  player.nearestOpponent = best;
  player.nearestOpponentDist = bestD;
}

function switchControlToCarrier(world) {
  if (world.carrier && world.carrier.team === 0 && world.carrier.role !== 'keeper') {
    world.controlled = world.carrier.index;
  }
}

function switchControlToNearestDefender(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 0 || p.role === 'keeper') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) world.controlled = best.index;
}

function startMatch(world) {
  world.score = [0, 0];
  world.clock = MATCH_SECONDS;
  world.stats = { shots: [0, 0], passes: [0, 0], completedPasses: [0, 0], possession: [0, 0] };
  world.events = [];
  world.lastGoalTeam = -1;
  world.goalScorer = null;
  world.time = 0;
  resetPositions(world, 0);
  world.phase = PHASE_KICKOFF;
  world.phaseTimer = KICKOFF_PAUSE_SECONDS;
  addEvent(world, 'Kick-off — Redcliff get us going');
}

function scoreGoal(world, team) {
  world.score[team] += 1;
  world.lastGoalTeam = team;
  world.goalScorer = world.ball.lastTouch >= 0 ? world.players[world.ball.lastTouch] : null;
  world.phase = PHASE_GOAL;
  world.phaseTimer = GOAL_CELEBRATION_SECONDS;
  const name = TEAMS[team].name;
  addEvent(world, `GOAL! ${name} ${world.score[0]}-${world.score[1]}`);
  crowdCelebrate(world.crowd, world.random, TEAMS[team].attacksRight);
  // The net catches the ball: park it just inside the goal line, dead.
  const lineX = TEAMS[team].attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  world.ball.x = TEAMS[team].attacksRight ? lineX + 12 : lineX - 12;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.carrier = null;
  world.pass = createPassState();
  if (world.onGoal) world.onGoal(team);
}

function toKickoff(world) {
  const conceding = world.lastGoalTeam === 0 ? 1 : 0;
  resetPositions(world, conceding);
  world.phase = PHASE_KICKOFF;
  world.phaseTimer = KICKOFF_PAUSE_SECONDS;
  if (world.clock <= 0) endMatch(world);
}

function endMatch(world) {
  world.phase = PHASE_FULLTIME;
  world.phaseTimer = 0;
  const [a, b] = world.score;
  const result = a > b ? 'REDCLIFF WIN THE CUP' : b > a ? 'BLUEHARBOR WIN THE CUP' : 'IT ENDS ALL SQUARE';
  addEvent(world, `Full time — ${result}`);
  if (world.onFullTime) world.onFullTime();
}

function aiCarrierDecision(world, carrier, dt) {
  // An AI carrier shoots when close, passes when pressed, dribbles otherwise.
  const goal = goalCentre(carrier.attacksRight);
  const distGoal = Math.hypot(goal.x - carrier.x, goal.y - carrier.y);
  const pressed = carrier.nearestOpponentDist < 52;
  if (distGoal < 330 && world.random.next() < dt * 2.2) {
    shootAtGoal(world.ball, carrier, 0.35 + world.random.next() * 0.5, world.random);
    world.stats.shots[carrier.team] += 1;
    world.carrier = null;
    world.ball.lastTouch = carrier.index;
    if (world.onKick) world.onKick(0.5 + world.random.next() * 0.5);
    return;
  }
  if (pressed && world.random.next() < dt * 3.0) {
    const target = choosePassTarget(world.players, carrier, carrier.faceX, carrier.faceY);
    if (target) {
      startPass(world.ball, world.pass, carrier, target);
      world.stats.passes[carrier.team] += 1;
      world.carrier = null;
      if (world.onKick) world.onKick(0.25);
    }
  }
}

function tryTackle(world, defender, dt) {
  const carrier = world.carrier;
  if (!carrier || carrier.team === defender.team) return;
  if (defender.tackleTimer > 0) return;
  const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
  if (d > PLAYER_RADIUS + BALL_RADIUS + 12) return;
  const chance = PHYSICS.tackleStealPerSecond * dt * (defender.stamina > 40 ? 1 : 0.7);
  if (world.random.next() < chance) {
    world.carrier = defender;
    world.pass = createPassState();
    dribbleBall(world.ball, defender);
    defender.tackleTimer = PHYSICS.tackleCooldownSeconds;
    if (defender.team === 0) switchControlToCarrier(world);
    else if (world.carrier && world.carrier.team === 1) switchControlToNearestDefender(world);
  }
}

function trapLooseBall(world) {
  if (world.carrier || world.pass.active) return;
  if (Math.hypot(world.ball.vx, world.ball.vy) > 420) return; // too hot to trap
  for (const p of world.players) {
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < PLAYER_RADIUS + BALL_RADIUS + 6) {
      world.carrier = p;
      world.ball.lastTouch = p.index;
      dribbleBall(world.ball, p);
      if (p.team === 0) switchControlToCarrier(world);
      else switchControlToNearestDefender(world);
      return;
    }
  }
}

function checkPassInterception(world) {
  if (!world.pass.active) return;
  for (const p of world.players) {
    if (p.team === world.pass.fromTeam) continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < 24 && Math.hypot(world.ball.vx, world.ball.vy) < 700) {
      world.carrier = p;
      world.ball.lastTouch = p.index;
      world.pass = createPassState();
      dribbleBall(world.ball, p);
      addEvent(world, `${TEAMS[p.team].name} cut the pass out`);
      if (p.team === 0) switchControlToCarrier(world);
      else switchControlToNearestDefender(world);
      return;
    }
  }
}

function finishPass(world) {
  if (!world.pass.active) return;
  if (passArrived(world.ball, world.pass, STEP)) {
    const target = world.pass.target;
    world.stats.completedPasses[world.pass.fromTeam] += 1;
    world.carrier = target;
    world.ball.lastTouch = target.index;
    world.pass = createPassState();
    dribbleBall(world.ball, target);
    if (target.team === 0) switchControlToCarrier(world);
    else switchControlToNearestDefender(world);
  }
}

/** One fixed step of the match. `input` is the human's frame input, or null in autopilot. */
export function stepWorld(world, input, dt) {
  world.time += dt;
  const ball = world.ball;

  if (world.phase === PHASE_FULLTIME) {
    crowdStep(world.crowd, 0, false, dt);
    return;
  }
  if (world.phase === PHASE_TITLE) {
    // Demo behind the menu: both teams autopilot, no clock, no score.
    stepPlay(world, null, dt, true);
    crowdStep(world.crowd, 0.3, false, dt);
    return;
  }
  if (world.phase === PHASE_GOAL) {
    world.phaseTimer -= dt;
    crowdStep(world.crowd, 0, true, dt);
    stepBall(ball, dt);
    if (world.phaseTimer <= 0) toKickoff(world);
    return;
  }
  if (world.phase === PHASE_KICKOFF) {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) world.phase = PHASE_PLAY;
    return;
  }

  // PHASE_PLAY
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    endMatch(world);
    return;
  }
  stepPlay(world, input, dt, false);
  const danger = goalDanger(world);
  crowdStep(world.crowd, danger, false, dt);
}

function goalDanger(world) {
  const ball = world.ball;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const d = Math.min(Math.abs(ball.x - left), Math.abs(ball.x - right));
  const speed = Math.hypot(ball.vx, ball.vy);
  return Math.max(0, 1 - d / 420) * (speed > 200 ? 1 : 0.6);
}

function stepPlay(world, input, dt, demo) {
  const ball = world.ball;
  for (const p of world.players) nearestOpponentOf(world, p);

  // Possession clock.
  if (world.carrier) world.stats.possession[world.carrier.team] += dt;

  // --- human input (skipped in autopilot/demo) ---
  const human = world.players[world.controlled];
  let humanMove = { x: 0, y: 0, sprint: false };
  if (input && !world.autopilot && world.phase === PHASE_PLAY) {
    humanMove = input.move;
    const click = input.clickPass;
    if (click && world.carrier === human) {
      startPointPass(ball, world.pass, world.players, human, click);
      world.stats.passes[0] += 1;
      world.carrier = null;
      if (world.onKick) world.onKick(0.25);
    }
    if (input.actions.pass && world.carrier === human) {
      const target = choosePassTarget(world.players, human, human.faceX, human.faceY);
      if (target) {
        startPass(ball, world.pass, human, target);
        world.stats.passes[0] += 1;
        world.carrier = null;
        if (world.onKick) world.onKick(0.25);
      }
    }
    if (input.actions.shoot && world.carrier === human) {
      shootAtGoal(ball, human, 0.3 + input.shootCharge * 0.7, world.random);
      world.stats.shots[0] += 1;
      world.carrier = null;
      ball.lastTouch = human.index;
      if (world.onKick) world.onKick(0.4 + input.shootCharge * 0.6);
    }
  }

  // --- move every player ---
  const presser = {};
  for (let team = 0; team < 2; team += 1) {
    if (!world.carrier) break;
    if (world.carrier.team === team) continue;
    let best = null;
    let bestD = Infinity;
    for (const p of world.players) {
      if (p.team !== team || p.role === 'keeper') continue;
      const d = Math.hypot(p.x - world.carrier.x, p.y - world.carrier.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) presser[team] = best.index;
  }
  for (const p of world.players) {
    const isHuman = input && !world.autopilot && p.index === world.controlled && world.phase === PHASE_PLAY;
    let move;
    if (isHuman) move = humanMove;
    else if (p.role === 'keeper') move = aiMove(p, ball, world.carrier, false, dt);
    else move = aiMove(p, ball, world.carrier, presser[p.team] === p.index, dt);
    stepPlayer(p, move, dt);
    if (!isHuman || !move.sprint) recoverStamina(p, dt);
    if (p.tackleTimer > 0) p.tackleTimer -= dt;
  }

  // --- AI carrier decisions (both teams in autopilot/demo; away team always) ---
  if (world.carrier) {
    const c = world.carrier;
    const humanCarrier = input && !world.autopilot && c.index === world.controlled;
    if (!humanCarrier) aiCarrierDecision(world, c, dt);
  }

  // --- keeper dive + save (one save a second at most: a smothered ball is not smothered twice) ---
  for (const p of world.players) {
    if (p.role !== 'keeper') continue;
    if (p.saveTimer > 0) p.saveTimer -= dt;
    keeperDive(p, ball, dt);
    if (p.saveTimer <= 0 && !world.carrier && keeperSave(p, ball)) {
      const away = p.attacksRight ? -1 : 1;
      ball.vx = away * (260 + world.random.next() * 200);
      ball.vy = (world.random.next() - 0.5) * 420;
      ball.vz = 0;
      p.saveTimer = 1.0;
      addEvent(world, `${TEAMS[p.team].name} keeper smothers it`);
      if (world.onSave) world.onSave();
    }
  }

  // --- tackles ---
  for (const p of world.players) {
    if (world.carrier && p.team !== world.carrier.team) tryTackle(world, p, dt);
  }

  // --- the ball ---
  if (world.carrier) {
    dribbleBall(ball, world.carrier);
  } else {
    checkPassInterception(world);
    finishPass(world);
    const result = stepBall(ball, dt);
    if (result === 'goal-left' || result === 'goal-right') {
      if (demo) {
        // Title demo: a goal is just a reset, never a score.
        resetPositions(world, result === 'goal-right' ? 1 : 0);
        return;
      }
      const scoringTeam = result === 'goal-right' ? 0 : 1;
      scoreGoal(world, scoringTeam);
      return;
    }
    if (result === 'bounce' && world.onBounce) world.onBounce();
    trapLooseBall(world);
  }
}

export { clockText, elapsedText, startMatch };
export { STEP };
