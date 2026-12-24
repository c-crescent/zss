import type { FacilityId } from './base';
import type { ItemId } from './items';

/**
 * COOKING
 *
 * Cooking at the base, once the Kitchen is built. One survivor at a time
 * cooks (alongside whatever else they do that turn), using 1 to
 * `maxIngredients` food items from base storage. At the end
 * of the turn the ingredients are used up and the cook makes one `simple`
 * meal. Only a meal with `ingredientsForExtraMeal` ingredients can make
 * more: the cook then rolls a d100 against their cooking score (their
 * Cooking skill + their own Luck):
 *   - lower than the score ÷ `criticalDivisor` (a critical success): one
 *     `excellent` meal too
 *   - otherwise lower than the score (a success): one `fine` meal too
 * With a third, an Excellent Meal is about half as likely as a Fine one
 * (e.g. score 60: Excellent on 1–19, Fine on 20–59).
 * The meals are cooked-only food items (see food.ts) and go to base storage.
 */
export const COOKING_RULES = {
  /** The facility a base needs before anyone can cook. */
  facility: 'kitchen',
  /** Most ingredients one meal can use (at least 1 is needed). */
  maxIngredients: 2,
  /** Ingredients a meal needs for a chance at an extra Fine or Excellent Meal (fewer: just the Simple Meal). */
  ingredientsForExtraMeal: 2,
  /** Dice rolled against the cooking score. */
  dieSides: 100,
  /** A roll under the score divided by this is a critical success (an Excellent Meal). */
  criticalDivisor: 3,
  /** The meal items cooking makes. */
  meals: {
    simple: 'simpleMeal',
    fine: 'fineMeal',
    excellent: 'excellentMeal',
  },
} as const satisfies {
  facility: FacilityId;
  maxIngredients: number;
  ingredientsForExtraMeal: number;
  dieSides: number;
  criticalDivisor: number;
  meals: Record<'simple' | 'fine' | 'excellent', ItemId>;
};
