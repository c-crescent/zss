import { EVENT_KINDS, EVENT_RULES, FINDABLE_ITEM_IDS, ITEMS, type FacilityId } from '@/content';
import { addItem, ensureEquipped, equippedWeapon, type InventoryStack } from '../humans';
import { staticDefenceMax } from '../base';
import { fightScore } from '../encounters';
import { humansAtBase } from '../transfer';
import { addLog } from '../log';
import { whereabouts } from '../missions';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { HOURS_PER_TURN } from '../time';
import { eventsBetween, type ScheduledEvent } from './schedule';

/**
 * Turn phase, at the start of each turn: base events that arrive now
 * (see schedule.ts), a caravan leaving, and the watchtower's warnings.
 *
 *   - A caravan arrives with goods for sale (GameState.caravan) and leaves
 *     after its stay. Trading: trade.ts.
 *   - A horde attack or raid hits the base's Static Defence, then its
 *     defenders and their weapons (see attack()). If it gets through, the
 *     base falls: everyone is lost and the run is over.
 *   - With a Watchtower built, each event is logged as a warning
 *     EVENT_RULES.warning.turnsAhead turns before it arrives; otherwise the
 *     player only learns of it when it comes.
 */

/** A caravan at the base: what it has for sale, and when it leaves. */
export interface Caravan {
  arrivedAtTurn: number;
  leavesAtTurn: number;
  stock: InventoryStack[];
}

/** True once the base has a finished Watchtower (or whatever EVENT_RULES names). */
export function canSeeEventsComing(state: Pick<GameState, 'base'>): boolean {
  return state.base.facilities.includes(EVENT_RULES.warning.facility as FacilityId);
}

/** Events the base can see coming: those in the next few turns, with a watchtower. */
export function upcomingEvents(
  state: Pick<GameState, 'seed' | 'turnsElapsed' | 'base'>,
): ScheduledEvent[] {
  if (!canSeeEventsComing(state)) return [];
  const now = state.turnsElapsed;
  return eventsBetween(state.seed, now + 1, now + EVENT_RULES.warning.turnsAhead);
}

/** A caravan's goods: a few different items, rolled from its own stream. */
export function caravanStock(seed: string, arrivedAtTurn: number): InventoryStack[] {
  const rng = createRng(deriveSeed(seed, `${STREAMS.events}/caravan/${arrivedAtTurn}`));
  const { stock, quantity } = EVENT_RULES.caravan;
  const pool = [...FINDABLE_ITEM_IDS];
  let goods: InventoryStack[] = [];
  const count = rng.int(stock.min, stock.max);
  for (let i = 0; i < count && pool.length > 0; i++) {
    const [item] = pool.splice(rng.int(0, pool.length - 1), 1);
    if (!item) continue;
    const { category } = ITEMS[item];
    const single = category === 'weapon' || category === 'vehicle';
    goods = addItem(goods, item, single ? 1 : rng.int(quantity.min, quantity.max), arrivedAtTurn);
  }
  return goods;
}

export function runEvents(draft: GameState): void {
  const now = draft.turnsElapsed;
  const log = (message: string, tone: 'info' | 'success' | 'warn' | 'danger') =>
    addLog(draft, { turn: now, tone, message });

  if (draft.caravan && now >= draft.caravan.leavesAtTurn) {
    draft.caravan = null;
    log('The caravan has packed up and moved on.', 'info');
  }

  for (const event of eventsBetween(draft.seed, now, now)) {
    if (event.kind === 'caravan') {
      draft.caravan = {
        arrivedAtTurn: now,
        leavesAtTurn: event.leavesAtTurn ?? now,
        stock: caravanStock(draft.seed, now),
      };
      log('A caravan has arrived at the base. Open the base to trade.', 'success');
    } else {
      attack(draft, event);
      if (draft.humans.length === 0) return; // the base fell
    }
  }

  // The watchtower sees what's coming.
  if (canSeeEventsComing(draft)) {
    const ahead = EVENT_RULES.warning.turnsAhead;
    for (const event of eventsBetween(draft.seed, now + ahead, now + ahead)) {
      const { name } = EVENT_KINDS[event.kind];
      log(`From the watchtower: ${name.toLowerCase()} in ${ahead * HOURS_PER_TURN} hours.`, 'warn');
    }
  }
}

/**
 * A horde attack or raid hits the base. Its strength is taken, in order:
 *   1. off the Static Defence (that loss stays until it's repaired);
 *   2. by the fight scores of everyone at the base (for this attack only);
 *   3. anything left wears down the equipped weapons of those at the base,
 *      spread evenly, one point at a time across weapons with durability
 *      left (a weapon that breaks is swapped for the next, see
 *      ensureEquipped).
 * If what's left after 2 is more than those weapons can take (or nobody at
 * the base has one), the base falls.
 */
function attack(draft: GameState, event: ScheduledEvent): void {
  const strength = event.strength ?? 0;
  const who = event.kind === 'horde' ? 'A horde' : 'Raiders';
  const log = (message: string, tone: 'warn' | 'danger') =>
    addLog(draft, { turn: draft.turnsElapsed, tone, message });

  const own = Math.min(draft.base.staticDefence, strength);
  draft.base.staticDefence -= own;
  const defenders = humansAtBase(draft);
  const fought = Math.min(
    defenders.reduce((sum, h) => sum + fightScore(h).result, 0),
    strength - own,
  );
  let left = strength - own - fought;

  const armed = defenders.filter((h) => equippedWeapon(h));
  const durability = armed.reduce((sum, h) => sum + (equippedWeapon(h)?.durability ?? 0), 0);
  if (left === 0 || left <= durability) {
    // Spread what's left over the defenders' weapons, one point at a time.
    while (left > 0) {
      for (const h of armed) {
        const weapon = equippedWeapon(h);
        if (!weapon || left === 0) continue;
        weapon.durability = (weapon.durability ?? 0) - 1;
        left -= 1;
      }
    }
    for (const h of armed) h.inventory = ensureEquipped(h.inventory);
    const worn = strength - own - fought;
    log(
      `${who} attacked the base (strength ${strength}). The Static Defence took ${own}, the defenders ${fought}` +
        (worn > 0 ? `, and their weapons ${worn} wear.` : '.') +
        ` Static Defence ${draft.base.staticDefence}/${staticDefenceMax(draft)} left.`,
      'warn',
    );
    return;
  }

  // The base falls: everyone is lost, wherever they are.
  log(
    `${who} attacked the base (strength ${strength}) and broke through. The base has fallen.`,
    'danger',
  );
  for (const human of draft.humans) {
    const where = whereabouts(draft, [], human.id);
    draft.fallen.push({
      name: `${human.info.firstName} ${human.info.lastName}`,
      turn: draft.turnsElapsed,
      cause: event.kind === 'horde' ? 'Consumed when the base fell' : 'Killed when the base fell',
      place: where.type === 'mission' ? where.location.name : draft.base.name,
    });
  }
  draft.humans = [];
  draft.missions = [];
  for (const c of draft.base.construction) c.builderId = null;
}
