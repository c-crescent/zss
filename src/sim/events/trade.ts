import { produce } from 'immer';
import { EVENT_RULES, ITEMS } from '@/content';
import { parkingCapacity, vehicleCount, vehiclesAtBase } from '../base';
import { gameOverBlock } from '../gameOver';
import { storageFullReason, storageRoom, storageWeight } from '../storage';
import {
  addStack,
  ensureEquipped,
  skillValue,
  takeFromStack,
  type Human,
  type HumanId,
  type InventoryStack,
} from '../humans';
import { addLog } from '../log';
import type { GameState } from '../state';
import { humansAtBase } from '../transfer';

/**
 * Trading with a caravan at the base (instant). The player picks goods to
 * buy and items to pay with, from the base's storage or from survivors at
 * the base. A trade goes through when what's paid is worth at least what's
 * bought (by the items' trade `value`), after the barter discount: the best
 * Barter skill of anyone at the base (even if they're building or training)
 * takes EVENT_RULES.caravan.barterDiscountPerPoint off the asking price per
 * point. Bought goods go into the base's storage; payment goes into the
 * caravan's stock.
 * A caravan makes one deal per visit, then moves on (GameState.caravan is
 * cleared): what's paid with could otherwise be bought straight back at the
 * barter discount, over and over, for endless profit.
 * Vehicles bought need parking space at the base (see base/parking.ts),
 * and other goods room in base storage (see storage.ts), counting anything
 * paid with as freed up.
 */

/** Some of one stack: by its index in the caravan's stock, the base, or a survivor's inventory. */
export interface TradeLine {
  index: number;
  quantity: number;
}
export interface PayLine extends TradeLine {
  /** Where it comes from: the base's storage, or a survivor at the base. */
  from: 'base' | HumanId;
}
export interface TradeOffer {
  buy: TradeLine[];
  pay: PayLine[];
}

const valueOf = (stack: InventoryStack, quantity: number) => ITEMS[stack.item].value * quantity;

/** Where a pay line's items are, if it's somewhere the player can pay from. */
function paySource(state: GameState, from: PayLine['from']): InventoryStack[] | null {
  if (from === 'base') return state.baseInventory;
  return humansAtBase(state).find((h) => h.id === from)?.inventory ?? null;
}

/** Who haggles with the caravan, and what it takes off the asking price. */
export interface BarterDiscount {
  barterer: Human;
  skill: number;
  /** Percent off the caravan's asking price, e.g. 17.5. */
  percent: number;
}

/**
 * The barter discount from the survivor at the base with the best Barter
 * skill (busy or not; the first in the roster on a tie), or null if nobody
 * is at the base.
 */
export function barterDiscount(state: GameState): BarterDiscount | null {
  let best: Human | null = null;
  for (const h of humansAtBase(state)) {
    if (!best || skillValue(h, 'barter') > skillValue(best, 'barter')) best = h;
  }
  if (!best) return null;
  const skill = skillValue(best, 'barter');
  const percent = Math.min(100, skill * EVENT_RULES.caravan.barterDiscountPerPoint * 100);
  return { barterer: best, skill, percent };
}

/** What an offer is worth, in dollars. */
export interface TradeTotals {
  /** The caravan's goods at their list value. */
  listed: number;
  /** What the caravan asks: `listed` less the barter discount, rounded to the dollar. */
  buy: number;
  /** What's offered in payment. */
  pay: number;
}

/** What the offer is worth each way ($), counting only lines that make sense. */
export function tradeTotals(state: GameState, offer: TradeOffer): TradeTotals {
  // Only positive lines count, matching canTrade and trade, which skip the
  // rest: a negative line must never lower the price.
  const listed = offer.buy.reduce((sum, l) => {
    if (l.quantity <= 0) return sum;
    const stack = state.caravan?.stock[l.index];
    return sum + (stack ? valueOf(stack, l.quantity) : 0);
  }, 0);
  const pay = offer.pay.reduce((sum, l) => {
    if (l.quantity <= 0) return sum;
    const stack = paySource(state, l.from)?.[l.index];
    return sum + (stack ? valueOf(stack, l.quantity) : 0);
  }, 0);
  const percent = barterDiscount(state)?.percent ?? 0;
  const buy = Math.round((listed * (100 - percent)) / 100);
  return { listed, buy, pay };
}

/** Why the trade can't go through, or null if it can. */
export function canTrade(state: GameState, offer: TradeOffer): string | null {
  const over = gameOverBlock(state);
  if (over) return over;
  const caravan = state.caravan;
  if (!caravan) return 'There is no caravan at the base.';
  const buy = offer.buy.filter((l) => l.quantity > 0);
  if (buy.length === 0) return 'Choose something to buy.';
  const seen = new Set<string>();
  const once = (key: string) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  for (const l of buy) {
    const stack = caravan.stock[l.index];
    if (!stack || !Number.isInteger(l.quantity) || l.quantity > stack.quantity) {
      return 'The caravan doesn’t have that many.';
    }
    if (!once(`caravan:${l.index}`)) return 'Each item can only be listed once.';
  }
  for (const l of offer.pay.filter((x) => x.quantity > 0)) {
    const stack = paySource(state, l.from)?.[l.index];
    if (!stack || !Number.isInteger(l.quantity) || l.quantity > stack.quantity) {
      return 'You can only pay with what’s at the base.';
    }
    if (!once(`${l.from}:${l.index}`)) return 'Each item can only be listed once.';
  }
  // Bought vehicles need a parking space (vehicles paid with free theirs up).
  const units = (stack: InventoryStack | undefined, quantity: number) =>
    stack ? vehicleCount([{ ...stack, quantity }]) : 0;
  const boughtVehicles = buy.reduce((n, l) => n + units(caravan.stock[l.index], l.quantity), 0);
  if (boughtVehicles > 0) {
    const paidVehicles = offer.pay.reduce(
      (n, l) => n + units(paySource(state, l.from)?.[l.index], l.quantity),
      0,
    );
    const capacity = parkingCapacity(state);
    if (vehiclesAtBase(state) - paidVehicles + boughtVehicles > capacity) {
      return `No parking space: the base has room for ${capacity} vehicle${capacity === 1 ? '' : 's'}, and they’re taken.`;
    }
  }
  // Bought goods go into base storage (vehicles aside); paying from storage frees room.
  const line = (stack: InventoryStack | undefined, quantity: number) =>
    stack ? storageWeight([{ ...stack, quantity }]) : 0;
  const incoming = buy.reduce((n, l) => n + line(caravan.stock[l.index], l.quantity), 0);
  const freed = offer.pay
    .filter((l) => l.from === 'base' && l.quantity > 0)
    .reduce((n, l) => n + line(state.baseInventory[l.index], l.quantity), 0);
  if (incoming > 0 && incoming - freed > storageRoom(state) + 1e-9) {
    return storageFullReason(state);
  }
  const totals = tradeTotals(state, offer);
  if (totals.pay < totals.buy) {
    return `Not enough: the caravan wants $${totals.buy} in goods, and you're offering $${totals.pay}.`;
  }
  return null;
}

/** Highest index first, so taking from one stack never moves the ones still to take. */
const descending = <T extends TradeLine>(lines: readonly T[]) =>
  lines.filter((l) => l.quantity > 0).sort((a, b) => b.index - a.index);

/** Makes the trade. Unchanged if it isn't allowed (see canTrade). */
export function trade(state: GameState, offer: TradeOffer): GameState {
  if (canTrade(state, offer)) return state;
  const totals = tradeTotals(state, offer);
  return produce(state, (draft) => {
    const caravan = draft.caravan;
    if (!caravan) return;

    let bought: InventoryStack[] = [];
    for (const l of descending(offer.buy)) {
      const { taken, rest } = takeFromStack(caravan.stock, l.index, l.quantity);
      if (!taken) continue;
      caravan.stock = rest;
      bought = addStack(bought, taken);
    }

    // What's paid goes off with the caravan.
    for (const from of new Set(offer.pay.map((l) => l.from))) {
      const human = from === 'base' ? undefined : draft.humans.find((h) => h.id === from);
      let items = from === 'base' ? draft.baseInventory : (human?.inventory ?? []);
      for (const l of descending(offer.pay.filter((x) => x.from === from))) {
        const { taken, rest } = takeFromStack(items, l.index, l.quantity);
        if (!taken) continue;
        items = rest;
      }
      if (from === 'base') draft.baseInventory = items;
      else if (human) human.inventory = ensureEquipped(items); // gave away their weapon?
    }

    for (const s of bought) draft.baseInventory = addStack(draft.baseInventory, s);
    const discount = barterDiscount(state);
    const haggled =
      discount && totals.buy < totals.listed
        ? ` (${discount.barterer.info.firstName} haggled it down from $${totals.listed})`
        : '';
    addLog(draft, {
      turn: draft.turnsElapsed,
      tone: 'success',
      message: `Traded with the caravan: $${totals.pay} of goods for $${totals.buy}${haggled}. Deal done: the caravan packed up and moved on.`,
    });
    // One deal per visit (see above): the caravan leaves with what it was paid.
    draft.caravan = null;
  });
}
