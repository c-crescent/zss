import { LOCATION_RULES } from '@/content';
import { fullName } from '../humans';
import type { GameState } from '../state';
import { getClock } from '../time';
import { generateLocations } from './generate';
import { generateSpecialLocation, isSpecial } from './special';
import { unavailableUniques } from '../uniques';

/**
 * Turn phase, run after the clock advances: on the first morning of every
 * week, the map is rerolled. Locations survivors are still travelling to or
 * from are kept; the rest are replaced so there are always
 * LOCATION_RULES.count normal locations (not counting the base). On top of
 * those, maybe the week's special location (special.ts); a kept special one
 * doesn't take a normal location's place.
 */
export function refreshLocationsWeekly(draft: GameState): void {
  const clock = getClock(draft.turnsElapsed);
  if (clock.slot !== 'morning' || clock.dayOfWeek !== 1) return;

  const busy = new Set(draft.missions.map((m) => m.locationId));
  const kept = draft.locations.filter((l) => busy.has(l.id));
  const needed = Math.max(0, LOCATION_RULES.count - kept.filter((l) => !isSpecial(l)).length);
  const keptNames = takenNames({ humans: draft.humans, locations: kept });
  const normal = generateLocations(draft.seed, clock.week, needed, keptNames);
  const names = takenNames({ humans: draft.humans, locations: [...kept, ...normal] });
  // Looted uniques, and any still lying in a kept location (not one rerolled away).
  const uniques = unavailableUniques({ uniquesLooted: draft.uniquesLooted, locations: kept });
  const special = generateSpecialLocation(draft.seed, clock.week, names, uniques);
  draft.locations = [...kept, ...normal, ...(special ? [special] : [])];
}

/** Locations for a brand-new run (week 1). */
export function startingLocations(
  seed: string,
  state: Pick<GameState, 'humans' | 'locations'>,
): GameState['locations'] {
  return generateLocations(seed, 1, LOCATION_RULES.count, takenNames(state));
}

/** Every human and location name in use, so new ones can avoid them. */
export function takenNames(state: Pick<GameState, 'humans' | 'locations'>): Set<string> {
  const names = new Set<string>();
  for (const h of state.humans) names.add(fullName(h));
  for (const l of state.locations) {
    names.add(l.name);
    if (l.hidden.npc) names.add(fullName(l.hidden.npc.human));
  }
  return names;
}
