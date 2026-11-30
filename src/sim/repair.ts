import { produce } from 'immer';
import { ITEMS, itemDef } from '@/content';
import { gameOverBlock } from './gameOver';
import {
  compareWeapons,
  ensureEquipped,
  takeFromStack,
  type Human,
  type HumanId,
  type InventoryStack,
} from './humans';
import { addLog } from './log';
import type { GameState } from './state';

/**
 * Repairing weapons by hand (instant): a repair supply (a consumable with
 * `repairs`, e.g. a Whetstone for melee weapons) is used from a survivor's
 * inventory on one of their own weapons of that type. It goes to the
 * equipped weapon if that fits and isn't at full durability, otherwise to
 * the first weapon of that type (weapon order) that isn't. With no such
 * weapon nothing happens, and nothing is used.
 */

/** The inventory index of the weapon a repair item would fix, or null if none. */
export function repairTarget(human: Pick<Human, 'inventory'>, stackIndex: number): number | null {
  const supply = human.inventory[stackIndex];
  if (!supply) return null;
  const def = itemDef(supply.item);
  if (def.category !== 'consumable' || !def.repairs) return null;
  const { weaponType } = def.repairs;
  const fits = (s: InventoryStack) => {
    const w = itemDef(s.item);
    return (
      w.category === 'weapon' &&
      w.weaponType === weaponType &&
      (s.durability ?? w.durability) < w.durability
    );
  };
  const candidates = human.inventory
    .map((stack, index) => ({ stack, index }))
    .filter(({ stack }) => fits(stack));
  const equipped = candidates.find(({ stack }) => stack.equipped);
  if (equipped) return equipped.index;
  const first = candidates.sort((a, b) => compareWeapons(a.stack, b.stack) || a.index - b.index)[0];
  return first ? first.index : null;
}

/** Why the repair item at `stackIndex` can't be used, or null. */
export function canRepair(state: GameState, humanId: HumanId, stackIndex: number): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  const stack = human.inventory[stackIndex];
  if (!stack) return 'That item is gone.';
  const def = itemDef(stack.item);
  if (def.category !== 'consumable' || !def.repairs) return 'That doesn’t repair anything.';
  if (repairTarget(human, stackIndex) === null) {
    return `No ${def.repairs.weaponType === 'firearm' ? 'firearm' : `${def.repairs.weaponType} weapon`} here needs repairing.`;
  }
  return null;
}

/** Uses one repair item on its target weapon. Unchanged if not allowed (see canRepair). */
export function repairWeapon(state: GameState, humanId: HumanId, stackIndex: number): GameState {
  if (canRepair(state, humanId, stackIndex)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    const target = repairTarget(human, stackIndex);
    const supply = human.inventory[stackIndex];
    const weapon = target === null ? undefined : human.inventory[target];
    if (!supply || !weapon) return;
    const sDef = itemDef(supply.item);
    const wDef = itemDef(weapon.item);
    if (sDef.category !== 'consumable' || !sDef.repairs || wDef.category !== 'weapon') return;

    const before = weapon.durability ?? wDef.durability;
    const after = Math.min(wDef.durability, before + sDef.repairs.amount);
    const repaired = human.inventory.map((s, i) =>
      i === target ? { ...s, durability: after } : s,
    );
    // A broken weapon fixed while nothing is equipped gets picked up again.
    human.inventory = ensureEquipped(takeFromStack(repaired, stackIndex, 1).rest);
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${human.info.firstName} repaired their ${ITEMS[weapon.item].name} with ${sDef.name} (+${after - before} durability).`,
    });
  });
}
