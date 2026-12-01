import { ITEM_CATEGORY_IDS } from '@/content';
import type { InventoryStack } from '@/sim';
import { categoryCounts, effectiveView, type InventoryView } from '../../inventoryView';
import { CATEGORY_PLURAL } from '../../labels';

interface InventoryFilterProps {
  items: readonly InventoryStack[];
  view: InventoryView;
  onChange: (view: InventoryView) => void;
}

/**
 * Chips above the base inventory: All, then each type that has something
 * stored, with how many. Pick one to list only that type; pick it again (or All)
 * for everything. Only the display is filtered.
 */
export function InventoryFilter({ items, view, onChange }: InventoryFilterProps) {
  const counts = categoryCounts(items);
  const total = items.reduce((sum, s) => sum + s.quantity, 0);
  const active = effectiveView(view, items);
  const chips: { id: InventoryView; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: total },
    ...ITEM_CATEGORY_IDS.filter((id) => counts[id] > 0).map((id) => ({
      id,
      label: CATEGORY_PLURAL[id],
      count: counts[id],
    })),
  ];

  return (
    <div role="group" aria-label="Filter inventory by type" className="mb-2 flex flex-wrap gap-1">
      {chips.map(({ id, label, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          onClick={() => onChange(active === id ? 'all' : id)}
          className={`rounded-full border px-2 py-0.5 text-xs ${
            active === id
              ? 'border-accent bg-accent/20 text-ink'
              : 'border-line text-muted hover:text-ink'
          }`}
        >
          {label} <span className="tabular-nums opacity-70">{count}</span>
        </button>
      ))}
    </div>
  );
}
