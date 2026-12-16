import { useState } from 'react';
import { itemDef } from '@/content';
import {
  canTakeAllFromBase,
  canTakeFromBase,
  GAME_OVER_REASON,
  humansAtBase,
  maxReceivable,
  type InventoryStack,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { middleAmount } from '../../itemLabels';
import { AmountPicker } from './AmountPicker';
import { MoveFooter, MovePopover } from './MovePopover';
import { CarrierPicker } from './CarrierPicker';
import { ButtonTip } from '../ButtonTip';

interface BaseMoveButtonProps {
  stack: InventoryStack;
  /** Position of the stack in the base inventory. */
  stackIndex: number;
}

/**
 * Give, on a base item: choose which survivor at the base takes it, and
 * (for a stack of more than one) how many.
 */
export function BaseMoveButton({ stack, stackIndex }: BaseMoveButtonProps) {
  const game = useGameStore((s) => s.game);
  const takeFromBase = useGameStore((s) => s.takeFromBase);
  const takeAllFromBase = useGameStore((s) => s.takeAllFromBase);
  const over = useGameOver();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() => middleAmount(stack.quantity));
  const [humanId, setHumanId] = useState<string | null>(null);

  const name = itemDef(stack.item).name;
  const candidates = humansAtBase(game);
  const firstAble = candidates.find((h) => maxReceivable(h, stack) > 0)?.id ?? null;
  const chosen = humanId ?? firstAble;

  const error = !chosen
    ? candidates.length === 0
      ? 'Nobody is at the base.'
      : 'Nobody here can carry this.'
    : canTakeFromBase(game, stackIndex, chosen, amount);

  const button = (
    <button
      type="button"
      aria-label={`Give ${name} to a survivor`}
      disabled={over}
      className="btn btn-sm btn-line"
    >
      Give
    </button>
  );
  if (over) {
    return (
      <ButtonTip content={GAME_OVER_REASON} disabled>
        {button}
      </ButtonTip>
    );
  }

  return (
    <MovePopover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setAmount(middleAmount(stack.quantity));
          setHumanId(null);
        }
        setOpen(next);
      }}
      title={`Give ${name} to…`}
      trigger={button}
    >
      {candidates.length > 0 && (
        <CarrierPicker
          legend="Survivor"
          name={`give-${stackIndex}`}
          people={candidates}
          stack={stack}
          chosen={chosen}
          onChoose={setHumanId}
        />
      )}
      {stack.quantity > 1 && (
        <AmountPicker max={stack.quantity} value={amount} onChange={setAmount} />
      )}
      <MoveFooter
        error={error}
        label={stack.quantity > 1 ? `Give ${amount}` : 'Give'}
        extra={{
          label: 'Give all similar',
          error: chosen ? canTakeAllFromBase(game, chosen, stack.item) : error,
          onClick: () => {
            if (!chosen) return;
            takeAllFromBase(chosen, stack.item);
            setOpen(false);
          },
        }}
        onConfirm={() => {
          if (!chosen) return;
          takeFromBase(stackIndex, chosen, stack.quantity > 1 ? amount : 1);
          setOpen(false);
        }}
      />
    </MovePopover>
  );
}
