import { fightScore } from '../encounters';
import type { Worked } from '../humans';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import { floodlightFight } from './generator';

/**
 * Fortification. The base defends with its total fortification: what's left
 * of its Static Defence (GameState.base.staticDefence, see staticDefence.ts)
 * plus the fight score of every survivor at the base (lower at night), plus
 * the Generator's floodlights while the power is on and someone is home. Attacks wear it down:
 * see events/run.ts.
 */

/** The total the base defends with right now, and how it adds up. */
export function totalFortification(state: GameState): Worked {
  const own = state.base.staticDefence;
  const scores = humansAtBase(state).map((h) => fightScore(h, state.turnsElapsed).result);
  const lights = scores.length > 0 ? floodlightFight(state) : 0;
  const parts = [own, ...scores, ...(lights > 0 ? [lights] : [])];
  return {
    formula: `Static Defence + the fight score of everyone at the base${lights > 0 ? ' + floodlights' : ''}`,
    working: parts.join(' + '),
    result: parts.reduce((a, b) => a + b, 0),
  };
}
