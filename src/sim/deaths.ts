import { grieve, type GriefTable } from './grief';
import { addStack, fullName, maxStress, maxTrauma, type Human } from './humans';
import { addLog } from './log';
import { whereabouts } from './missions';
import { calmAtClinic } from './needs';
import type { GameState } from './state';

/**
 * Deaths. A survivor dies when their health, hunger or thirst reaches 0, or
 * their stress or trauma reaches its maximum. Their items are left where
 * they died (the location they were at, or the base), and they're recorded
 * in GameState.fallen.
 */

export interface FallenSurvivor {
  name: string;
  /** GameState.turnsElapsed when they died. */
  turn: number;
  cause: string;
  /** Name of the place they died. */
  place: string;
  /** How many turns they lasted in the group, from joining to dying (see turnsSurvived). */
  survivedTurns: number;
}

/** How many turns a survivor has been with the group at turn `now`. */
export function turnsSurvived(human: Pick<Human, 'joinedAtTurn'>, now: number): number {
  return Math.max(0, now - human.joinedAtTurn);
}

/** Why a survivor is dead, or null if they're alive. */
export function causeOfDeath(human: Human): string | null {
  const { health, hunger, thirst, stress, trauma } = human.stats;
  if (health <= 0) return 'Died of their wounds';
  if (hunger <= 0) return 'Starved';
  if (thirst <= 0) return 'Died of thirst';
  if (stress >= maxStress(human)) return 'Broke under the stress';
  if (trauma >= maxTrauma(human)) return 'Overcome by trauma';
  return null;
}

/**
 * Turn phase: removes everyone who has died. Their items go into the
 * inventory of where they were (a location, or the base); they're taken off
 * missions, constructions and everyone's relationships. Those close to them
 * grieve (grief.ts). Everyone dead is found first, so grief that pushes
 * someone over their limit kills them at the next check, not now. A Clinic
 * can first save those only stress would kill (calmAtClinic).
 */
export function removeDead(draft: GameState): void {
  calmAtClinic(draft);
  const dead = draft.humans.filter((h) => causeOfDeath(h) !== null);
  for (const human of dead) {
    const cause = causeOfDeath(human) ?? 'Died';
    removeSurvivor(draft, human, cause, (name, place) => `${name} has died at ${place}. ${cause}.`);
  }
}

/**
 * Takes a survivor out of the game for good: their items stay where they
 * were (the location, or base storage), they join `fallen` with `cause`, and
 * `message` is logged (in `danger`). They're taken off missions, jobs and
 * everyone's relationships. Those close to them grieve first, by `grief`
 * (grief.ts; GRIEF_RULES.loss unless given). Used for the dead (removeDead),
 * the exiled and the put down (see src/sim/infection).
 */
export function removeSurvivor(
  draft: GameState,
  human: Human,
  cause: string,
  message: (name: string, place: string) => string,
  grief?: GriefTable,
): void {
  grieve(draft, human, grief);

  const where = whereabouts(draft, [], human.id);
  const location =
    where.type === 'mission' ? draft.locations.find((l) => l.id === where.location.id) : undefined;

  // Their belongings stay where they fell.
  for (const stack of human.inventory) {
    if (location) location.hidden.items = addStack(location.hidden.items, stack);
    else draft.baseInventory = addStack(draft.baseInventory, stack);
  }

  const name = fullName(human);
  const place = location?.name ?? draft.base.name;
  draft.fallen.push({
    name,
    turn: draft.turnsElapsed,
    cause,
    place,
    survivedTurns: turnsSurvived(human, draft.turnsElapsed),
  });
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'danger',
    message: message(name, place),
    ...(location ? { locationId: location.id } : {}),
  });

  // Take them out of everything else.
  draft.humans = draft.humans.filter((h) => h.id !== human.id);
  for (const mission of draft.missions) {
    mission.humanIds = mission.humanIds.filter((id) => id !== human.id);
  }
  draft.missions = draft.missions.filter((m) => m.humanIds.length > 0);
  for (const c of draft.base.construction) if (c.builderId === human.id) c.builderId = null;
  if (draft.base.traineeId === human.id) draft.base.traineeId = null;
  if (draft.base.crafting?.crafterId === human.id) draft.base.crafting.crafterId = null;
  for (const other of draft.humans) {
    other.info.relationships = Object.fromEntries(
      Object.entries(other.info.relationships).filter(([id]) => id !== human.id),
    );
  }
}
