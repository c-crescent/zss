import { produce } from 'immer';
import type { SkillId } from '@/content';
import { constructionBy } from './base';
import { skillValue, type Human, type HumanId } from './humans';
import { activityOf } from './needs';
import type { GameState } from './state';
import type { MissionOrder } from './missions';

/**
 * Picking a survivor for a job (a mission, building, cooking, crafting, training).
 * Pickers list survivors who are free first, and the best at the job's skill
 * ahead of the rest; a busy survivor can still be picked, which takes them
 * off what they were doing (the override).
 */

/** Whether a survivor has nothing to do this turn: idle at the base, and neither set up for a mission nor ordered to rest. */
export function isFree(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed' | 'base'>,
  orders: readonly MissionOrder[],
  humanId: HumanId,
  rests: readonly HumanId[] = [],
): boolean {
  if (orders.some((o) => o.humanIds.includes(humanId))) return false;
  if (rests.includes(humanId)) return false;
  return activityOf(state, humanId) === 'idle';
}

export interface JobCandidate {
  human: Human;
  /** False for someone with something to do already (shown with an asterisk). */
  free: boolean;
  /** Ordered to rest this turn (also not free): the player chose that, so it is marked too. */
  resting: boolean;
}

/**
 * `humans` in the order a picker lists them: free survivors first, then, when
 * the job uses a skill, the highest skill first. Ties keep the roster order.
 */
export function sortForJob(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed' | 'base'>,
  orders: readonly MissionOrder[],
  humans: readonly Human[],
  skill?: SkillId,
  rests: readonly HumanId[] = [],
): JobCandidate[] {
  return humans
    .map((human) => ({
      human,
      free: isFree(state, orders, human.id, rests),
      resting: rests.includes(human.id),
    }))
    .sort(
      (a, b) =>
        Number(b.free) - Number(a.free) ||
        (skill ? skillValue(b.human, skill) - skillValue(a.human, skill) : 0),
    );
}

/**
 * Takes a survivor off whatever they do at the base: builder of a
 * construction, the cook, the crafter, the trainee. Used when someone busy is picked for
 * something else. Their mission orders and rest are the store's to clear.
 * Instant; the same state if they had no such job.
 */
export function takeOffJobs(state: GameState, humanId: HumanId): GameState {
  const busy =
    constructionBy(state, humanId) !== undefined ||
    state.base.cooking?.cookId === humanId ||
    state.base.crafting?.crafterId === humanId ||
    state.base.traineeId === humanId;
  if (!busy) return state;
  return produce(state, (draft) => {
    for (const c of draft.base.construction) if (c.builderId === humanId) c.builderId = null;
    if (draft.base.cooking?.cookId === humanId) draft.base.cooking = null;
    // The craft waits, materials and work kept, for someone to take it over.
    if (draft.base.crafting?.crafterId === humanId) draft.base.crafting.crafterId = null;
    if (draft.base.traineeId === humanId) draft.base.traineeId = null;
  });
}
