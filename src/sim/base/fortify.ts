import { produce } from 'immer';
import { BASE_RULES } from '@/content';
import { fightScore } from '../encounters';
import { gameOverBlock } from '../gameOver';
import type { HumanId } from '../humans';
import type { Worked } from '../humans';
import { humansOnMissions } from '../missions';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import { constructionBy } from './building';

/**
 * Fortification. The base defends with its total fortification: its own
 * score (GameState.base.fortification) plus the fight score of every
 * survivor at the base. Survivors assigned to fortify (a standing job, like
 * building) add BASE_RULES.fortifyPerTurn to the base's own score every turn
 * they're at the base. Attacks wear it down: see events/run.ts.
 */

/** The total the base defends with right now, and how it adds up. */
export function totalFortification(state: GameState): Worked {
  const own = state.base.fortification;
  const scores = humansAtBase(state).map((h) => fightScore(h).result);
  return {
    formula: 'the base’s own fortification + the fight score of everyone at the base',
    working: [own, ...scores].join(' + '),
    result: own + scores.reduce((a, b) => a + b, 0),
  };
}

/** Whether a survivor is fortifying. */
export const isFortifying = (state: Pick<GameState, 'base'>, humanId: HumanId) =>
  state.base.fortifierIds.includes(humanId);

/** Why a survivor can't be assigned to fortify, or null if they can. */
export function canFortify(state: GameState, humanId: HumanId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (isFortifying(state, humanId)) return `${human.info.firstName} is already fortifying.`;
  if (humansOnMissions(state).has(humanId)) return `${human.info.firstName} is away on a mission.`;
  const building = constructionBy(state, humanId);
  if (building) return `${human.info.firstName} is building.`;
  if (state.base.cooking?.cookId === humanId) return `${human.info.firstName} is cooking.`;
  return null;
}

/** Assigns (true) or takes off (false) a survivor fortifying the base. Instant. */
export function setFortifying(state: GameState, humanId: HumanId, on: boolean): GameState {
  if (on && canFortify(state, humanId)) return state;
  if (!on && !isFortifying(state, humanId)) return state;
  return produce(state, (draft) => {
    draft.base.fortifierIds = on
      ? [...draft.base.fortifierIds, humanId]
      : draft.base.fortifierIds.filter((id) => id !== humanId);
  });
}

/**
 * Turn phase: everyone fortifying who's at the base adds to its own
 * fortification. Anyone no longer around (dead) is taken off the job.
 */
export function fortifyBase(draft: GameState): void {
  const alive = new Set(draft.humans.map((h) => h.id));
  draft.base.fortifierIds = draft.base.fortifierIds.filter((id) => alive.has(id));
  const home = new Set(humansAtBase(draft).map((h) => h.id));
  const working = draft.base.fortifierIds.filter((id) => home.has(id)).length;
  draft.base.fortification += working * BASE_RULES.fortifyPerTurn;
}
