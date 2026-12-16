import { maxReceivable, type Human, type InventoryStack } from '@/sim';
import { SurvivorName } from '../survivors/SurvivorName';

/**
 * Choose who takes an item, with how many each can carry. Survivors who can't
 * take any (too heavy, already have a vehicle) are shown but can't be picked.
 */
export function CarrierPicker({
  legend,
  name,
  people,
  stack,
  chosen,
  onChoose,
}: {
  legend: string;
  /** The radio group's name. */
  name: string;
  people: readonly Human[];
  stack: InventoryStack;
  chosen: string | null;
  onChoose: (humanId: string) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      {people.map((h) => {
        const most = maxReceivable(h, stack);
        return (
          <label
            key={h.id}
            className={`flex min-h-11 items-center gap-2.5 border-t border-hair px-1.5 py-1 last:border-b has-checked:bg-raised ${most === 0 ? 'text-faint' : 'cursor-pointer hover:bg-raised'}`}
          >
            <input
              type="radio"
              name={name}
              checked={chosen === h.id}
              disabled={most === 0}
              onChange={() => onChoose(h.id)}
              className="h-4.5 w-4.5 accent-accent"
            />
            <span className="min-w-0 flex-1 font-bold">
              <SurvivorName human={h} />
            </span>
            <span className="text-sm text-muted tabular-nums">
              {most === 0 ? "can't carry" : stack.quantity > 1 ? `up to ${most}` : ''}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
