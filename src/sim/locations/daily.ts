import { LOCATION_RULES } from '@/content';
import { fullName } from '../humans';
import type { GameState } from '../state';
import { generateLocations } from './generate';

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
