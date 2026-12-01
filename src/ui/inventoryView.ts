import { ITEM_CATEGORY_IDS, itemDef, type ItemCategoryId } from '@/content';
import type { InventoryStack } from '@/sim';

/** What the base inventory list shows: every item, or one category. */
export type InventoryView = ItemCategoryId | 'all';

/** How many items (counting quantities) of each category are in `items`. */
export function categoryCounts(items: readonly InventoryStack[]): Record<ItemCategoryId, number> {
  const counts = Object.fromEntries(ITEM_CATEGORY_IDS.map((id) => [id, 0])) as Record<
    ItemCategoryId,
    number
  >;
  for (const s of items) counts[itemDef(s.item).category] += s.quantity;
  return counts;
}

/** The view that actually applies: a category that has run out of items falls back to showing everything. */
export function effectiveView(
  view: InventoryView,
  items: readonly InventoryStack[],
): InventoryView {
  return view === 'all' || categoryCounts(items)[view] > 0 ? view : 'all';
}
