import { itemDef } from '@/content';
import { ensureEquipped, uniqueScale, type Human, type InventoryStack } from './humans';
import type { GameState } from './state';

/**
 * Self-mending weapons (`selfRepairPerTurn` on a weapon, e.g. Ame-no-Nuboko):
 * each turn they get that much durability back, up to their maximum,
 * wherever they are (carried, stored at the base, lying in a location, on a
 * caravan or a survivor waiting there). A broken one mends too, and is
 * equipped again if its owner has nothing else equipped.
 */

/** The stacks with any mended (a new array), or the same array if none needed it. */
function mend(inventory: InventoryStack[], holder?: Pick<Human, 'traits'>): InventoryStack[] {
  let changed = false;
  const out = inventory.map((s) => {
    const def = itemDef(s.item);
    if (def.category !== 'weapon' || !def.selfRepairPerTurn) return s;
    const now = s.durability ?? def.durability;
    if (now >= def.durability) return s;
    changed = true;
    // A Chosen One's Unique weapon mends faster.
    const amount = Math.round(def.selfRepairPerTurn * (holder ? uniqueScale(holder, def) : 1));
    return { ...s, durability: Math.min(def.durability, now + amount) };
  });
  return changed ? out : inventory;
}

/** Turn phase: every self-mending weapon in the run gets its durability back for the turn. */
export function selfRepairWeapons(draft: GameState): void {
  for (const human of draft.humans) {
    const mended = mend(human.inventory, human);
    if (mended !== human.inventory) human.inventory = ensureEquipped(mended);
  }
  draft.baseInventory = mend(draft.baseInventory);
  for (const l of draft.locations) {
    l.hidden.items = mend(l.hidden.items);
    if (l.hidden.npc) l.hidden.npc.human.inventory = mend(l.hidden.npc.human.inventory);
  }
  if (draft.caravan) draft.caravan.stock = mend(draft.caravan.stock);
  if (draft.radioRecruit) draft.radioRecruit.inventory = mend(draft.radioRecruit.inventory);
}
