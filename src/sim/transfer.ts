import { produce } from 'immer';
import { ITEM_RULES, itemDef, type ItemCategoryId, type ItemId } from '@/content';
import {
  ensureEquipped,
  addStack,
  canReceive,
  maxReceivable,
  spaceFor,
  takeFromStack,
  type Human,
  type HumanId,
  type InventoryStack,
} from './humans';
import type { Location } from './locations';
import { visitIsQuiet } from './encounters/loot';
import { whereabouts } from './missions';
import type { GameState } from './state';
import { gameOverBlock } from './gameOver';
import { storageFullReason, storageRoom, storageWeight } from './storage';

/**
 * Moving items out of a survivor's inventory.
 *
 * This is an instant action: it takes no time, so it doesn't wait for End
 * turn. Like everything in the sim it is pure: it returns a new state.
 */

/** Where a survivor's items would go if put down right now. */
export type ItemDestination =
  { type: 'base'; name: string } | { type: 'location'; name: string; location: Location };

/**
 * Where a survivor can put items down right now: the base, or the location
 * they're visiting. Null while travelling, and for scouts (they only look
 * around; they can't leave anything behind). A survivor assigned to a
 * mission this turn hasn't left yet, so they're still at the base.
 */
export function itemDestination(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed' | 'base'>,
  humanId: HumanId,
): ItemDestination | null {
  const where = whereabouts(state, [], humanId);
  if (where.type === 'base') return { type: 'base', name: state.base.name };
  if (where.type === 'mission' && where.phase === 'onSite' && where.mission.kind === 'visit') {
    return { type: 'location', name: where.location.name, location: where.location };
  }
  return null;
}

/** Why a survivor can't put items down right now, or null if they can. */
export function canTransfer(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed' | 'base'>,
  humanId: HumanId,
): string | null {
  if (itemDestination(state, humanId)) return null;
  const where = whereabouts(state, [], humanId);
  if (where.type === 'mission' && where.phase === 'onSite' && where.mission.kind === 'scout') {
    return "Scouts can't leave items behind.";
  }
  return "Can't drop items while travelling.";
}

/** The inventory a destination stores items in. */
function destinationItems(state: GameState, destination: ItemDestination): InventoryStack[] {
  if (destination.type === 'base') return state.baseInventory;
  return state.locations.find((l) => l.id === destination.location.id)?.hidden.items ?? [];
}

/**
 * Why a survivor can't put down `quantity` items from their stack at
 * `stackIndex` where they are, or null if they can.
 */
export function canDrop(
  state: GameState,
  humanId: HumanId,
  stackIndex: number,
  quantity: number,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const destination = itemDestination(state, humanId);
  if (!destination) return canTransfer(state, humanId);
  const stack = state.humans.find((h) => h.id === humanId)?.inventory[stackIndex];
  if (!stack) return 'That item is gone.';
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > stack.quantity) {
    return `Choose between 1 and ${stack.quantity}.`;
  }
  // The base overflows into new stacks, up to its storage weight; a location
  // keeps one stack per item.
  if (destination.type === 'base' && storageWeight([{ ...stack, quantity }]) > storageRoom(state)) {
    return storageFullReason(state);
  }
  if (
    destination.type === 'location' &&
    quantity > spaceFor(destinationItems(state, destination), stack)
  ) {
    return `${destination.name} can't hold more than ${ITEM_RULES.stack.max} in one stack.`;
  }
  return null;
}

/**
 * Moves `quantity` items from a survivor's stack (by its position in their
 * inventory) to wherever they are: the base's inventory, or the location's
 * items. Food keeps its expiry, weapons and vehicles their durability.
 * Returns the state unchanged if it isn't allowed (see canDrop).
 */
export function transferStack(
  state: GameState,
  humanId: HumanId,
  stackIndex: number,
  quantity: number,
): GameState {
  const destination = itemDestination(state, humanId);
  if (!destination || canDrop(state, humanId, stackIndex, quantity)) return state;

  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    const { taken, rest } = takeFromStack(human.inventory, stackIndex, quantity);
    if (!taken) return;
    human.inventory = ensureEquipped(rest); // put down their weapon? equip the next
    if (destination.type === 'base') {
      draft.baseInventory = addStack(draft.baseInventory, taken);
    } else {
      const location = draft.locations.find((l) => l.id === destination.location.id);
      if (location) location.hidden.items = addStack(location.hidden.items, taken);
    }
  });
}

/**
 * Why a survivor can't put down every stack of `item` they carry at once, or
 * null if they can. Only at a quiet location visit (nothing there can hear
 * it), and only when at least one stack fits.
 */
export function canDropAll(state: GameState, humanId: HumanId, item: ItemId): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const destination = itemDestination(state, humanId);
  if (!destination) return canTransfer(state, humanId);
  if (destination.type === 'location' && !visitIsQuiet(state, destination.location.id)) {
    return 'Putting things down here could alert the horde.';
  }
  const human = state.humans.find((h) => h.id === humanId);
  const fits = human?.inventory.some(
    (s, i) => s.item === item && canDrop(state, humanId, i, s.quantity) === null,
  );
  return fits ? null : 'There is nothing of this to put down here.';
}

/** Puts down every stack of `item` a survivor carries that fits, at the base or a quiet location. */
export function dropAllOf(state: GameState, humanId: HumanId, item: ItemId): GameState {
  if (canDropAll(state, humanId, item)) return state;
  let next = state;
  // Walk back to front so a stack that leaves doesn't shift the ones still to check.
  const count = state.humans.find((h) => h.id === humanId)?.inventory.length ?? 0;
  for (let i = count - 1; i >= 0; i--) {
    const stack = next.humans.find((h) => h.id === humanId)?.inventory[i];
    if (stack?.item === item) next = transferStack(next, humanId, i, stack.quantity);
  }
  return next;
}

/** Survivors at the base right now (the only ones who can take items from it). */
export function humansAtBase(state: GameState): Human[] {
  return state.humans.filter((h) => itemDestination(state, h.id)?.type === 'base');
}

/**
 * Why a survivor can't take `quantity` items from the base stack at
 * `stackIndex`, or null if they can. Checks they're at base, and the carry
 * rules (one vehicle, carry weight, 99 per stack).
 */
export function canTakeFromBase(
  state: GameState,
  stackIndex: number,
  humanId: HumanId,
  quantity: number,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const stack = state.baseInventory[stackIndex];
  if (!stack) return 'That item is gone.';
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (itemDestination(state, humanId)?.type !== 'base') {
    return `${human.info.firstName} isn't at the base.`;
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > stack.quantity) {
    return `Choose between 1 and ${stack.quantity}.`;
  }
  return canReceive(human, stack, quantity);
}

/** Moves `quantity` items from a base stack into a survivor's inventory, if allowed. */
export function takeFromBase(
  state: GameState,
  stackIndex: number,
  humanId: HumanId,
  quantity: number,
): GameState {
  if (canTakeFromBase(state, stackIndex, humanId, quantity)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    const { taken, rest } = takeFromStack(draft.baseInventory, stackIndex, quantity);
    if (!human || !taken) return;
    draft.baseInventory = rest;
    human.inventory = ensureEquipped(addStack(human.inventory, taken));
  });
}

/**
 * Why a survivor can't take every base stack of `item` at once, or null if
 * they can take something (as much as they can carry).
 */
export function canTakeAllFromBase(
  state: GameState,
  humanId: HumanId,
  item: ItemId,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (itemDestination(state, humanId)?.type !== 'base') {
    return `${human.info.firstName} isn't at the base.`;
  }
  const stacks = state.baseInventory.filter((s) => s.item === item);
  if (stacks.length === 0) return 'That item is gone.';
  if (!stacks.some((s) => maxReceivable(human, s) > 0)) {
    return `${human.info.firstName} can't carry any more of this.`;
  }
  return null;
}

/** Moves every base stack of `item` to a survivor at base, as much as they can carry. */
export function takeAllFromBase(state: GameState, humanId: HumanId, item: ItemId): GameState {
  if (canTakeAllFromBase(state, humanId, item)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    let i = 0;
    while (i < draft.baseInventory.length) {
      const stack = draft.baseInventory[i];
      const n = stack && stack.item === item ? maxReceivable(human, stack) : 0;
      if (!stack || n === 0) {
        i++;
        continue;
      }
      const { taken, rest } = takeFromStack(draft.baseInventory, i, n);
      if (!taken) return;
      draft.baseInventory = rest;
      human.inventory = ensureEquipped(addStack(human.inventory, taken));
      if (n < stack.quantity) i++; // a partial take leaves the stack in place
    }
  });
}

/** What to put into the base's storage: the items of one category, or `'all'` of them. */
export type StoreFilter = ItemCategoryId | 'all';

const matches = (filter: StoreFilter) => (stack: InventoryStack) =>
  filter === 'all' || itemDef(stack.item).category === filter;

/** Player-facing plural for the refusals ("has no materials", "Nobody … is carrying food"). */
const STORE_NOUN: Record<StoreFilter, string> = {
  all: 'anything',
  material: 'materials',
  weapon: 'weapons',
  food: 'food',
  medicine: 'medicine',
  consumable: 'consumables',
  vehicle: 'vehicles',
};

/**
 * Why a survivor can't put everything they carry that matches `filter` (a
 * category, or all of it) into the base's storage, or null if they can. Only
 * at the base, and all or nothing: it must all fit the storage weight.
 */
export function canStoreItems(
  state: GameState,
  humanId: HumanId,
  filter: StoreFilter,
): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const human = state.humans.find((h) => h.id === humanId);
  if (!human) return 'Unknown survivor.';
  if (itemDestination(state, humanId)?.type !== 'base') return 'Only at the base.';
  const carried = human.inventory.filter(matches(filter));
  if (carried.length === 0) return `${human.info.firstName} has no ${STORE_NOUN[filter]}.`;
  if (storageWeight(carried) > storageRoom(state)) return storageFullReason(state);
  return null;
}

/** Moves everything a survivor carries that matches `filter` into the base's storage (instant). */
export function storeItems(state: GameState, humanId: HumanId, filter: StoreFilter): GameState {
  if (canStoreItems(state, humanId, filter)) return state;
  return produce(state, (draft) => {
    const human = draft.humans.find((h) => h.id === humanId);
    if (!human) return;
    for (const stack of human.inventory.filter(matches(filter))) {
      draft.baseInventory = addStack(draft.baseInventory, stack);
    }
    human.inventory = ensureEquipped(human.inventory.filter((s) => !matches(filter)(s)));
  });
}

/** How many items (counting quantities) the survivors at the base carry that match `filter`. */
export function carriedAtBase(state: GameState, filter: StoreFilter): number {
  return humansAtBase(state)
    .flatMap((h) => h.inventory.filter(matches(filter)))
    .reduce((sum, s) => sum + s.quantity, 0);
}

/**
 * Why the base can't collect everyone's items that match `filter`, or null if
 * it can: nobody at the base carries any, or they won't all fit the storage.
 */
export function canStoreAll(state: GameState, filter: StoreFilter): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const carried = humansAtBase(state).flatMap((h) => h.inventory.filter(matches(filter)));
  if (carried.length === 0) return `Nobody at the base is carrying ${STORE_NOUN[filter]}.`;
  return storageWeight(carried) > storageRoom(state) ? storageFullReason(state) : null;
}

/** Every survivor at the base puts everything they carry that matches `filter` into storage (instant). */
export function storeAll(state: GameState, filter: StoreFilter): GameState {
  if (canStoreAll(state, filter)) return state;
  return humansAtBase(state)
    .filter((h) => h.inventory.some(matches(filter)))
    .map((h) => h.id)
    .reduce((game, id) => storeItems(game, id, filter), state);
}
