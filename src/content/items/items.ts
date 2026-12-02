import { CONSUMABLE_ITEMS } from './consumables';
import { FOOD_ITEMS } from './food';
import type { ItemDef } from './itemTypes';
import { MATERIAL_ITEMS } from './materials';
import { MEDICINE_ITEMS } from './medicine';
import { VEHICLE_ITEMS } from './vehicles';
import { WEAPON_ITEMS } from './weapons';
import { WEAPON_TIERS, type WeaponTierDef } from './weaponTiers';

/**
 * ITEMS
 *
 * Every item in the game, joined from one file per category: consumables.ts,
 * materials.ts, weapons.ts, food.ts, vehicles.ts and medicine.ts. Edit items
 * there; see itemTypes.ts for the fields. Item ids must be unique across all
 * the files (a test checks).
 */
export const ITEMS = {
  ...CONSUMABLE_ITEMS,
  ...MATERIAL_ITEMS,
  ...WEAPON_ITEMS,
  ...FOOD_ITEMS,
  ...VEHICLE_ITEMS,
  ...MEDICINE_ITEMS,
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

/** Unique weapons (a tier with `unique`, weaponTiers.ts): only one of each exists at a time. */
export const UNIQUE_ITEM_IDS = ITEM_IDS.filter((id) => {
  const def: ItemDef = ITEMS[id];
  if (def.category !== 'weapon') return false;
  const tier: WeaponTierDef | undefined = WEAPON_TIERS[def.tier - 1];
  return tier?.unique === true;
});

/**
 * Items that can turn up by chance (locations, caravans, base supplies,
 * starting kits): everything except cooked-only meals, unique weapons
 * (which only an Armory holds) and cache-only items (the Serum).
 */
export const FINDABLE_ITEM_IDS = ITEM_IDS.filter(
  (id) =>
    !('cookedOnly' in ITEMS[id]) && !('cacheOnly' in ITEMS[id]) && !UNIQUE_ITEM_IDS.includes(id),
);

/** An item's definition, typed as the general ItemDef (handy for narrowing by category). */
export function itemDef(id: ItemId): ItemDef {
  return ITEMS[id];
}
