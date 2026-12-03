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
import { TransferIcon } from './TransferIcon';
import { SurvivorName } from '../survivors/SurvivorName';

interface BaseMoveButtonProps {
  stack: InventoryStack;
  /** Position of the stack in the base inventory. */
  stackIndex: number;
}

/**
 * Move icon on a base item: choose which survivor at the base takes it, and
 * (for a stack of more than one) how many. Survivors who can't take any
 * (too heavy, already have a vehicle) are shown but can't be picked.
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
      trigger={
        <button
          type="button"
          aria-label={`Give ${name} to a survivor`}
          title={over ? GAME_OVER_REASON : `Give ${name} to a survivor`}
          disabled={over}
          className="rounded p-0.5 text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
        >
          <TransferIcon />
        </button>
      }
    >
      <fieldset className="space-y-1">
        <legend className="sr-only">Survivor</legend>
        {candidates.length === 0 && <p className="text-xs text-faint">Nobody is at the base.</p>}
        {candidates.map((h) => {
          const most = maxReceivable(h, stack);
          return (
            <label
              key={h.id}
              className={`flex items-center gap-2 rounded px-1.5 py-0.5 ${most === 0 ? 'text-faint' : 'cursor-pointer hover:bg-surface/60'}`}
            >
              <input
                type="radio"
                name={`give-${stackIndex}`}
                checked={chosen === h.id}
                disabled={most === 0}
                onChange={() => setHumanId(h.id)}
                className="accent-accent"
              />
              <span className="flex-1">
                <SurvivorName human={h} />
              </span>
              <span className="text-xs text-muted tabular-nums">
                {most === 0 ? "can't carry" : stack.quantity > 1 ? `up to ${most}` : ''}
              </span>
            </label>
          );
        })}
      </fieldset>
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
