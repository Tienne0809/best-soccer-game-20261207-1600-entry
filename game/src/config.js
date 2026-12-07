// Two-Minute Cup — every number that shapes the game lives here, so tuning is one file.
// A 2-minute street-soccer cup final: 5-a-side, boards keep the ball in play, first whistle to
// full time in 120 seconds. Redcliff Rovers attack left-to-right; Blueharbor City the other way.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits inside the stands: the crowd ring lives in the margin around it.
export const PITCH = { x: 96, y: 84, width: 1088, height: 552 };
export const GOAL_MOUTH = 150; // height of each goal mouth, centred on the pitch
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line
export const CROSSBAR_Z = 26; // a shot must be under this height to count when it crosses

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 2.2;
export const KICKOFF_PAUSE_SECONDS = 0.9;

export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 7;
export const STEP = 1 / 60;

export const TEAMS = [
  {
    id: 0,
    name: 'REDCLIFF',
    fullName: 'Redcliff Rovers',
    shirt: '#d8352a',
    shirtDark: '#8f1d15',
    shorts: '#ffffff',
    socks: '#d8352a',
    attacksRight: true,
    numberColor: '#ffffff',
  },
  {
    id: 1,
    name: 'BLUEHARBOR',
    fullName: 'Blueharbor City',
    shirt: '#2563eb',
    shirtDark: '#173a8a',
    shorts: '#ffffff',
    socks: '#2563eb',
    attacksRight: false,
    numberColor: '#ffffff',
  },
];

// 5-a-side formation, in pitch fractions from the team's own goal (x) and centre (y).
// Roles: 0 goalkeeper, 1-2 defenders, 3 midfielder, 4 forward.
export const FORMATION = [
  { x: 0.045, y: 0.5, role: 'keeper' },
  { x: 0.24, y: 0.28, role: 'defender' },
  { x: 0.24, y: 0.72, role: 'defender' },
  { x: 0.46, y: 0.5, role: 'midfielder' },
  { x: 0.66, y: 0.5, role: 'forward' },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];

export const PHYSICS = {
  walkSpeed: 235,
  sprintSpeed: 325,
  tiredSpeed: 185,
  acceleration: 2400,
  ballFriction: 0.55, // ball speed falls by this fraction per second
  ballMaxSpeed: 980,
  passSpeed: 640,
  shotMinSpeed: 560,
  shotMaxSpeed: 940,
  dribbleOffset: 20, // ball sits this far ahead of its carrier
  tackleCooldownSeconds: 0.9,
  tackleStealPerSecond: 1.6,
  keeperReach: 74,
  keeperDiveSpeed: 420,
};

export const STAMINA = {
  max: 100,
  sprintDrainPerSecond: 26,
  recoverPerSecond: 13,
  tiredBelow: 25, // under this, speed and shot power drop
  passCost: 2,
  shotCost: 6,
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['Space'],
  shoot: ['KeyF', 'KeyX'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
  restart: ['KeyR'],
};
