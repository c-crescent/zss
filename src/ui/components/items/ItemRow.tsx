import { useRef, type ReactNode } from 'react';
import {
  itemDef,
  SKILLS,
  WEAPON_TYPES,
  type ItemDef,
  type ItemId,
  type MedicineItemDef,
} from '@/content';
import {
  canApplyMedicine,
  canEatFood,
  canEquipWeapon,
  canApplySkillItem,
  canRepair,
  foodGain,
  foodReliefFor,
  isDrink,
  repairTarget,
  type GameState,
  type Human,
  medicineEffect,
  skillValue,
  weaponDamage,
  type HumanId,
  type InventoryStack,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration, formatKg, whole } from '../../format';
import { barTone } from '../../barTone';
import { categoryLabel, SPOILING_SOON_TURNS, tierTextClass } from '../../itemLabels';
import { Tip } from '../Tip';
import { ItemTip } from './ItemTip';

interface ItemRowProps {
  stack: InventoryStack;
  /** Smaller text and no weight column (for location cards). */
  compact?: boolean;
  /** Shows the weight column even when compact (e.g. to compare loads in the location panel). */
  showWeight?: boolean;
  /** A button shown at the end of the row, e.g. transfer. */
  action?: ReactNode;
  /**
   * For a survivor's own inventory: their id and the stack's index there
   * (the stored index, not the display position). Medicine, food, repair and
   * skill item names then become buttons that use one, weapon names buttons
   * that equip it; the equipped
   * weapon shows a green (E), and weapon damage shows as base + their skill.
   */
  usableBy?: { humanId: HumanId; stackIndex: number };
}

/**
 * One item stack: name (hover for details), count, category tag, how long
 * food has left, and total weight (not for vehicles, which weigh nothing;
 * clicking it does the row's action, like moving the item).
 * Used for survivors, the base and scouted locations.
 */
export function ItemRow({
  stack,
  compact = false,
  showWeight = false,
  action,
  usableBy,
}: ItemRowProps) {
  const turnsElapsed = useGameStore((s) => s.game.turnsElapsed);
  const game = useGameStore((s) => s.game);
  const actionRef = useRef<HTMLSpanElement>(null);
  const takeMedicine = useGameStore((s) => s.takeMedicine);
  const eat = useGameStore((s) => s.eat);
  const equip = useGameStore((s) => s.equipWeapon);
  const repairWith = useGameStore((s) => s.repairWith);
  const study = useGameStore((s) => s.study);
  const owner = usableBy && game.humans.find((h) => h.id === usableBy.humanId);
  // At this turn, so a weapon stronger by day (Galatine) shows its daytime damage.
  const damage = owner ? weaponDamage(owner, stack, turnsElapsed) : null;
  const def = itemDef(stack.item);
  const turnsLeft =
    stack.expiresAtTurn === undefined ? undefined : stack.expiresAtTurn - turnsElapsed;
  const spoilingSoon = turnsLeft !== undefined && turnsLeft <= SPOILING_SOON_TURNS;

  return (
    <li className={`flex items-baseline gap-2 ${compact ? 'text-xs' : 'text-sm'}`}>
      {usableBy && def.category === 'medicine' ? (
        <ClickableName
          name={def.name}
          label={`Use ${def.name}`}
          details={<ItemTip stack={stack} turnsLeft={turnsLeft} />}
          blocked={canApplyMedicine(game, usableBy.humanId, usableBy.stackIndex)}
          hint={owner ? medicineHint(game, def, owner) : ''}
          onClick={() => takeMedicine(usableBy.humanId, usableBy.stackIndex)}
        />
      ) : usableBy && owner && def.category === 'consumable' && def.repairs ? (
        <ClickableName
          name={def.name}
          label={`${def.repairs.target === 'vehicle' ? 'Refuel' : 'Repair'} with ${def.name}`}
          details={<ItemTip stack={stack} turnsLeft={turnsLeft} />}
          blocked={canRepair(game, usableBy.humanId, usableBy.stackIndex)}
          hint={repairHint(owner, usableBy.stackIndex, def.repairs.amount)}
          onClick={() => repairWith(usableBy.humanId, usableBy.stackIndex)}
        />
      ) : usableBy && owner && def.category === 'consumable' && def.teaches ? (
        <ClickableName
          name={def.name}
          label={`Study ${def.name}`}
          details={<ItemTip stack={stack} turnsLeft={turnsLeft} />}
          blocked={canApplySkillItem(game, usableBy.humanId, usableBy.stackIndex)}
          hint={`Click to study it: +1 ${SKILLS[def.teaches].name} (now ${skillValue(owner, def.teaches)}). Used up.`}
          onClick={() => study(usableBy.humanId, usableBy.stackIndex)}
        />
      ) : usableBy && def.category === 'food' ? (
        <ClickableName
          name={def.name}
          label={`${isDrink(stack.item) ? 'Drink' : 'Eat'} ${def.name}`}
          details={<ItemTip stack={stack} turnsLeft={turnsLeft} />}
          blocked={canEatFood(game, usableBy.humanId, usableBy.stackIndex)}
          hint={foodHint(game, usableBy.humanId, stack.item)}
          onClick={() => eat(usableBy.humanId, usableBy.stackIndex)}
        />
      ) : usableBy && def.category === 'weapon' && !stack.equipped ? (
        <ClickableName
          name={def.name}
          tone={tierTextClass(stack.item)}
          label={`Equip ${def.name}`}
          details={<ItemTip stack={stack} turnsLeft={turnsLeft} />}
          blocked={canEquipWeapon(game, usableBy.humanId, usableBy.stackIndex)}
          hint="Click to equip: they fight with this from now on."
          onClick={() => equip(usableBy.humanId, usableBy.stackIndex)}
        />
      ) : (
        <Tip content={<ItemTip stack={stack} turnsLeft={turnsLeft} />}>
          <span tabIndex={0} className={`cursor-help ${tierTextClass(stack.item) ?? ''}`}>
            {def.name}
          </span>
        </Tip>
      )}
      {stack.equipped && (
        <span className="text-xs font-semibold text-success" title="Equipped: fights with this">
          (E)
        </span>
      )}
      {/* Weapons and vehicles never stack: show durability (and damage) instead of a count. */}
      {def.category === 'weapon' || def.category === 'vehicle' ? (
        <span
          className={`text-xs whitespace-nowrap tabular-nums ${barTone(stack.durability ?? def.durability, def.durability) === 'ok' ? 'text-muted' : 'text-warn'}`}
          data-testid="durability"
          aria-label={`Durability ${whole(stack.durability ?? def.durability)} of ${def.durability}`}
          title="Durability: current / max"
        >
          {whole(stack.durability ?? def.durability)}/{def.durability}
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
          aria-label={
            damage
              ? `Damage ${damage.base} + ${weaponSkillName(def)} ${damage.skill}`
              : `Damage ${def.damage}`
          }
          title={
            damage
              ? `Base damage + ${weaponSkillName(def)} = ${damage.total} (their fight score with it)`
              : 'Damage'
          }
        >
          {damage ? `${damage.base} + ${damage.skill}` : def.damage} dmg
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
        {(!compact || showWeight) && def.category !== 'vehicle' && (
          // A bigger target for the row's move: clicking the weight presses
          // the action button (the button stays the keyboard control).
          <span
            className={`text-muted tabular-nums ${action ? 'cursor-pointer hover:text-ink' : ''}`}
            data-testid="item-weight"
            onClick={() => {
              const button = actionRef.current?.querySelector('button');
              if (button && !button.disabled) button.click();
            }}
          >
            {formatKg(def.weight * stack.quantity)}
          </span>
        )}
        <span ref={actionRef} className="contents">
          {action}
        </span>
      </span>
    </li>
  );
}

/** "Click to use one: −1 trauma, +27 health (15 × trauma healed + Medicine = 15 × 1 + 12)." */
/** "Click to eat one: +25 hunger." (with the Dining Area's bonus when it applies) */
function foodHint(game: GameState, humanId: HumanId, item: ItemId): string {
  const gain = foodGain(game, humanId, item);
  const relief = foodReliefFor(game, humanId, item);
  const parts = [
    gain.hunger > 0 ? `+${gain.hunger} hunger` : null,
    gain.thirst > 0 ? `+${gain.thirst} thirst` : null,
    relief.stamina > 0 ? `+${relief.stamina} stamina` : null,
    relief.stress > 0 ? `−${relief.stress} stress` : null,
  ].filter((p) => p !== null);
  return `Click to ${isDrink(item) ? 'drink' : 'eat'} one: ${parts.join(', ')}.`;
}

function medicineHint(game: GameState, def: MedicineItemDef, user: Human): string {
  if (def.treatsInfection) {
    return 'Click to use one: holds the infection back for about 2 days (never cures it).';
  }
  if (def.curesInfection) return 'Click to use one: cures the infection, at any stage.';
  const e = medicineEffect(game, user, def.heals);
  const clean = def.cleansWounds ? ' It also tries to clean a fresh bite.' : '';
  return `Click to use one: −${e.trauma} trauma, +${e.health} health (${e.formula} = ${e.working}).${clean}`;
}

/** "Click to repair: +25 durability to their Crowbar." (or "Click to refuel: …" for a vehicle) */
function repairHint(owner: Human, stackIndex: number, amount: number): string {
  const target = repairTarget(owner, stackIndex);
  const fixed = target === null ? undefined : owner.inventory[target];
  if (!fixed) return '';
  const def = itemDef(fixed.item);
  const verb = def.category === 'vehicle' ? 'refuel' : 'repair';
  return `Click to ${verb}: +${amount} durability to their ${def.name}.`;
}

/** The skill a weapon uses, by name (e.g. "Melee Weapons"). */
function weaponSkillName(def: Extract<ItemDef, { category: 'weapon' }>): string {
  return SKILLS[WEAPON_TYPES[def.weaponType].skill].name;
}

/** An item name in a survivor's inventory that does something when clicked (use, equip). */
function ClickableName({
  name,
  tone = null,
  label,
  details,
  blocked,
  hint,
  onClick,
}: {
  name: string;
  /** A colour class for the name (a weapon's tier) instead of the accent colour. */
  tone?: string | null;
  label: string;
  details: ReactNode;
  blocked: string | null;
  hint: string;
  onClick: () => void;
}) {
  return (
    <Tip
      content={
        <div className="space-y-1">
          {details}
          <p className={blocked ? 'text-warn' : 'text-accent'}>{blocked ?? hint}</p>
        </div>
      }
    >
      {/* Wrapper keeps the tooltip working while the button is disabled. */}
      <span tabIndex={blocked ? 0 : -1} className="inline-flex">
        <button
          type="button"
          disabled={blocked !== null}
          onClick={onClick}
          aria-label={label}
          className={`underline decoration-dotted underline-offset-2 disabled:cursor-not-allowed disabled:no-underline ${
            tone ? `${tone} hover:brightness-125` : 'text-accent hover:text-ink disabled:text-ink'
          }`}
        >
          {name}
        </button>
      </span>
    </Tip>
  );
}
