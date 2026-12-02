import { Fragment } from 'react';
import { itemDef, SKILLS, UNIQUE_ITEM_IDS, type SkillId } from '@/content';
import { medicineBaseHealth, type InventoryStack } from '@/sim';
import { duration, formatKg } from '../../format';
import { categoryLabel, formatDollars, restoresLabel } from '../../itemLabels';
import { SLOT_LABEL } from '../../labels';

interface ItemTipProps {
  stack: InventoryStack;
  /** Turns until this stack spoils (food only). */
  turnsLeft?: number | undefined;
}

/** Tooltip body with everything about an item stack. */
export function ItemTip({ stack, turnsLeft }: ItemTipProps) {
  const def = itemDef(stack.item);
  const { quantity } = stack;
  return (
    <div className="space-y-1">
      <p>{def.description}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-muted tabular-nums">
        <dt>Type</dt>
        <dd className="text-ink">{categoryLabel(def)}</dd>
        {def.category === 'food' && (
          <>
            <dt>Restores</dt>
            <dd className="text-ink">{restoresLabel(def)}</dd>
            <dt>Keeps</dt>
            <dd className="text-ink">
              {def.expiresInTurns === undefined
                ? 'Never spoils'
                : turnsLeft === undefined
                  ? duration(def.expiresInTurns)
                  : `${duration(turnsLeft)} left`}
            </dd>
          </>
        )}
        {def.category === 'medicine' && (
          <>
            <dt>Heals</dt>
            <dd className="text-ink">
              {def.heals} trauma, +{medicineBaseHealth(def.heals)} health per use, plus the user’s
              Medicine skill
            </dd>
          </>
        )}
        {def.category === 'consumable' && def.teaches && (
          <>
            <dt>Teaches</dt>
            <dd className="text-ink">+1 {SKILLS[def.teaches].name} per use</dd>
          </>
        )}
        {(def.category === 'weapon' || def.category === 'vehicle') && (
          <>
            <dt>Durability</dt>
            <dd className="text-ink">
              {stack.durability ?? def.durability} / {def.durability}
            </dd>
          </>
        )}
        {def.category === 'weapon' && (
          <>
            <dt>Tier</dt>
            <dd className="text-ink">
              {UNIQUE_ITEM_IDS.includes(stack.item) ? 'Unique' : def.tier}
            </dd>
            <dt>Damage</dt>
            <dd className="text-ink">{def.damage}</dd>
            {def.dayDamageMultiplier !== undefined && (
              <>
                <dt>By day</dt>
                <dd className="text-success">
                  ×{def.dayDamageMultiplier} damage ({SLOT_LABEL.morning} and {SLOT_LABEL.afternoon}
                  )
                </dd>
              </>
            )}
            {def.selfRepairPerTurn !== undefined && (
              <>
                <dt>Mends</dt>
                <dd className="text-success">+{def.selfRepairPerTurn} durability every turn</dd>
              </>
            )}
            {def.needsDrainMultiplier !== undefined && (
              <>
                <dt>Needs</dt>
                <dd className="text-success">
                  Hunger and thirst fall {Math.round((1 - def.needsDrainMultiplier) * 100)}% slower
                  while equipped
                </dd>
              </>
            )}
            {def.healPerFight !== undefined && (
              <>
                <dt>Heals</dt>
                <dd className="text-success">
                  +{def.healPerFight} health every turn its wielder fights
                </dd>
              </>
            )}
            {def.damagePerTrauma !== undefined && (
              <>
                <dt>By trauma</dt>
                <dd className="text-success">+{def.damagePerTrauma} damage per trauma suffered</dd>
              </>
            )}
            {def.ageDamageYears !== undefined && (
              <>
                <dt>By age</dt>
                <dd className="text-success">
                  +1 damage per {def.ageDamageYears} years of the wielder’s age
                </dd>
              </>
            )}
            {Object.entries(def.skillBonus ?? {}).map(([skill, bonus]) => (
              <Fragment key={skill}>
                <dt>{SKILLS[skill as SkillId].name}</dt>
                <dd className="text-success">+{bonus} while equipped</dd>
              </Fragment>
            ))}
            {def.luckBonus !== undefined && (
              <>
                <dt>Luck</dt>
                <dd className="text-success">+{def.luckBonus} while equipped (past the maximum)</dd>
              </>
            )}
          </>
        )}
        {def.category === 'vehicle' && (
          <>
            <dt>Limit</dt>
            <dd className="text-ink">One per survivor</dd>
          </>
        )}
        <dt>Value</dt>
        <dd className="text-ink">
          {formatDollars(def.value)}
          {quantity > 1 && ` each (${formatDollars(def.value * quantity)})`}
        </dd>
        {def.category !== 'vehicle' && (
          <>
            <dt>Weight</dt>
            <dd className="text-ink">
              {quantity > 1
                ? `${quantity} × ${formatKg(def.weight)} = ${formatKg(def.weight * quantity)}`
                : formatKg(def.weight)}
            </dd>
          </>
        )}
      </dl>
    </div>
  );
}
