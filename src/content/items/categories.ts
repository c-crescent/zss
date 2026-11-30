/**
 * ITEM CATEGORIES
 *
 * Every item is exactly one of these. Some categories carry extra details
 * (see the ItemDef types in items.ts):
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
}

export const ITEM_CATEGORIES = {
  consumable: { name: 'Consumable' },
  material: { name: 'Material' },
  weapon: { name: 'Weapon' },
  food: { name: 'Food' },
  vehicle: { name: 'Vehicle' },
  medicine: { name: 'Medicine' },
} as const satisfies Record<string, ItemCategoryDef>;

export type ItemCategoryId = keyof typeof ITEM_CATEGORIES;

export const ITEM_CATEGORY_IDS = Object.keys(ITEM_CATEGORIES) as ItemCategoryId[];
