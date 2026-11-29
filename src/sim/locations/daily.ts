import { LOCATION_RULES } from '@/content';
import type { GameState } from '../state';
import { getClock } from '../time';
import { generateLocations } from './generate';

/**
 * Turn phase, run after the clock advances: on the first morning of every
 * week, the map is rerolled. Locations survivors are still travelling to or
 * from are kept; the rest are replaced so there are always
 * LOCATION_RULES.count locations (not counting the base).
 */
export function refreshLocationsWeekly(draft: GameState): void {
  const clock = getClock(draft.turnsElapsed);
  if (clock.slot !== 'morning' || clock.dayOfWeek !== 1) return;

  const busy = new Set(draft.missions.map((m) => m.locationId));
  const kept = draft.locations.filter((l) => busy.has(l.id));
  const needed = Math.max(0, LOCATION_RULES.count - kept.length);
  draft.locations = [
    ...kept,
    ...generateLocations(draft.seed, clock.week, needed, takenNames(draft)),
  ];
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
  for (const h of state.humans) names.add(`${h.info.firstName} ${h.info.lastName}`);
  for (const l of state.locations) {
    names.add(l.name);
    const npc = l.hidden.npc?.human.info;
    if (npc) names.add(`${npc.firstName} ${npc.lastName}`);
  }
  return names;
}
