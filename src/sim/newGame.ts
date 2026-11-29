import { newBase, startingBaseInventory } from './base';
import {
  addStack,
  generateSurvivors,
  startingGroup,
  type Human,
  type InventoryStack,
} from './humans';
import { startingLocations } from './locations';
import { deriveSeed, normalizeSeed, STREAMS } from './seed';
import type { GameState } from './state';

/**
 * Starts a new run with the survivors the player recruited (`picks`, from
 * recruitCandidates(seed)), or a default group if none are given. The same
 * seed and picks always produce the same starting state.
 *
 * Survivors start empty-handed: the items rolled for each of them
 * (HUMAN_RULES.startingItems) are put in the base inventory instead, for the
 * player to hand out.
 */
export function newGame(seedInput: string, picks?: readonly Human[]): GameState {
  const seed = normalizeSeed(seedInput);
  const group = picks ? startingGroup(seed, picks) : generateSurvivors(seed);
  const { humans, items } = emptyHanded(group);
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
    log: [],
    fallen: [],
  };
}

/** Takes every survivor's items off them. */
function emptyHanded(humans: Human[]): { humans: Human[]; items: InventoryStack[] } {
  return {
    humans: humans.map((h) => ({ ...h, inventory: [] })),
    items: humans.flatMap((h) => h.inventory),
  };
}
