import { produce } from 'immer';
import { advanceConstruction } from './base';
import { refreshLocationsWeekly } from './locations';
import { advanceMissions, startMissions, type MissionOrder } from './missions';
import { createRng } from './rng';
import { spoilFood } from './spoilage';
import type { GameState } from './state';

/**
 * Advances the game by one turn (one time slot). This is the heart of the
 * simulation.
 *
 * Pure function: same input → same output, no side effects. The input state
 * is never modified (Immer gives us a draft to mutate and returns a copy).
 *
 * `orders` are the missions the player set up during this turn.
 *
 * Each game system runs as a small named phase, in the fixed order below.
 */
export function resolveTurn(state: GameState, orders: readonly MissionOrder[] = []): GameState {
  return produce(state, (draft) => {
    const rng = createRng(draft.rng);

    // 1. This turn
    startMissions(draft, orders);
    advanceMissions(draft);
    advanceConstruction(draft);

    // 2. The clock moves on
    draft.rng = rng.state();
    draft.turnsElapsed += 1;

    // 3. Start of the next turn
    spoilFood(draft);
    refreshLocationsWeekly(draft);
  });
}
