import { produce } from 'immer';
import { gameOverBlock } from './gameOver';
import { statMax, type HumanId } from './humans';
import { eatWhile, hasFoodFor } from './needs';
import type { GameState } from './state';

/**
 * Eating or drinking until full, in one click (instant): a survivor eats
 * for hunger, or drinks for thirst, one item at a time until that stat is
 * full or nothing that helps is left. Their own food first, then the base's
 * if they're at the base; whatever spoils soonest goes first (the same
 * choice as when they eat on their own, see eatWhile in needs.ts). The last
 * item may restore more than was missing; the stat stops at its maximum.
 */

export type FillableNeed = 'hunger' | 'thirst';

/** Why `humanId` can't fill `need` now, or null if they can. */
export function canFillNeed(state: GameState, humanId: HumanId, need: FillableNeed): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const name = human.info.firstName;
  if (human.stats[need] >= statMax(human, need)) {
    return need === 'hunger' ? `${name} isn’t hungry.` : `${name} isn’t thirsty.`;
  }
  if (!hasFoodFor(state, human, need)) {
    return need === 'hunger' ? `${name} has nothing to eat.` : `${name} has nothing to drink.`;
  }
  return null;
}

/** Eats or drinks until `need` is full or the food runs out. Unchanged if not allowed (see canFillNeed). */
export function fillNeed(state: GameState, humanId: HumanId, need: FillableNeed): GameState {
  if (canFillNeed(state, humanId, need)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    const max = statMax(human, need);
    eatWhile(draft, human, need, () => human.stats[need] < max);
  });
}
