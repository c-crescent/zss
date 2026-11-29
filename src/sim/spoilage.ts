import { withoutSpoiled } from './humans';
import type { GameState } from './state';

/**
 * Turn phase, run after the clock advances: food whose expiry turn has come
 * is thrown away, from survivors, the base, locations and other survivors
 * found at locations.
 */
export function spoilFood(draft: GameState): void {
  const turn = draft.turnsElapsed;
  for (const human of draft.humans) human.inventory = withoutSpoiled(human.inventory, turn);
  draft.baseInventory = withoutSpoiled(draft.baseInventory, turn);
  for (const location of draft.locations) {
    location.hidden.items = withoutSpoiled(location.hidden.items, turn);
    const npc = location.hidden.npc?.human;
    if (npc) npc.inventory = withoutSpoiled(npc.inventory, turn);
  }
}
