import { BASE_RULES, FACILITY_EFFECTS, ITEMS, itemDef, type ItemId } from '@/content';
import type { InventoryStack } from './humans';
import type { GameState } from './state';

/**
 * Base storage space. The base holds BASE_RULES.storageCapacityKg, plus
 * FACILITY_EFFECTS.logistics.storageKgPerLevel per Storage Area level.
 * Vehicles don't count (they need parking instead, see base/parking.ts).
 * The player can't move items in past it (canDrop, canStoreMaterials,
 * canTrade) and the Well and Garden produce nothing while there's no room.
 * Things that can't be refused (a survivor's belongings when they die,
 * materials refunded by a cancelled build, a cooked meal) still go in, even
 * over the limit.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Weight (kg) of stacks that take up storage space: everything but vehicles. */
export function storageWeight(items: readonly InventoryStack[]): number {
  return round2(
    items
      .filter((s) => itemDef(s.item).category !== 'vehicle')
      .reduce((sum, s) => sum + ITEMS[s.item].weight * s.quantity, 0),
  );
}

/** How much (kg) base storage holds. */
export function storageCapacity(state: Pick<GameState, 'base'>): number {
  const built = state.base.facilities.includes('logistics');
  const level = built ? (state.base.levels.logistics ?? 1) : 0;
  return BASE_RULES.storageCapacityKg + level * FACILITY_EFFECTS.logistics.storageKgPerLevel;
}

/** Weight (kg) in base storage now. */
export const storedWeight = (state: Pick<GameState, 'baseInventory'>) =>
  storageWeight(state.baseInventory);

/** Room (kg) left in base storage (0 when it's at or over the limit). */
export function storageRoom(state: Pick<GameState, 'base' | 'baseInventory'>): number {
  return Math.max(0, round2(storageCapacity(state) - storedWeight(state)));
}

/** Whether `quantity` of `item` fits in base storage now. */
export function fitsInStorage(
  state: Pick<GameState, 'base' | 'baseInventory'>,
  item: ItemId,
  quantity: number,
): boolean {
  return storageWeight([{ item, quantity }]) <= storageRoom(state);
}

/** "Base storage is full: room for 12 kg more.", for a refusal. */
export function storageFullReason(state: Pick<GameState, 'base' | 'baseInventory'>): string {
  return `Base storage is full: room for ${storageRoom(state)} kg more (of ${storageCapacity(state)} kg).`;
}
