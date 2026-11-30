import { newBase, startingBaseInventory } from './base';
import { generateSurvivors, startingGroup, type Human } from './humans';
import { startingLocations } from './locations';
import { deriveSeed, normalizeSeed, STREAMS } from './seed';
import type { GameState } from './state';

/**
 * Starts a new run with the survivors the player recruited (`picks`, from
 * recruitCandidates(seed)), or a default group if none are given. The same
 * seed and picks always produce the same starting state.
 *
 * Survivors keep their starting kit (a weapon, medicine and food; see
 * generateHuman); the base gets its own starting supplies.
 */
export function newGame(seedInput: string, picks?: readonly Human[]): GameState {
  const seed = normalizeSeed(seedInput);
  const group = picks ? startingGroup(seed, picks) : generateSurvivors(seed);
  const humans = group;
  const baseInventory = startingBaseInventory(seed);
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
    caravan: null,
  };
}
