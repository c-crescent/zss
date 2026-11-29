import type { ReactNode } from 'react';
import { itemDef } from '@/content';
import type { InventoryStack } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration, formatKg } from '../../format';
import { barTone } from '../../barTone';
import { categoryLabel, SPOILING_SOON_TURNS } from '../../itemLabels';
import { Tip } from '../Tip';
import { ItemTip } from './ItemTip';

interface ItemRowProps {
  stack: InventoryStack;
  /** Smaller text and no weight column (for location cards). */
  compact?: boolean;
  /** A button shown at the end of the row, e.g. transfer. */
  action?: ReactNode;
}

/**
 * One item stack: name (hover for details), count, category tag, how long
 * food has left, and total weight (not for vehicles, which weigh nothing).
 * Used for survivors, the base and scouted locations.
 */
export function ItemRow({ stack, compact = false, action }: ItemRowProps) {
  const turnsElapsed = useGameStore((s) => s.game.turnsElapsed);
  const def = itemDef(stack.item);
  const turnsLeft =
    stack.expiresAtTurn === undefined ? undefined : stack.expiresAtTurn - turnsElapsed;
  const spoilingSoon = turnsLeft !== undefined && turnsLeft <= SPOILING_SOON_TURNS;

  return (
    <li className={`flex items-baseline gap-2 ${compact ? 'text-xs' : 'text-sm'}`}>
      <Tip content={<ItemTip stack={stack} turnsLeft={turnsLeft} />}>
        <span tabIndex={0} className="cursor-help">
          {def.name}
        </span>
      </Tip>
      {/* Weapons and vehicles never stack: show durability (and damage) instead of a count. */}
      {def.category === 'weapon' || def.category === 'vehicle' ? (
        <span
          className={`text-xs whitespace-nowrap tabular-nums ${barTone(stack.durability ?? def.durability, def.durability) === 'ok' ? 'text-muted' : 'text-warn'}`}
          data-testid="durability"
          aria-label={`Durability ${stack.durability ?? def.durability} of ${def.durability}`}
          title="Durability: current / max"
        >
          {stack.durability ?? def.durability}/{def.durability}
        </span>
      ) : (
        <span className="text-xs text-muted tabular-nums" aria-label={`Quantity ${stack.quantity}`}>
          ×{stack.quantity}
        </span>
      )}
      {def.category === 'weapon' && (
        <span
          className="text-xs whitespace-nowrap text-danger tabular-nums"
          data-testid="damage"
          aria-label={`Damage ${def.damage}`}
          title="Damage"
        >
          {def.damage} dmg
        </span>
      )}
      <span className="rounded bg-raised px-1.5 text-[10px] tracking-wide whitespace-nowrap text-muted uppercase">
        {categoryLabel(def)}
      </span>
      {turnsLeft !== undefined && (
        <span
          className={`text-[10px] whitespace-nowrap tabular-nums ${spoilingSoon ? 'text-warn' : 'text-faint'}`}
          data-testid="spoils-in"
        >
          spoils in {duration(turnsLeft)}
        </span>
      )}
      <span className="ml-auto flex items-baseline gap-2">
        {!compact && def.category !== 'vehicle' && (
          <span className="text-muted tabular-nums" data-testid="item-weight">
            {formatKg(def.weight * stack.quantity)}
          </span>
        )}
        {action}
      </span>
    </li>
  );
}
