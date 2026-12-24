import {
  EVENT_KINDS,
  EVENT_RULES,
  FINDABLE_ITEM_IDS,
  HORDE_TRAIT_RULES,
  ITEM_CATEGORY_IDS,
  ITEMS,
  RAIDER_TYPES,
  type FacilityId,
  type ItemCategoryId,
} from '@/content';
import {
  addItem,
  ensureEquipped,
  equippedWeapon,
  fullName,
  healFromFighting,
  maxTrauma,
  type InventoryStack,
} from '../humans';
import { floodlightFight, staticDefenceMax } from '../base';
import { removeDead, turnsSurvived } from '../deaths';
import { fightScore, hasTrait, isNight, traitNames, type Foe } from '../encounters';
import { itemFindWeight } from '../findWeight';
import { rollBite } from '../infection';
import { humansAtBase } from '../transfer';
import { barterDiscount } from './trade';
import { addLog } from '../log';
import { whereabouts } from '../missions';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { HOURS_PER_TURN } from '../time';
import { warningTurns } from '../weather';
import { eventsBetween, type ScheduledEvent } from './schedule';

/**
 * Turn phase, at the start of each turn: base events that arrive now
 * (see schedule.ts), a caravan leaving, and the watchtower's warnings.
 *
 *   - A caravan arrives with goods for sale (GameState.caravan) and leaves
 *     after its stay. Trading: trade.ts.
 *   - A horde attack or raid hits the base's Static Defence, then its
 *     defenders and their weapons (see attack()). If it gets through, the
 *     base falls: everyone is lost and the run is over. With nobody home
 *     raiders always take it, and a horde does unless the Static Defence stops all of it.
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

/**
 * An attack on the base this turn, with the numbers the attack itself used
 * (see attack()): the strength that arrived (its horde's traits and the
 * weather included), the Static Defence and the defenders' total fight score
 * when it arrived (before a raid's unsettling, and before the wall took its
 * loss), and whether it felled the base. Cleared and refilled each turn by
 * runEvents; the balance harness measures with it (docs/balance.md).
 */
export interface BaseAttack {
  kind: 'horde' | 'raid';
  strength: number;
  wall: number;
  fight: number;
  defenders: number;
  fell: boolean;
}

/** True once the base has a finished Watchtower (or whatever EVENT_RULES names). */
export function canSeeEventsComing(state: Pick<GameState, 'base'>): boolean {
  return state.base.facilities.includes(EVENT_RULES.warning.facility as FacilityId);
}

/** Events the base can see coming: those in the next few turns, with a watchtower. */
export function upcomingEvents(
  state: Pick<GameState, 'seed' | 'turnsElapsed' | 'base' | 'weather'>,
): ScheduledEvent[] {
  if (!canSeeEventsComing(state)) return [];
  const now = state.turnsElapsed;
  return eventsBetween(state.seed, now + 1, now + watchtowerRange(state)).filter(
    (e) => !isUnseen(e), // they come with no warning
  );
}

/** How many turns ahead the watchtower sees now (EVENT_RULES.warning.turnsAhead; half in rain). */
export function watchtowerRange(state: Pick<GameState, 'weather' | 'turnsElapsed'>): number {
  return warningTurns(state, EVENT_RULES.warning.turnsAhead);
}

/** An event the Watchtower never sees coming: lurking zombies, or ambushing raiders. */
export function isUnseen(event: ScheduledEvent): boolean {
  if (event.traits?.includes('lurkers')) return true;
  return event.raiders
    ? (RAIDER_TYPES[event.raiders] as { unseen?: boolean }).unseen === true
    : false;
}

/** What only a skilled barterer draws out of a caravan: a Serum, and the best weapons. */
const RARE_ITEM_IDS = [
  'serum' as const,
  ...FINDABLE_ITEM_IDS.filter((id) => {
    const def = ITEMS[id];
    return def.category === 'weapon' && def.tier >= EVENT_RULES.caravan.rare.minWeaponTier;
  }),
];

/**
 * A caravan's goods, rolled from its own stream: EVENT_RULES.caravan.stock
 * different items. For each, a category by the caravan's category weights
 * (among those it still has different items for), then an item of it by
 * itemFindWeight (as in location loot), then how many (materials in bulk).
 */
export function caravanStock(seed: string, arrivedAtTurn: number, barter = 0): InventoryStack[] {
  const rng = createRng(deriveSeed(seed, `${STREAMS.events}/caravan/${arrivedAtTurn}`));
  const { stock, quantity } = EVENT_RULES.caravan;
  const weights: Partial<Record<ItemCategoryId, number>> = EVENT_RULES.caravan.categories;
  const weight = (c: ItemCategoryId) => weights[c] ?? 0;
  const pool = [...FINDABLE_ITEM_IDS];
  let goods: InventoryStack[] = [];
  const count = rng.int(stock.min, stock.max);
  for (let i = 0; i < count; i++) {
    const open = ITEM_CATEGORY_IDS.filter(
      (c) => weight(c) > 0 && pool.some((id) => ITEMS[id].category === c),
    );
    if (open.length === 0) break;
    const category = rng.pickWeighted(open, weight);
    const item = rng.pickWeighted(
      pool.filter((id) => ITEMS[id].category === category),
      itemFindWeight,
    );
    pool.splice(pool.indexOf(item), 1);
    const single = category === 'weapon' || category === 'vehicle';
    const range = category === 'material' ? EVENT_RULES.caravan.materialQuantity : quantity;
    goods = addItem(goods, item, single ? 1 : rng.int(range.min, range.max), arrivedAtTurn);
  }
  // Rare stock, drawn after the rest so a caravan's usual goods never change.
  const rare = EVENT_RULES.caravan.rare;
  const rarePool = RARE_ITEM_IDS.filter(
    (id) => !goods.some((g) => g.item === id) && (id !== 'serum' || barter >= rare.serumBarter),
  );
  const extra = Math.min(rare.max, Math.floor(barter / rare.perPoints));
  for (let i = 0; i < extra && rarePool.length > 0; i++) {
    const item = rng.pickWeighted(rarePool, () => 1);
    rarePool.splice(rarePool.indexOf(item), 1);
    goods = addItem(goods, item, 1, arrivedAtTurn);
  }
  return goods;
}

export function runEvents(draft: GameState): void {
  const now = draft.turnsElapsed;
  // This turn's attacks, for the harness to measure (the state holds only the latest turn's).
  draft.baseAttacks = [];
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
        stock: caravanStock(draft.seed, now, barterDiscount(draft)?.skill ?? 0),
      };
      log(
        'A caravan has arrived at the base. Open the base to trade: it makes one deal, then moves on.',
        'success',
      );
    } else {
      attack(draft, event);
      if (draft.humans.length === 0) return; // the base fell
    }
  }

  // The watchtower sees what's coming: each event is warned of once, as soon
  // as it comes into sight (its range shrinks in rain and grows back after).
  if (canSeeEventsComing(draft)) {
    const horizon = now + watchtowerRange(draft);
    const from = Math.max(now, draft.warnedUntilTurn) + 1;
    for (const event of eventsBetween(draft.seed, from, horizon)) {
      if (isUnseen(event)) continue; // unseen
      const { name } = EVENT_KINDS[event.kind];
      const hours = (event.turn - now) * HOURS_PER_TURN;
      log(
        `From the watchtower: ${name.toLowerCase()}${describeAttack(event)} in ${hours} hours.`,
        'warn',
      );
    }
    draft.warnedUntilTurn = Math.max(draft.warnedUntilTurn, horizon);
  }
}

/**
 * A horde attack or raid hits the base. Its strength is taken, in order:
 *   1. off the Static Defence (that loss stays until it's repaired);
 *   2. by the fight scores of everyone at the base, and the Generator's
 *      floodlights while the power is on (for this attack only);
 *   3. anything left is spread evenly, one point at a time, over the
 *      defenders: an armed one's equipped weapon loses durability (one that
 *      breaks is swapped for the next, see ensureEquipped); an unarmed one
 *      (whose fight score is Unarmed + Strength) loses health instead, never
 *      below 1 unless already at 1 (then it kills them), and gains 1 trauma.
 * If what's left after 2 is more than those weapons and the unarmed
 * defenders' health can take, the base falls.
 *
 * With nobody at the base, raiders take it whatever the Static Defence. A
 * horde has to get through the Static Defence first: if that stops all of it
 * the base holds, otherwise (or with none) it falls.
 */
function attack(draft: GameState, event: ScheduledEvent): void {
  const foe: Foe = {
    traits: event.traits ?? [],
    weather: draft.weather.current?.kind ?? null,
    base: true,
  };
  const raiders = event.raiders ? RAIDER_TYPES[event.raiders] : null;
  const strength = attackStrength(event, foe);
  const record: BaseAttack = {
    kind: event.kind === 'horde' ? 'horde' : 'raid',
    strength,
    wall: draft.base.staticDefence,
    fight: 0,
    defenders: 0,
    fell: false,
  };
  const who = `${event.kind === 'horde' ? 'A horde' : 'Raiders'}${describeAttack(event)}`;
  const log = (message: string, tone: 'warn' | 'danger') =>
    addLog(draft, { turn: draft.turnsElapsed, tone, message });

  const defenders = humansAtBase(draft);
  record.defenders = defenders.length;
  if (defenders.length === 0 && event.kind === 'raid') {
    record.fell = true;
    draft.baseAttacks.push(record);
    baseFalls(draft, event, `${who} found the base undefended and took it. The base has fallen.`);
    return;
  }
  // The wall: brutes tear it down faster, swarmers climb over part of it.
  const wallLoss =
    (hasTrait(foe, 'brutes') ? HORDE_TRAIT_RULES.brutes.baseWallLoss : 1) *
    (raiders && 'wallLoss' in raiders ? raiders.wallLoss : 1);
  const wallShare =
    (hasTrait(foe, 'swarmers') ? HORDE_TRAIT_RULES.swarmers.baseWallShare : 1) *
    (raiders && 'wallShare' in raiders ? raiders.wallShare : 1);
  const own = Math.min(
    Math.floor(draft.base.staticDefence / wallLoss),
    Math.floor(strength * wallShare),
  );
  draft.base.staticDefence -= Math.min(draft.base.staticDefence, Math.ceil(own * wallLoss));
  if (defenders.length === 0) {
    record.fell = own < strength;
    draft.baseAttacks.push(record);
    if (record.fell) {
      const how = record.wall > 0 ? 'broke through the Static Defence of' : 'walked into';
      baseFalls(draft, event, `${who} ${how} the empty base. The base has fallen.`);
    } else {
      log(
        `${who} hit the empty base (strength ${strength}). The Static Defence held.` +
          ` Static Defence ${draft.base.staticDefence}/${staticDefenceMax(draft)} left.`,
        'warn',
      );
    }
    return;
  }
  // Some raiders unsettle the defenders (all the time, or at night).
  const unsettled =
    (raiders && 'fightMultiplier' in raiders ? raiders.fightMultiplier : 1) *
    (raiders && 'nightFightMultiplier' in raiders && isNight(draft.turnsElapsed)
      ? raiders.nightFightMultiplier
      : 1);
  const fight = defenders.reduce(
    (sum, h) => sum + fightScore(h, draft.turnsElapsed, foe).result,
    floodlightFight(draft),
  );
  record.fight = fight;
  const fought = Math.min(Math.floor(fight * unsettled), strength - own);
  let left = strength - own - fought;
  // Defenders fighting with a healing weapon (Red Rain) are restored for it.
  if (fought > 0) {
    for (const h of defenders) {
      const weapon = equippedWeapon(h);
      const healed = healFromFighting(h);
      if (weapon && healed > 0) {
        log(`${h.info.firstName}’s ${ITEMS[weapon.item].name} restored ${healed} health.`, 'warn');
      }
    }
  }

  // What gets past the fight scores lands on each defender: an armed one's
  // weapon takes it as wear, an unarmed one's own health takes it.
  const wear =
    (hasTrait(foe, 'brutes') ? HORDE_TRAIT_RULES.brutes.wearMultiplier : 1) *
    (raiders && 'wearMultiplier' in raiders ? raiders.wearMultiplier : 1); // durability a point costs
  const armed = defenders.filter((h) => equippedWeapon(h));
  const unarmed = defenders.filter((h) => !equippedWeapon(h));
  const takers = [
    ...armed.map((h) => ({
      left: () => Math.floor((equippedWeapon(h)?.durability ?? 0) / wear),
      hit: () => {
        const weapon = equippedWeapon(h);
        if (weapon) weapon.durability = (weapon.durability ?? 0) - wear;
      },
    })),
    // Bare hands never take them below 1 health, unless they're already at
    // 1: then their one point is their life.
    ...unarmed.map((h) => {
      const floor = h.stats.health > 1 ? 1 : 0;
      return {
        left: () => h.stats.health - floor,
        hit: () => (h.stats.health -= 1),
      };
    }),
  ];
  const healthBefore = new Map(unarmed.map((h) => [h.id, h.stats.health]));
  const capacity = takers.reduce((sum, t) => sum + t.left(), 0);
  if (left <= capacity) {
    draft.baseAttacks.push(record);
    // Spread it evenly, one point at a time, over whatever can still take some.
    let weaponHits = 0;
    let wounds = 0;
    while (left > 0) {
      for (const [i, t] of takers.entries()) {
        if (left === 0 || t.left() <= 0) continue;
        t.hit();
        left -= 1;
        if (i < armed.length) weaponHits += 1;
        else wounds += 1;
      }
    }
    for (const h of armed) h.inventory = ensureEquipped(h.inventory);
    // Any wound adds 1 trauma, as in a fight away from the base.
    const hurt = unarmed.filter((h) => h.stats.health < (healthBefore.get(h.id) ?? 0));
    for (const h of hurt) h.stats.trauma = Math.min(maxTrauma(h), h.stats.trauma + 1);
    // The dead bite; raiders don't. A bare-handed defender hurt by a horde may be infected.
    if (event.kind === 'horde') {
      for (const h of hurt) {
        rollBite(draft, h, {
          threat: strength,
          damage: (healthBefore.get(h.id) ?? 0) - h.stats.health,
          ...(hasTrait(foe, 'plague') ? { plague: true } : {}),
        });
      }
    }
    const harm = [
      ...(weaponHits > 0 ? [`their weapons ${weaponHits * wear} wear`] : []),
      ...(wounds > 0 ? [`the unarmed ${wounds} health (+1 trauma each)`] : []),
    ];
    log(
      `${who} attacked the base (strength ${strength}). The Static Defence took ${own}, the defenders ${fought}` +
        (harm.length > 0 ? `, and ${harm.join(' and ')}.` : '.') +
        ` Static Defence ${draft.base.staticDefence}/${staticDefenceMax(draft)} left.`,
      'warn',
    );
    if (raiders) aftermath(draft, event, defenders, log);
    removeDead(draft); // anyone unarmed who was already at 1 health, or overcome by trauma
    return;
  }

  record.fell = true;
  draft.baseAttacks.push(record);
  baseFalls(
    draft,
    event,
    `${who} attacked the base (strength ${strength}) and broke through. The base has fallen.`,
  );
}

/**
 * What raiders do when the base holds: the shaken defenders gain trauma, and
 * thieves carry off whole stacks from base storage.
 */
function aftermath(
  draft: GameState,
  event: ScheduledEvent,
  defenders: readonly (typeof draft.humans)[number][],
  log: (message: string, tone: 'warn' | 'danger') => void,
): void {
  const raiders = event.raiders ? RAIDER_TYPES[event.raiders] : null;
  if (!raiders) return;
  if ('trauma' in raiders) {
    for (const h of defenders) {
      h.stats.trauma = Math.min(maxTrauma(h), h.stats.trauma + raiders.trauma);
    }
    log(
      `The ${raiders.name.toLowerCase()} left the defenders shaken (+${raiders.trauma} trauma).`,
      'warn',
    );
  }
  if ('steals' in raiders) {
    const rng = createRng(
      deriveSeed(draft.seed, `${STREAMS.raiders}/loot/turn${draft.turnsElapsed}`),
    );
    const taken: string[] = [];
    for (const [category, count] of Object.entries(raiders.steals)) {
      const stacks = draft.baseInventory.filter((s) => ITEMS[s.item].category === category);
      for (let i = 0; i < count && stacks.length > 0; i++) {
        const stack = rng.pick(stacks);
        stacks.splice(stacks.indexOf(stack), 1);
        draft.baseInventory = draft.baseInventory.filter((s) => s !== stack);
        taken.push(`${stack.quantity} ${ITEMS[stack.item].name}`);
      }
    }
    log(
      taken.length > 0
        ? `The ${raiders.name.toLowerCase()} made off with ${taken.join(', ')} from storage.`
        : `The ${raiders.name.toLowerCase()} found nothing in storage to take.`,
      'warn',
    );
  }
}

/**
 * An attack's strength once its horde's traits have had their say: screamers
 * bring more, and weather-bound dead are weaker in rain and stronger in heat.
 * (A siege's waves already split their total, see schedule.ts.) Raids are people.
 */
function attackStrength(event: ScheduledEvent, foe: Foe): number {
  const base = event.strength ?? 0;
  if (event.kind !== 'horde') return base;
  let strength = base;
  if (hasTrait(foe, 'screamers')) {
    strength *= HORDE_TRAIT_RULES.screamers.baseStrengthMultiplier;
  }
  if (hasTrait(foe, 'weatherBound')) {
    const w = HORDE_TRAIT_RULES.weatherBound;
    if (foe.weather === 'rain') strength *= w.rainStrengthMultiplier;
    if (foe.weather === 'heatWave') strength *= w.heatStrengthMultiplier;
  }
  return Math.round(strength);
}

/** " (runners and armoured, wave 2 of 3)" for an attack's log line, or nothing for a plain one. */
export function describeAttack(event: ScheduledEvent): string {
  const parts = [
    ...(event.raiders ? [RAIDER_TYPES[event.raiders].name.toLowerCase()] : []),
    ...(event.traits?.length ? [traitNames(event.traits)] : []),
    ...(event.wave ? [`wave ${event.wave.number} of ${event.wave.of}`] : []),
  ];
  return parts.length ? ` (${parts.join(', ')})` : '';
}

/** The base falls: everyone is lost, wherever they are, and the run is over. */
function baseFalls(draft: GameState, event: ScheduledEvent, message: string): void {
  addLog(draft, { turn: draft.turnsElapsed, tone: 'danger', message });
  for (const human of draft.humans) {
    const where = whereabouts(draft, [], human.id);
    draft.fallen.push({
      name: fullName(human),
      turn: draft.turnsElapsed,
      cause: event.kind === 'horde' ? 'Consumed when the base fell' : 'Killed when the base fell',
      place: where.type === 'mission' ? where.location.name : draft.base.name,
      survivedTurns: turnsSurvived(human, draft.turnsElapsed),
    });
  }
  draft.humans = [];
  draft.missions = [];
  for (const c of draft.base.construction) c.builderId = null;
}
