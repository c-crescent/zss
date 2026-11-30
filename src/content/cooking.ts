import type { FacilityId } from './base';
import type { ItemId } from './items';

/**
 * COOKING
 *
 * Cooking at the base, once the Kitchen is built. One survivor at a time
 * cooks, using 1 to `maxIngredients` food items from base storage. At the end
 * of the turn the ingredients are used up and the cook makes one `simple`
 * meal, then rolls a d100 against their cooking score (their Cooking skill +
 * their own Luck, plus `extraIngredientBonus` for each ingredient beyond the
 * first):
 *   - lower than half the score (a critical success): one `excellent` meal too
 *   - otherwise lower than the score (a success): one `fine` meal too
 * The meals are cooked-only food items (see items.ts) and go to base storage.
 */
export const COOKING_RULES = {
  /** The facility a base needs before anyone can cook. */
  facility: 'kitchen',
  /** Most ingredients one meal can use (at least 1 is needed). */
  maxIngredients: 2,
  /** Added to the cooking score for each ingredient beyond the first. */
  extraIngredientBonus: 10,
  /** Dice rolled against the Cooking skill. */
  dieSides: 100,
  /** The meal items cooking makes. */
  meals: {
    simple: 'simpleMeal',
    fine: 'fineMeal',
    excellent: 'excellentMeal',
  },
} as const satisfies {
  facility: FacilityId;
  maxIngredients: number;
  extraIngredientBonus: number;
  dieSides: number;
  meals: Record<'simple' | 'fine' | 'excellent', ItemId>;
};
