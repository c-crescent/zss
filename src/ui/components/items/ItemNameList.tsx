import { Fragment } from 'react';
import { ITEMS } from '@/content';
import type { InventoryStack } from '@/sim';
import { tierTextClass } from '../../itemLabels';

/**
 * "Crowbar, Bandages ×2" like itemList(), but each weapon name in its tier's
 * colour, for lists of items in running text (recruits, starting packages).
 */
export function ItemNameList({ stacks }: { stacks: readonly InventoryStack[] }) {
  const counts = new Map<InventoryStack['item'], number>();
  for (const s of stacks) counts.set(s.item, (counts.get(s.item) ?? 0) + s.quantity);
  return (
    <>
      {[...counts].map(([item, n], i) => (
        <Fragment key={item}>
          {i > 0 && ', '}
          <span className={tierTextClass(item) ?? undefined}>{ITEMS[item].name}</span>
          {n > 1 && ` ×${n}`}
        </Fragment>
      ))}
    </>
  );
}
