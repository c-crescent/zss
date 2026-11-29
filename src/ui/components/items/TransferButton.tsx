import { useState } from 'react';
import { itemDef } from '@/content';
import { canDrop, itemDestination, type HumanId, type InventoryStack } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { middleAmount } from '../../itemLabels';
import { Tip } from '../Tip';
import { AmountPicker } from './AmountPicker';
import { MoveFooter, MovePopover } from './MovePopover';

interface TransferButtonProps {
  humanId: HumanId;
  stack: InventoryStack;
  /** Position of the stack in the survivor's inventory. */
  stackIndex: number;
}

/**
 * Red transfer icon on a survivor's item: puts items down wherever the
 * survivor is (the base, or the location they're at). A single item moves
 * straight away; for a stack of more, a slider picks how many. Disabled
 * while travelling, or when the move would break a rule.
 */
export function TransferButton({ humanId, stack, stackIndex }: TransferButtonProps) {
  const game = useGameStore((s) => s.game);
  const transferItem = useGameStore((s) => s.transferItem);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() => middleAmount(stack.quantity));

  const destination = itemDestination(game, humanId);
  const name = itemDef(stack.item).name;
  const label = destination ? `Move ${name} to ${destination.name}` : `Move ${name}`;
  const blocked = canDrop(game, humanId, stackIndex, 1); // can't move even one?
  const needsPicker = stack.quantity > 1;

  const button = (
    <button
      type="button"
      disabled={blocked !== null}
      onClick={needsPicker ? undefined : () => transferItem(humanId, stackIndex, 1)}
      aria-label={label}
      className="rounded p-0.5 text-danger hover:bg-danger/15 disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
        {/* Two arrows passing each other: "transfer". */}
        <path
          d="M2 5h10m-3-3 3 3-3 3M14 11H4m3-3-3 3 3 3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );

  if (blocked || !needsPicker) {
    return (
      <Tip content={blocked ?? label}>
        {/* Wrapper keeps the tooltip working while the button is disabled. */}
        <span tabIndex={blocked ? 0 : -1} className="inline-flex">
          {button}
        </span>
      </Tip>
    );
  }

  return (
    <MovePopover
      open={open}
      onOpenChange={(next) => {
        if (next) setAmount(middleAmount(stack.quantity));
        setOpen(next);
      }}
      trigger={button}
      title={label}
    >
      <AmountPicker max={stack.quantity} value={amount} onChange={setAmount} />
      <MoveFooter
        error={canDrop(game, humanId, stackIndex, amount)}
        label={`Move ${amount}`}
        onConfirm={() => {
          transferItem(humanId, stackIndex, amount);
          setOpen(false);
        }}
      />
    </MovePopover>
  );
}
