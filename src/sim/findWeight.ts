import { itemDef, type ItemId } from '@/content';
import { weaponFindWeight } from './humans';

/**
 * How likely an item is to be rolled, relative to others of its category,
 * wherever items are rolled by category (location loot, caravan stock):
 * a material's, consumable's or medicine's `findWeight` (default 1), a weapon's from its
 * tier (weaponFindWeight); anything else 1, equally likely.
 */
export function itemFindWeight(item: ItemId): number {
  const def = itemDef(item);
  if (def.category === 'material') return def.findWeight;
  if (def.category === 'consumable' || def.category === 'medicine') return def.findWeight ?? 1;
  return weaponFindWeight(item);
}
