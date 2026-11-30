import { itemDef, type ItemDef } from '@/content';
import { foodKind } from './itemLabels';
import { WEAPON_TYPE_ORDER, type InventoryStack } from '@/sim';

/**
 * Display order for inventories (survivors, the base, locations):
 *   1. weapons: firearms, then ranged, then melee; within each, highest
 *      damage first
 *   2. medicine
 *   3. food: what restores both hunger and thirst, then hunger only, then
 *      thirst only; within each, the most restored first (for "both", the
 *      two amounts added together)
 *   4. vehicles
 *   5. consumables
 *   6. materials
 * Remaining ties are broken alphabetically by name; identical items keep
 * the order they're stored in.
 *
 * Only the display is sorted. Each entry keeps its `index` in the stored
 * inventory, which is what actions like moving items need.
 */

/** Position of an item's group in the list. Lower comes first. */
function group(def: ItemDef): number {
  switch (def.category) {
    case 'weapon':
      // Same order as equipping picks weapons in (WEAPON_TYPE_ORDER in the sim).
      return WEAPON_TYPE_ORDER.indexOf(def.weaponType);
    case 'medicine':
      return 3;
    case 'food':
      return { both: 4, hunger: 5, thirst: 6 }[foodKind(def)];
    case 'vehicle':
      return 7;
    case 'consumable':
      return 8;
    case 'material':
      return 9;
  }
}

/** Within a group, higher first: weapons by damage, food by amount restored. */
function withinGroup(def: ItemDef): number {
  if (def.category === 'weapon') return -def.damage;
  if (def.category === 'food') return -((def.restores.hunger ?? 0) + (def.restores.thirst ?? 0));
  return 0;
}

export interface SortedStack {
  stack: InventoryStack;
  /** Where the stack is in the stored inventory. */
  index: number;
}

export function sortInventory(inventory: readonly InventoryStack[]): SortedStack[] {
  return inventory
    .map((stack, index) => ({ stack, index }))
    .sort((a, b) => {
      const da = itemDef(a.stack.item);
      const db = itemDef(b.stack.item);
      return (
        group(da) - group(db) ||
        withinGroup(da) - withinGroup(db) ||
        da.name.localeCompare(db.name) ||
        a.index - b.index
      );
    });
}
