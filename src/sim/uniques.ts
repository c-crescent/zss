import { UNIQUE_ITEM_IDS, type ItemId } from '@/content';
import type { GameState } from './state';

/**
 * Unique weapons (Tier 5, UNIQUE_ITEM_IDS): only an Armory holds them, and
 * each turns up at most once a run once it's taken. The moment a survivor
 * loots one it goes into GameState.uniquesLooted and leaves the pool for
 * good: put down, sold or lost, it never comes back. One still lying in an
 * Armory on the map (not looted yet) is out of the pool too, but back in if
 * that location is rerolled away with it.
 */

/** True for a unique weapon. */
export const isUnique = (item: ItemId) => UNIQUE_ITEM_IDS.includes(item);

/** Uniques an Armory can't roll: looted ones, and any lying in a location on the map. */
export function unavailableUniques(
  state: Pick<GameState, 'uniquesLooted' | 'locations'>,
): Set<ItemId> {
  const out = new Set<ItemId>(state.uniquesLooted);
  for (const l of state.locations)
    for (const s of l.hidden.items) if (isUnique(s.item)) out.add(s.item);
  return out;
}

/** Records that a survivor has looted `item`, if it's a unique (mutates the draft). */
export function recordLooted(draft: Pick<GameState, 'uniquesLooted'>, item: ItemId): void {
  if (isUnique(item) && !draft.uniquesLooted.includes(item)) draft.uniquesLooted.push(item);
}
