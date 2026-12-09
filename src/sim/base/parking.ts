import { BASE_RULES, FACILITY_EFFECTS, itemDef } from '@/content';
import { takeFromStack, type Human, type HumanId, type InventoryStack } from '../humans';
import { addLog } from '../log';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';
import { facilityLevel } from './building';

/**
 * Parking. The base has room for BASE_RULES.startingParkingSpaces vehicles,
 * plus FACILITY_EFFECTS.logistics.parkingSpacesPerLevel for each Storage Area
 * level. Parked vehicles are the ones in base storage and carried by
 * survivors at the base. With no room left the caravan won't sell more
 * (canTrade), and a group coming home leaves behind whatever won't fit
 * (parkReturningVehicles).
 */

const isVehicle = (stack: InventoryStack) => itemDef(stack.item).category === 'vehicle';

/** Vehicles in a list of stacks. */
export const vehicleCount = (items: readonly InventoryStack[]) =>
  items.filter(isVehicle).reduce((n, s) => n + s.quantity, 0);

/** How many vehicles the base has room for. */
export function parkingCapacity(state: Pick<GameState, 'base'>): number {
  return (
    BASE_RULES.startingParkingSpaces +
    facilityLevel(state, 'logistics') * FACILITY_EFFECTS.logistics.parkingSpacesPerLevel
  );
}

/** Vehicles parked at the base: in its storage, and carried by survivors there. */
export function vehiclesAtBase(state: GameState): number {
  return (
    vehicleCount(state.baseInventory) +
    humansAtBase(state).reduce((n, h) => n + vehicleCount(h.inventory), 0)
  );
}

const durabilityOf = (stack: InventoryStack) => {
  const def = itemDef(stack.item);
  return stack.durability ?? (def.category === 'vehicle' ? def.durability : 0);
};

/**
 * Turn phase, right after missions bring survivors home: `returned` (just
 * back at the base) keep as many of their vehicles as there's room for,
 * besides what's already parked, best durability first (roster order on a
 * tie). The rest are left behind, and each is logged.
 */
export function parkReturningVehicles(draft: GameState, returned: readonly HumanId[]): void {
  if (returned.length === 0) return;
  const back = new Set(returned);
  const group = humansAtBase(draft).filter((h) => back.has(h.id));
  const already = vehiclesAtBase(draft) - group.reduce((n, h) => n + vehicleCount(h.inventory), 0);
  let room = Math.max(0, parkingCapacity(draft) - already);

  const brought = group
    .flatMap((human, order) =>
      human.inventory.flatMap((stack, index) =>
        isVehicle(stack) ? [{ human, stack, index, order }] : [],
      ),
    )
    .sort((a, b) => durabilityOf(b.stack) - durabilityOf(a.stack) || a.order - b.order);
  const lost: { human: Human; stack: InventoryStack; index: number; count: number }[] = [];
  for (const v of brought) {
    const kept = Math.min(room, v.stack.quantity);
    room -= kept;
    if (kept < v.stack.quantity) lost.push({ ...v, count: v.stack.quantity - kept });
  }
  // Highest index first, so taking from one stack never moves the ones still to take.
  for (const { human, stack, index, count } of [...lost].sort((a, b) => b.index - a.index)) {
    human.inventory = takeFromStack(human.inventory, index, count).rest;
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'warn',
      message: `No parking space at ${draft.base.name}: ${human.info.firstName} had to leave the ${itemDef(stack.item).name} behind.`,
    });
  }
}
