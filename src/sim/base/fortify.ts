import { fightScore } from '../encounters';
import type { Worked } from '../humans';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';

/**
 * Fortification. The base defends with its total fortification: what's left
 * of its Static Defence (GameState.base.staticDefence, see staticDefence.ts)
 * plus the fight score of every survivor at the base (lower at night). Attacks wear it down:
 * see events/run.ts.
 */

/** The total the base defends with right now, and how it adds up. */
export function totalFortification(state: GameState): Worked {
  const own = state.base.staticDefence;
  const scores = humansAtBase(state).map((h) => fightScore(h, state.turnsElapsed).result);
  return {
    formula: 'Static Defence + the fight score of everyone at the base',
    working: [own, ...scores].join(' + '),
    result: own + scores.reduce((a, b) => a + b, 0),
  };
}
