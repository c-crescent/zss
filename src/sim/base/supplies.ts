import {
  BASE,
  BASE_RULES,
  CONSTRUCTION_MATERIALS,
  FINDABLE_ITEM_IDS,
  ITEMS,
  type ItemId,
} from '@/content';
import { addItem, type InventoryStack } from '../humans';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';

const isMaterial = (id: ItemId) => (CONSTRUCTION_MATERIALS as readonly ItemId[]).includes(id);

/**
 * The base's starting supplies for a new run, rolled from the seed's own
 * `base` stream:
 *   - a few random items (BASE.startingItems; never vehicles or materials)
 *   - then construction materials (BASE_RULES.startingMaterials), from their
 *     own `base/materials` stream
 */
export function startingBaseInventory(seed: string): InventoryStack[] {
  const rng = createRng(deriveSeed(seed, STREAMS.base));
  const { stacks, quantity } = BASE.startingItems;
  const pool = FINDABLE_ITEM_IDS.filter(
    (id) => ITEMS[id].category !== 'vehicle' && !isMaterial(id),
  );

  let inventory: InventoryStack[] = [];
  const count = Math.min(pool.length, rng.int(stacks.min, stacks.max));
  // Each item at most once, so a stack's quantity stays within the range.
  for (let i = 0; i < count; i++) {
    const item = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    if (item) inventory = addItem(inventory, item, rng.int(quantity.min, quantity.max), 0);
  }

  const materialsRng = createRng(deriveSeed(seed, `${STREAMS.base}/materials`));
  for (const material of CONSTRUCTION_MATERIALS) {
    const { min, max } = BASE_RULES.startingMaterials[material];
    inventory = addItem(inventory, material, materialsRng.int(min, max), 0);
  }
  return inventory;
}
