import { produce } from 'immer';
import { ATTRIBUTE_IDS, ATTRIBUTES, FACILITY_EFFECTS, HUMAN_RULES } from '@/content';
import { gameOverBlock } from '../gameOver';
import { effectiveLuck, traitMod, type Human, type HumanId, type Worked } from '../humans';
import { addLog } from '../log';
import { humansOnMissions } from '../missions';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { constructionBy, facilityLevel } from './building';
import { tooSickReason } from '../infection';

/**
 * The Training Area (numbers in FACILITY_EFFECTS.trainingArea). One survivor
 * at the base at a time can be assigned to train (a standing job, like
 * building, in base.traineeId). Training is busy work at
 * `staminaMultiplier` × the usual stamina a turn, earning
 * `experienceMultiplier` × the usual experience per point (see applyNeeds).
 * From the Training Area's level 2, each turn they train ends with a roll
 * (the turn stream): under `attributeChance()` = 5% + half their Luck, a
 * random attribute not already at its maximum goes up by 1 (logged).
 */

const RULES = FACILITY_EFFECTS.trainingArea;

/** Whether a survivor is the one training. */
export const isTraining = (state: Pick<GameState, 'base'>, humanId: HumanId) =>
  state.base.traineeId === humanId;

/** Why a survivor can't be assigned to train, or null if they can. */
export function canTrain(state: GameState, humanId: HumanId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (facilityLevel(state, 'trainingArea') === 0) return 'Build a Training Area first.';
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const first = human.info.firstName;
  const sick = tooSickReason(human, state.turnsElapsed);
  if (sick) return sick;
  if (isTraining(state, humanId)) return `${first} is already training.`;
  if (state.base.traineeId) return 'Someone is already training.';
  if (humansOnMissions(state).has(humanId)) return `${first} is away on a mission.`;
  if (constructionBy(state, humanId)) return `${first} is building.`;
  if (state.base.cooking?.cookId === humanId) return `${first} is cooking.`;
  if (state.base.crafting?.crafterId === humanId) return `${first} is crafting.`;
  return null;
}

/** Assigns a survivor to train, or (null) takes the trainee off. Instant; unchanged if not allowed. */
export function setTrainee(state: GameState, humanId: HumanId | null): GameState {
  if (humanId !== null && canTrain(state, humanId)) return state;
  if (humanId === null && state.base.traineeId === null) return state;
  return produce(state, (draft) => {
    draft.base.traineeId = humanId;
  });
}

/** The chance (%) a turn of training at level 2 raises an attribute: 5 + half the trainee's Luck. */
export function attributeChance(human: Pick<Human, 'attributes' | 'inventory' | 'traits'>): Worked {
  const luck = effectiveLuck(human);
  const bonus = luck * RULES.luckEffectiveness;
  const trait = traitMod(human, 'trainingAttribute'); // Disciplined
  return {
    formula: `${RULES.attributeChancePercent}% + ${RULES.luckEffectiveness} × ${ATTRIBUTES.luck.name}${trait ? ' + traits' : ''}`,
    working: `${RULES.attributeChancePercent} + ${RULES.luckEffectiveness} × ${luck}${trait ? ` + ${trait}` : ''}`,
    result: RULES.attributeChancePercent + bonus + trait,
  };
}

/** Whether the Training Area can raise attributes (level 2 or more). */
export const trainsAttributes = (state: Pick<GameState, 'base'>) =>
  facilityLevel(state, 'trainingArea') >= RULES.attributeLevel;

/**
 * Turn phase, after needs are applied: the trainee (if they trained this
 * turn) may gain an attribute point at a level 2 Training Area. A trainee
 * no longer around is taken off the job. `trained` is whether they were
 * training this turn (their activity, taken before the turn's events).
 */
export function finishTraining(draft: GameState, rng: Rng, trained: boolean): void {
  const id = draft.base.traineeId;
  if (!id) return;
  const human = draft.humans.find((h) => h.id === id);
  if (!human) {
    draft.base.traineeId = null;
    return;
  }
  if (!trained || !trainsAttributes(draft)) return;
  const roll = rng.int(0, 99);
  if (roll >= attributeChance(human).result) return;
  const open = ATTRIBUTE_IDS.filter((a) => human.attributes[a] < HUMAN_RULES.attributes.max);
  if (open.length === 0) return;
  const attribute = rng.pick(open);
  human.attributes[attribute] += 1;
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'success',
    message: `${human.info.firstName}'s training paid off: +1 ${ATTRIBUTES[attribute].name} (now ${human.attributes[attribute]}).`,
  });
}
