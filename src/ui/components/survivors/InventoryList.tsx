import type { Human } from '@/sim';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { TransferButton } from '../items/TransferButton';

/**
 * Every item stack a survivor carries (in display order; see sortItems.ts),
 * each with a transfer button. Medicine names can be clicked to use one.
 */
export function InventoryList({ human }: { human: Human }) {
  if (human.inventory.length === 0) {
    return <p className="text-sm text-faint">Carrying nothing.</p>;
  }
  return (
    <ul className="space-y-0.5" aria-label="Inventory">
      {sortInventory(human.inventory).map(({ stack, index: i }) => (
        <ItemRow
          key={stackKey(stack, i)}
          stack={stack}
          usableBy={{ humanId: human.id, stackIndex: i }}
          action={<TransferButton humanId={human.id} stack={stack} stackIndex={i} />}
        />
      ))}
    </ul>
  );
}
