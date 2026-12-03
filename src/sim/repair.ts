import { produce } from 'immer';
import { ITEMS, itemDef } from '@/content';
import { gameOverBlock } from './gameOver';
import {
  compareWeapons,
  ensureEquipped,
  takeFromStack,
  traitMod,
  withPercent,
  type Human,
  type HumanId,
  type InventoryStack,
} from './humans';
import { addLog } from './log';
import type { GameState } from './state';

/**
 * Repairing by hand (instant): a repair supply (a consumable with `repairs`)
 * is used from a survivor's inventory on something of their own.
 *   - Weapon supplies (e.g. a Whetstone for melee weapons) go to the
 *     equipped weapon if it's that type and isn't at full durability,
 *     otherwise to the first weapon of that type (weapon order) that isn't.
 *   - Vehicle supplies (a Gas Can) go to the survivor's vehicle (they have
 *     at most one), even one at 0 durability, if it isn't full.
 * With nothing to fix nothing happens, and nothing is used.
 */

/** The inventory index of the weapon a repair item would fix, or null if none. */
export function repairTarget(human: Pick<Human, 'inventory'>, stackIndex: number): number | null {
  const supply = human.inventory[stackIndex];
  if (!supply) return null;
  const def = itemDef(supply.item);
  if (def.category !== 'consumable' || !def.repairs) return null;
  const { target } = def.repairs;
  const fits = (s: InventoryStack) => {
    const w = itemDef(s.item);
    const matches =
      target === 'vehicle'
        ? w.category === 'vehicle'
        : w.category === 'weapon' && w.weaponType === target;
    return matches && 'durability' in w && (s.durability ?? w.durability) < w.durability;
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
    const { target } = def.repairs;
    if (target === 'vehicle') return 'No vehicle here needs refuelling.';
    return `No ${target === 'firearm' ? 'firearm' : `${target} weapon`} here needs repairing.`;
  }
  return null;
}

/** Uses one repair item on its target weapon or vehicle. Unchanged if not allowed (see canRepair). */
export function repairWeapon(state: GameState, humanId: HumanId, stackIndex: number): GameState {
  if (canRepair(state, humanId, stackIndex)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    const target = repairTarget(human, stackIndex);
    const supply = human.inventory[stackIndex];
    const fixed = target === null ? undefined : human.inventory[target];
    if (!supply || !fixed) return;
    const sDef = itemDef(supply.item);
    const fDef = itemDef(fixed.item);
    if (sDef.category !== 'consumable' || !sDef.repairs) return;
    if (fDef.category !== 'weapon' && fDef.category !== 'vehicle') return;

    const before = fixed.durability ?? fDef.durability;
    // Careful Armourer: weapon supplies restore more in their hands.
    const amount =
      fDef.category === 'weapon'
        ? withPercent(sDef.repairs.amount, traitMod(human, 'repairPercent'))
        : sDef.repairs.amount;
    const after = Math.min(fDef.durability, before + amount);
    const repaired = human.inventory.map((s, i) =>
      i === target ? { ...s, durability: after } : s,
    );
    // A broken weapon fixed while nothing is equipped gets picked up again.
    human.inventory = ensureEquipped(takeFromStack(repaired, stackIndex, 1).rest);
    const verb = fDef.category === 'vehicle' ? 'refuelled' : 'repaired';
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `${human.info.firstName} ${verb} their ${ITEMS[fixed.item].name} with ${sDef.name} (+${after - before} durability).`,
    });
  });
}
