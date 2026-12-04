/**
 * ITEM CATEGORIES
 *
 * Every item is exactly one of these. Some categories carry extra details
 * (see the ItemDef types in itemTypes.ts):
 *   - consumable: everyday supplies; some repair weapons or vehicles (`repairs`)
 *   - material:   what facilities are built from (see base/facilities.ts)
 *   - weapon:   a weapon type (melee, ranged or firearm; see weaponTypes.ts)
 *   - food:     what it restores (hunger, thirst or both) and how long it keeps
 *   - vehicle:  weighs nothing, and a survivor can only have one
 *
 * Locations advertise which categories can be found there (public), while
 * the actual items stay hidden until scouted.
 */

export interface ItemCategoryDef {
  name: string;
  /**
   * The most items (all stacks together) of this category a location can
   * start with, before its type's bonus. A location type's weight for the
   * category (src/content/locations/locationTypes.ts) is added on top, so
   * e.g. food 4 + Supermarket weight 11 = up to 15 food there.
   */
  maxPerLocation: number;
  /** Set to false so the type's weight doesn't raise the maximum (vehicles stay at 1). */
  weightRaisesMax?: boolean;
}

export const ITEM_CATEGORIES = {
  consumable: { name: 'Consumable', maxPerLocation: 3 },
  material: { name: 'Material', maxPerLocation: 20 },
  weapon: { name: 'Weapon', maxPerLocation: 4 },
  food: { name: 'Food', maxPerLocation: 4 },
  vehicle: { name: 'Vehicle', maxPerLocation: 1, weightRaisesMax: false },
  medicine: { name: 'Medicine', maxPerLocation: 4 },
} as const satisfies Record<string, ItemCategoryDef>;

export type ItemCategoryId = keyof typeof ITEM_CATEGORIES;

export const ITEM_CATEGORY_IDS = Object.keys(ITEM_CATEGORIES) as ItemCategoryId[];
