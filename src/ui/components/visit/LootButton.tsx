import { useState } from 'react';
import { itemDef } from '@/content';
import {
  alertChance,
  canLoot,
  canLootAll,
  foeAt,
  lootBlock,
  maxReceivable,
  visitIsQuiet,
  type ActiveVisit,
  type InventoryStack,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { middleAmount } from '../../itemLabels';
import { AmountPicker } from '../items/AmountPicker';
import { MoveFooter, MovePopover } from '../items/MovePopover';
import { Tip } from '../Tip';
import { SurvivorName } from '../survivors/SurvivorName';
import { whole } from '../../format';

interface LootButtonProps {
  visit: ActiveVisit;
  stack: InventoryStack;
  /** Position of the stack in the location's items. */
  stackIndex: number;
}

/**
 * Take an item from the location: choose who carries it and how many. Shows
 * the chance of alerting the horde. Disabled while the horde is alerted or a
 * hostile survivor is there.
 */
export function LootButton({ visit, stack, stackIndex }: LootButtonProps) {
  const game = useGameStore((s) => s.game);
  const loot = useGameStore((s) => s.loot);
  const lootAll = useGameStore((s) => s.lootAll);
  const over = useGameOver();
  const turn = useGameStore((s) => s.game.turnsElapsed);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() => middleAmount(stack.quantity));
  const [humanId, setHumanId] = useState<string | null>(null);

  const name = itemDef(stack.item).name;
  const locationId = visit.location.id;
  const firstAble = visit.party.find((h) => maxReceivable(h, stack) > 0)?.id ?? null;
  const chosen = humanId ?? firstAble;
  const alert = alertChance(
    visit.location.hidden.zombies,
    visit.party,
    turn,
    foeAt(game, visit.location),
  );
  const quantity = stack.quantity > 1 ? amount : 1;

  // An alerted horde or a hostile survivor stops all looting; game over is
  // handled by `over` below.
  const blocked = over ? null : lootBlock(game, locationId);
  if (blocked) {
    return (
      <Tip content={blocked}>
        <span tabIndex={0} className="inline-flex">
          <button
            type="button"
            disabled
            aria-label={`Take ${name}`}
            className="rounded px-1.5 text-xs text-faint"
          >
            Take
          </button>
        </span>
      </Tip>
    );
  }

  const error = !chosen
    ? 'Nobody here can carry this.'
    : canLoot(game, locationId, stackIndex, chosen, quantity);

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
      title={`Take ${name}`}
      trigger={
        <button
          type="button"
          aria-label={`Take ${name}`}
          disabled={over}
          className="rounded border border-accent px-1.5 text-xs text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
        >
          Take
        </button>
      }
    >
      <fieldset className="space-y-1">
        <legend className="sr-only">Who carries it</legend>
        {visit.party.map((h) => {
          const most = maxReceivable(h, stack);
          return (
            <label
              key={h.id}
              className={`flex items-center gap-2 rounded px-1.5 py-0.5 ${most === 0 ? 'text-faint' : 'cursor-pointer hover:bg-surface/60'}`}
            >
              <input
                type="radio"
                name={`loot-${locationId}-${stackIndex}`}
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
      <p className={`text-xs ${alert.result > 0 ? 'text-warn' : 'text-success'}`}>
        {whole(alert.result)}% chance to alert the horde
      </p>
      <MoveFooter
        error={error}
        label={stack.quantity > 1 ? `Take ${amount}` : 'Take'}
        extra={
          visitIsQuiet(game, locationId)
            ? {
                label: 'Take all similar',
                error: !chosen
                  ? 'Nobody here can carry this.'
                  : canLootAll(game, locationId, chosen, stack.item),
                onClick: () => {
                  if (!chosen) return;
                  lootAll(locationId, chosen, stack.item);
                  setOpen(false);
                },
              }
            : undefined
        }
        onConfirm={() => {
          if (!chosen) return;
          loot(locationId, stackIndex, chosen, quantity);
          setOpen(false);
        }}
      />
    </MovePopover>
  );
}
