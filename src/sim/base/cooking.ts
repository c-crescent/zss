import { produce } from 'immer';
import { COOKING_RULES, ITEMS, itemDef, type ItemId } from '@/content';
import { chanceBelow } from '../encounters';
import { gameOverBlock } from '../gameOver';
import {
  addItem,
  countItem,
  effectiveLuck,
  removeItem,
  skillValue,
  type Human,
  type HumanId,
} from '../humans';
import type { Worked } from '../humans';
import { addLog } from '../log';
import { humansOnMissions } from '../missions';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { constructionBy } from './building';
import { tooSickReason } from '../infection';

/**
 * Cooking (numbers and meal items in COOKING_RULES, src/content/cooking.ts).
 * Once the Kitchen is built, one survivor at the base can be set to cook
 * (`startCooking`, instant) with 1–2 food items from base storage. At the
 * end of that turn (`cookMeals` phase) the ingredients are used up and a
 * Simple Meal goes into storage. With 2 ingredients, a d100 against the
 * cook's cooking score may also add a Fine Meal (success) or an Excellent
 * Meal (critical success). Then the cook is free again. Cooking is busy
 * work, like building.
 */

/** Whether the base has what it needs to cook at all. */
export const hasKitchen = (state: Pick<GameState, 'base'>) =>
  state.base.facilities.includes(COOKING_RULES.facility);

/** Whether a survivor is the one cooking. */
export const isCooking = (state: Pick<GameState, 'base'>, humanId: HumanId) =>
  state.base.cooking?.cookId === humanId;

/** Food in base storage that can go into a meal (anything but cooked meals). */
export function isIngredient(item: ItemId): boolean {
  const def = itemDef(item);
  return def.category === 'food' && !def.cookedOnly;
}

/**
 * A cook's score for the extra-meal roll: their Cooking skill + their own
 * Luck (like a dodge, it's a personal roll).
 */
export function cookingScore(human: Human): Worked {
  const skill = skillValue(human, 'cooking');
  const luck = effectiveLuck(human);
  return { formula: 'Cooking + Luck', working: `${skill} + ${luck}`, result: skill + luck };
}

/** Whether a meal from this many ingredients gets a roll for an extra Fine or Excellent Meal. */
export const rollsForExtraMeal = (ingredientCount: number) =>
  ingredientCount >= COOKING_RULES.ingredientsForExtraMeal;

/** The roll a critical success (an Excellent Meal) must come in under: the score ÷ COOKING_RULES.criticalDivisor. */
const criticalBelow = (score: number) => score / COOKING_RULES.criticalDivisor;

/**
 * Chances (%) of an extra meal: an Excellent one (a critical success), else a
 * Fine one. Both 0 for a meal with too few ingredients to roll.
 */
export function mealChances(
  human: Human,
  ingredientCount: number,
): { excellent: number; fine: number } {
  if (!rollsForExtraMeal(ingredientCount)) return { excellent: 0, fine: 0 };
  const score = cookingScore(human).result;
  const excellent = chanceBelow(criticalBelow(score));
  return { excellent, fine: chanceBelow(score) - excellent };
}

/** Why `humanId` can't cook a meal from `ingredients` right now, or null if they can. */
export function canStartCooking(
  state: GameState,
  humanId: HumanId,
  ingredients: readonly ItemId[],
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  if (!hasKitchen(state)) return 'Build a Kitchen to cook.';
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const first = human.info.firstName;
  const sick = tooSickReason(human, state.turnsElapsed);
  if (sick) return sick;
  if (state.base.cooking) {
    return isCooking(state, humanId)
      ? `${first} is already cooking.`
      : 'Someone is already cooking.';
  }
  if (humansOnMissions(state).has(humanId)) return `${first} is away on a mission.`;
  const building = constructionBy(state, humanId);
  if (building) return `${first} is building.`;
  if (state.base.traineeId === humanId) return `${first} is training.`;
  if (state.base.crafting?.crafterId === humanId) return `${first} is crafting.`;
  if (ingredients.length === 0) return 'Pick at least one ingredient.';
  if (ingredients.length > COOKING_RULES.maxIngredients) {
    return `A meal takes at most ${COOKING_RULES.maxIngredients} ingredients.`;
  }
  for (const item of ingredients) {
    if (!isIngredient(item)) return `${ITEMS[item].name} can’t be cooked.`;
    const needed = ingredients.filter((i) => i === item).length;
    if (countItem(state.baseInventory, item) < needed) {
      return `Not enough ${ITEMS[item].name} in base storage.`;
    }
  }
  return null;
}

/** Sets a survivor to cook a meal from `ingredients` this turn. Instant; unchanged if refused. */
export function startCooking(
  state: GameState,
  humanId: HumanId,
  ingredients: readonly ItemId[],
): GameState {
  if (canStartCooking(state, humanId, ingredients)) return state;
  return produce(state, (draft) => {
    draft.base.cooking = { cookId: humanId, ingredients: [...ingredients] };
  });
}

/** Takes the cook off cooking; nothing is used. Instant. */
export function cancelCooking(state: GameState): GameState {
  if (!state.base.cooking || gameOverBlock(state)) return state;
  return produce(state, (draft) => {
    draft.base.cooking = null;
  });
}

/** "Canned Beans and Bag of Rice". */
const ingredientList = (items: readonly ItemId[]) => items.map((i) => ITEMS[i].name).join(' and ');

/**
 * Turn phase: the cook (if any) makes their meal. Uses the ingredients and
 * always adds a Simple Meal to base storage. With 2 ingredients it then
 * rolls a d100 against the cooking score: under a third of it
 * (COOKING_RULES.criticalDivisor) adds an Excellent Meal, otherwise under it
 * a Fine Meal. (One ingredient: no roll, and no turn-stream draw.) Logs the
 * result and frees the cook. If the cook or an ingredient is gone, nothing
 * is cooked or used.
 */
export function cookMeals(draft: GameState, rng: Rng): void {
  const job = draft.base.cooking;
  if (!job) return;
  draft.base.cooking = null;
  const cook = draft.humans.find((h) => h.id === job.cookId);
  if (!cook) return;
  const missing = job.ingredients.find(
    (item) =>
      countItem(draft.baseInventory, item) < job.ingredients.filter((i) => i === item).length,
  );
  if (missing) {
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      message: `${cook.info.firstName} couldn’t cook: the ${ITEMS[missing].name} was gone.`,
    });
    return;
  }

  for (const item of job.ingredients) draft.baseInventory = removeItem(draft.baseInventory, item);
  const { meals } = COOKING_RULES;
  const made: ItemId[] = [meals.simple];
  let rolled = '';
  if (rollsForExtraMeal(job.ingredients.length)) {
    const score = cookingScore(cook).result;
    const roll = rng.int(1, COOKING_RULES.dieSides);
    if (roll < criticalBelow(score)) made.push(meals.excellent);
    else if (roll < score) made.push(meals.fine);
    rolled = ` (rolled ${roll} against ${score})`;
  }
  for (const meal of made) {
    draft.baseInventory = addItem(draft.baseInventory, meal, 1, draft.turnsElapsed);
  }
  addLog(draft, {
    turn: draft.turnsElapsed,
    tone: 'success',
    message: `${cook.info.firstName} cooked ${ingredientList(job.ingredients)} into ${made
      .map((m) => `a ${ITEMS[m].name}`)
      .join(' and ')}${rolled}.`,
  });
}
