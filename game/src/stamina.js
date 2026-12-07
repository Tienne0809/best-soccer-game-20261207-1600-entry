// Stamina: sprinting spends it, everything else recovers it. Under the tired line a player runs
// slower and shoots weaker, so sprinting everywhere is a bad plan and a late sprint is a weapon.
import { PHYSICS, STAMINA } from './config.js';

export function createStamina() {
  return STAMINA.max;
}

export function sprintCost(dt) {
  return STAMINA.sprintDrainPerSecond * dt;
}

export function recoverStamina(player, dt) {
  player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.recoverPerSecond * dt);
}

export function isTired(player) {
  return player.stamina < STAMINA.tiredBelow;
}

/** Top speed for this player right now: sprinting, tired, or plain running. */
export function topSpeed(player, sprinting) {
  if (isTired(player)) return PHYSICS.tiredSpeed;
  if (sprinting && player.stamina > 0) return PHYSICS.sprintSpeed;
  return PHYSICS.walkSpeed;
}
