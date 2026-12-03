import { ITEM_RULES, ITEMS, itemDef, type ItemId } from '@/content';
import { carriedWeight, encumbranceCapacity } from './formulas';
import type { Human, InventoryStack } from './human';
import { unequipped } from './weapons';

/**
 * Inventory helpers. Pure: they return a new inventory and never modify the
 * one passed in.
 *
 * A stack is some number (1–99) of identical items. Items only share a stack
 * when they are truly the same:
 *   - food: same expiry turn
 *   - weapons and vehicles: never. Each is its own stack of 1, with its own
 *     durability.
 */

/** The turn an item found at `turn` will spoil, or undefined if it never does (non-food, water). */
export function expiryFor(item: ItemId, turn: number): number | undefined {
  const def = itemDef(item);
  return def.category === 'food' && def.expiresInTurns !== undefined
    ? turn + def.expiresInTurns
    : undefined;
}

/** A brand-new stack: perishable food gets its expiry, weapons and vehicles full durability. */
export function newStack(item: ItemId, quantity: number, turn = 0): InventoryStack {
  const def = itemDef(item);
  const stack: InventoryStack = { item, quantity };
  const expiresAtTurn = expiryFor(item, turn);
  if (expiresAtTurn !== undefined) stack.expiresAtTurn = expiresAtTurn;
  if (def.category === 'weapon' || def.category === 'vehicle') stack.durability = def.durability;
  return stack;
}

const isVehicle = (item: ItemId) => ITEMS[item].category === 'vehicle';

/** Weapons and vehicles never stack: each one is its own stack of 1. */
export function neverStacks(item: ItemId): boolean {
  const { category } = ITEMS[item];
  return category === 'weapon' || category === 'vehicle';
}

/** Whether two stacks hold identical items and may be merged. */
export function canMerge(a: InventoryStack, b: InventoryStack): boolean {
  return (
    !neverStacks(a.item) &&
    a.item === b.item &&
    a.expiresAtTurn === b.expiresAtTurn &&
    a.durability === b.durability
  );
}

/**
 * Adds a stack, merging it into an identical one that isn't full. Weapons
 * and vehicles are added one stack each. A stack never goes above
 * ITEM_RULES.stack.max (99): the rest goes into new stacks of up to 99, so
 * nothing is lost (the base can hold e.g. Wood ×99 and Wood ×12). Survivors
 * and locations keep to one stack per item: check spaceFor() first there.
 */
export function addStack(
  inventory: readonly InventoryStack[],
  stack: InventoryStack,
): InventoryStack[] {
  if (stack.quantity <= 0) return [...inventory];
  if (neverStacks(stack.item)) {
    // A moved weapon is never equipped where it lands (see ensureEquipped).
    const one = { ...unequipped(stack), quantity: 1 };
    return [...inventory, ...Array.from({ length: stack.quantity }, () => ({ ...one }))];
  }
  const { max } = ITEM_RULES.stack;
  let left = stack.quantity;
  const existing = inventory.find((s) => canMerge(s, stack) && s.quantity < max);
  const filled = existing ? Math.min(left, max - existing.quantity) : 0;
  left -= filled;
  const result = inventory.map((s) =>
    s === existing ? { ...s, quantity: s.quantity + filled } : s,
  );
  while (left > 0) {
    const n = Math.min(max, left);
    result.push({ ...stack, quantity: n });
    left -= n;
  }
  return result;
}

/**
 * Adds `quantity` new items obtained at `turn` (which sets food's expiry).
 * Doesn't check a survivor's limits: use canReceive() for that.
 */
export function addItem(
  inventory: readonly InventoryStack[],
  item: ItemId,
  quantity = 1,
  turn = 0,
): InventoryStack[] {
  return addStack(inventory, newStack(item, quantity, turn));
}

/** How many more of this stack's items fit in the inventory without going over 99. */
export function spaceFor(inventory: readonly InventoryStack[], stack: InventoryStack): number {
  if (neverStacks(stack.item)) return Infinity;
  const existing = inventory.find((s) => canMerge(s, stack));
  return ITEM_RULES.stack.max - (existing?.quantity ?? 0);
}

/**
 * Takes `quantity` items off the stack at `index`.
 * Returns the items taken (as a stack) and the inventory left behind.
 */
export function takeFromStack(
  inventory: readonly InventoryStack[],
  index: number,
  quantity: number,
): { taken: InventoryStack | null; rest: InventoryStack[] } {
  const stack = inventory[index];
  if (!stack || quantity < 1 || quantity > stack.quantity) {
    return { taken: null, rest: [...inventory] };
  }
  const rest = inventory
    .map((s, i) => (i === index ? { ...s, quantity: s.quantity - quantity } : s))
    .filter((s) => s.quantity >= ITEM_RULES.stack.min);
  return { taken: { ...stack, quantity }, rest };
}

/**
 * Removes up to `quantity` of an item, taking from the stack that spoils
 * soonest first. Stacks that reach 0 are removed.
 */
export function removeItem(
  inventory: readonly InventoryStack[],
  item: ItemId,
  quantity = 1,
): InventoryStack[] {
  let left = quantity;
  const order = inventory
    .filter((s) => s.item === item)
    .sort((a, b) => (a.expiresAtTurn ?? Infinity) - (b.expiresAtTurn ?? Infinity));
  const take = new Map<InventoryStack, number>();
  for (const s of order) {
    if (left <= 0) break;
    const n = Math.min(left, s.quantity);
    take.set(s, n);
    left -= n;
  }
  return inventory
    .map((s) => (take.has(s) ? { ...s, quantity: s.quantity - (take.get(s) ?? 0) } : s))
    .filter((s) => s.quantity >= ITEM_RULES.stack.min);
}

/** How many of an item the inventory holds, across all its stacks (0 if none). */
export function countItem(inventory: readonly InventoryStack[], item: ItemId): number {
  return inventory.filter((s) => s.item === item).reduce((sum, s) => sum + s.quantity, 0);
}

/** Total number of items across all stacks. */
export function totalItems(inventory: readonly InventoryStack[]): number {
  return inventory.reduce((sum, s) => sum + s.quantity, 0);
}

/** Number of vehicles in an inventory. */
export function vehicleCount(inventory: readonly InventoryStack[]): number {
  return inventory.filter((s) => isVehicle(s.item)).reduce((sum, s) => sum + s.quantity, 0);
}

/**
 * Whether a survivor can take `quantity` of an item (vehicle limit only).
 * Use canReceive() to also check weight and stack space.
 */
export function canCarry(
  inventory: readonly InventoryStack[],
  item: ItemId,
  quantity = 1,
): string | null {
  if (isVehicle(item)) {
    const max = ITEM_RULES.maxVehiclesPerSurvivor;
    if (vehicleCount(inventory) + quantity > max) {
      return `A survivor can only have ${max} vehicle${max === 1 ? '' : 's'}.`;
    }
  }
  return null;
}

/**
 * Whether a survivor can take `quantity` items from `stack` without breaking
 * a rule: one vehicle at most, not over their carry weight, and no stack
 * over 99. Returns the reason they can't, or null.
 */
export function canReceive(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'inventory' | 'info'>,
  stack: InventoryStack,
  quantity: number,
): string | null {
  const vehicle = canCarry(human.inventory, stack.item, quantity);
  if (vehicle) return vehicle;

  const capacity = encumbranceCapacity(human);
  const after =
    Math.round((carriedWeight(human) + ITEMS[stack.item].weight * quantity) * 100) / 100;
  if (after > capacity) {
    return `Too heavy: ${human.info.firstName} would carry ${after} of ${capacity} kg.`;
  }

  if (quantity > spaceFor(human.inventory, stack)) {
    return `${human.info.firstName} can't hold more than ${ITEM_RULES.stack.max} in one stack.`;
  }
  return null;
}

/** The most items from `stack` a survivor could take without breaking a rule (0 if none). */
export function maxReceivable(
  human: Pick<Human, 'attributes' | 'trainedSkills' | 'traits' | 'inventory' | 'info'>,
  stack: InventoryStack,
): number {
  for (let n = stack.quantity; n > 0; n--) {
    if (canReceive(human, stack, n) === null) return n;
  }
  return 0;
}

/** Removes every stack that has spoiled by `turn`. */
export function withoutSpoiled(
  inventory: readonly InventoryStack[],
  turn: number,
): InventoryStack[] {
  return inventory.filter((s) => s.expiresAtTurn === undefined || s.expiresAtTurn > turn);
}
