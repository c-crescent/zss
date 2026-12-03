import { LOCATION_RULES } from '@/content';
import type { GameState } from '../state';
import { getClock, TURNS_PER_DAY } from '../time';
import { unavailableUniques } from '../uniques';
import { takenNames } from './daily';
import { generateReplacement, isEmpty } from './generate';
import type { Location, LocationId } from './location';
import { generateSpecialLocation } from './special';

/**
 * How locations come and go. Each has its own timer: one nobody has gone
 * to, been at or come back from for LOCATION_RULES.refreshAfterDays is
 * replaced by a new one, and an empty one (no items, no survivor) is
 * replaced as soon as the last group from it is home. A location with a
 * mission (going, there or coming back) never goes. A normal location's
 * replacement keeps the map holding one of every distance and every horde
 * size (see generateReplacement); a special one just goes. Specials still
 * turn up at the start of a week (special.ts).
 */

/** Turns a location lasts untouched before it's replaced. */
export const REFRESH_TURNS = LOCATION_RULES.refreshAfterDays * TURNS_PER_DAY;

/** Whether any mission is going to, at or coming back from the location. */
function hasMission(state: Pick<GameState, 'missions'>, locationId: LocationId): boolean {
  return state.missions.some((m) => m.locationId === locationId);
}

/**
 * Turns left before the location is replaced for being untouched, or null
 * while a mission is going to, at or coming back from it (the timer waits).
 */
export function turnsUntilRefresh(
  state: Pick<GameState, 'missions' | 'turnsElapsed'>,
  location: Location,
): number | null {
  if (hasMission(state, location.id)) return null;
  return Math.max(0, location.touchedAtTurn + REFRESH_TURNS - state.turnsElapsed);
}

/** Takes the location off the map; a normal one gets a new one in its place (same spot in the list). */
function replaceLocation(draft: GameState, locationId: LocationId): void {
  const index = draft.locations.findIndex((l) => l.id === locationId);
  const old = draft.locations[index];
  if (!old) return;
  const rest = draft.locations.filter((l) => l.id !== locationId);
  if (old.type === null) {
    draft.locations = rest; // a special one isn't replaced
    return;
  }
  draft.locationsMade += 1;
  const fresh = generateReplacement(
    draft.seed,
    draft.locationsMade,
    draft.turnsElapsed,
    rest,
    takenNames(draft),
  );
  draft.locations = [...rest.slice(0, index), fresh, ...rest.slice(index)];
}

/**
 * Turn phase, run after the clock advances: every location with a mission
 * is touched; of the rest, empty ones and those untouched for
 * REFRESH_TURNS are replaced; and on the first morning of a week, maybe a
 * special location turns up.
 */
export function refreshLocations(draft: GameState): void {
  const now = draft.turnsElapsed;
  for (const { id } of [...draft.locations]) {
    const location = draft.locations.find((l) => l.id === id);
    if (!location) continue;
    if (hasMission(draft, id)) location.touchedAtTurn = now;
    else if (isEmpty(location) || turnsUntilRefresh(draft, location) === 0) {
      replaceLocation(draft, id);
    }
  }

  const clock = getClock(now);
  if (clock.slot !== 'morning' || clock.dayOfWeek !== 1) return;
  // Looted uniques, and any still lying on the map.
  const uniques = unavailableUniques({
    uniquesLooted: draft.uniquesLooted,
    locations: draft.locations,
  });
  const special = generateSpecialLocation(draft.seed, clock.week, takenNames(draft), uniques);
  if (special) draft.locations.push(special);
}
