import { newBase, startingBaseInventory } from './base';
import { addStack, generateSurvivors, type Human, type InventoryStack } from './humans';
import { startingLocations } from './locations';
import { deriveSeed, normalizeSeed, STREAMS } from './seed';
import type { GameState } from './state';

/**
 * Starts a new run. The same seed always produces the same starting state.
 *
 * Survivors start empty-handed: the items rolled for each of them
 * (HUMAN_RULES.startingItems) are put in the base inventory instead, for the
 * player to hand out.
 */
export function newGame(seedInput: string): GameState {
  const seed = normalizeSeed(seedInput);
  const { humans, items } = emptyHanded(generateSurvivors(seed));
  const baseInventory = items.reduce(addStack, startingBaseInventory(seed));
  return {
    seed,
    rng: deriveSeed(seed, STREAMS.turns),
    turnsElapsed: 0,
    humans,
    base: newBase(),
    baseInventory,
    locations: startingLocations(seed, { humans, locations: [] }),
    missions: [],
  };
}

/** Takes every survivor's items off them. */
function emptyHanded(humans: Human[]): { humans: Human[]; items: InventoryStack[] } {
  return {
    humans: humans.map((h) => ({ ...h, inventory: [] })),
    items: humans.flatMap((h) => h.inventory),
  };
}
