import { produce } from 'immer';
import { itemDef, type ItemId } from '@/content';
import { bondOverMeal } from './bonds';
import { foodRelief, foodRestores } from './base/facilityEffects';
import { gameOverBlock } from './gameOver';
import { statMax, takeFromStack, type Human, type HumanId } from './humans';
import { addLog } from './log';
import { whereabouts } from './missions';
import { gainStamina } from './stamina';
import type { GameState } from './state';

/**
 * Eating and drinking by hand (instant): the player picks food in a
 * survivor's own inventory and they have one, restoring the same as when
 * they eat on their own (see lookAfterThemselves in needs.ts), including the
 * Dining Area's bonus at the base. Meals also restore stamina and ease stress.
 */

/** Whether an item is drunk rather than eaten (food marked `drink` in content). */
export function isDrink(item: ItemId): boolean {
  const def = itemDef(item);
  return def.category === 'food' && def.drink === true;
}

/** "ate" or "drank", for the log. */
export const consumedVerb = (item: ItemId) => (isDrink(item) ? 'drank' : 'ate');

const eaterOf = (state: Pick<GameState, 'humans'>, humanId: HumanId) =>
  state.humans.find((h) => h.id === humanId);

/** What one of this food restores for `humanId` right now (more at a base with a Dining Area). */
export function foodGain(
  state: Pick<GameState, 'base' | 'missions' | 'locations' | 'turnsElapsed' | 'humans'>,
  humanId: HumanId,
  item: ItemId,
): { hunger: number; thirst: number } {
  const def = itemDef(item);
  if (def.category !== 'food') return { hunger: 0, thirst: 0 };
  const atBase = whereabouts(state, [], humanId).type === 'base';
  return foodRestores(state, atBase, def.restores, eaterOf(state, humanId));
}

/** What one of this food gives `humanId` right now beyond hunger and thirst: stamina restored, stress eased (meals only). */
export function foodReliefFor(
  state: Pick<GameState, 'base' | 'missions' | 'locations' | 'turnsElapsed' | 'humans'>,
  humanId: HumanId,
  item: ItemId,
): { stamina: number; stress: number } {
  const def = itemDef(item);
  if (def.category !== 'food') return { stamina: 0, stress: 0 };
  const atBase = whereabouts(state, [], humanId).type === 'base';
  return foodRelief(
    state,
    atBase,
    def.relief,
    eaterOf(state, humanId),
    (def.restores.hunger ?? 0) > 0,
  );
}

/** Gives a meal's stamina and stress relief to a survivor (mutates `human`; a stamina overflow eases stress too, see gainStamina). */
export function applyFoodRelief(human: Human, relief: { stamina: number; stress: number }): void {
  if (relief.stamina > 0) gainStamina(human, relief.stamina);
  human.stats.stress = Math.max(0, human.stats.stress - relief.stress);
}

/** Why `humanId` can't eat or drink the food at `stackIndex` of their inventory, or null. */
export function canEatFood(state: GameState, humanId: HumanId, stackIndex: number): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const stack = human.inventory[stackIndex];
  if (!stack) return 'That item is gone.';
  const def = itemDef(stack.item);
  if (def.category !== 'food') return 'That isn’t food.';
  const { hunger, thirst } = human.stats;
  const helpsHunger = (def.restores.hunger ?? 0) > 0 && hunger < statMax(human, 'hunger');
  const helpsThirst = (def.restores.thirst ?? 0) > 0 && thirst < statMax(human, 'thirst');
  const helpsRelief =
    ((def.relief?.stamina ?? 0) > 0 && human.stats.stamina < statMax(human, 'stamina')) ||
    ((def.relief?.stress ?? 0) > 0 && human.stats.stress > 0);
  if (!helpsHunger && !helpsThirst && !helpsRelief) {
    return `${human.info.firstName} is too full to ${isDrink(stack.item) ? 'drink' : 'eat'} it.`;
  }
  return null;
}

/** Eats or drinks one of the food at `stackIndex`. Unchanged if not allowed (see canEatFood). */
export function eatFood(state: GameState, humanId: HumanId, stackIndex: number): GameState {
  if (canEatFood(state, humanId, stackIndex)) return state;
  const gain = (() => {
    const stack = state.humans.find((h) => h.id === humanId)?.inventory[stackIndex];
    return stack ? foodGain(state, humanId, stack.item) : { hunger: 0, thirst: 0 };
  })();
  const relief = (() => {
    const stack = state.humans.find((h) => h.id === humanId)?.inventory[stackIndex];
    return stack ? foodReliefFor(state, humanId, stack.item) : { stamina: 0, stress: 0 };
  })();
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    const stack = human?.inventory[stackIndex];
    if (!human || !stack) return;
    const item = stack.item;
    human.inventory = takeFromStack(human.inventory, stackIndex, 1).rest;
    const s = human.stats;
    s.hunger = Math.min(statMax(human, 'hunger'), s.hunger + gain.hunger);
    s.thirst = Math.min(statMax(human, 'thirst'), s.thirst + gain.thirst);
    applyFoodRelief(human, relief);
    bondOverMeal(draft, human); // Mess Hall
    const parts = [
      gain.hunger > 0 ? `+${gain.hunger} hunger` : null,
      gain.thirst > 0 ? `+${gain.thirst} thirst` : null,
      relief.stamina > 0 ? `+${relief.stamina} stamina` : null,
      relief.stress > 0 ? `−${relief.stress} stress` : null,
    ].filter((p) => p !== null);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'info',
      message: `${human.info.firstName} ${consumedVerb(item)} ${itemDef(item).name} (${parts.join(', ')}).`,
    });
  });
}
