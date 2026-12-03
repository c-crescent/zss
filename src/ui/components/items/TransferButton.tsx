import { useState } from 'react';
import { itemDef } from '@/content';
import {
  canDrop,
  canDropAll,
  itemDestination,
  visitIsQuiet,
  type HumanId,
  type InventoryStack,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { middleAmount } from '../../itemLabels';
import { Tip } from '../Tip';
import { AmountPicker } from './AmountPicker';
import { MoveFooter, MovePopover } from './MovePopover';
import { TransferIcon } from './TransferIcon';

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
  const transferAll = useGameStore((s) => s.transferAll);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() => middleAmount(stack.quantity));

  const destination = itemDestination(game, humanId);
  const name = itemDef(stack.item).name;
  const label = destination ? `Move ${name} to ${destination.name}` : `Move ${name}`;
  const blocked = canDrop(game, humanId, stackIndex, 1); // can't move even one?
  // At the base or a quiet location, a whole kind of item can go down at once. A lone
  // single item still moves with one click: there's nothing else to gather.
  const human = game.humans.find((h) => h.id === humanId);
  const sameKind = human?.inventory.filter((s) => s.item === stack.item).length ?? 0;
  const quiet =
    (destination?.type === 'base' ||
      (destination?.type === 'location' && visitIsQuiet(game, destination.location.id))) &&
    (stack.quantity > 1 || sameKind > 1);
  const needsPicker = stack.quantity > 1;

  const button = (
    <button
      type="button"
      disabled={blocked !== null}
      onClick={needsPicker || quiet ? undefined : () => transferItem(humanId, stackIndex, 1)}
      aria-label={label}
      className="rounded p-0.5 text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
    >
      <TransferIcon />
    </button>
  );

  if (blocked || (!needsPicker && !quiet)) {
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
      {needsPicker && <AmountPicker max={stack.quantity} value={amount} onChange={setAmount} />}
      <MoveFooter
        error={canDrop(game, humanId, stackIndex, needsPicker ? amount : 1)}
        label={needsPicker ? `Move ${amount}` : 'Move'}
        extra={
          quiet
            ? {
                label: 'Move all similar',
                error: canDropAll(game, humanId, stack.item),
                onClick: () => {
                  transferAll(humanId, stack.item);
                  setOpen(false);
                },
              }
            : undefined
        }
        onConfirm={() => {
          transferItem(humanId, stackIndex, needsPicker ? amount : 1);
          setOpen(false);
        }}
      />
    </MovePopover>
  );
}
