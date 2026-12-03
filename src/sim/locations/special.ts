import {
  CACHE_IDS,
  CACHES,
  FINDABLE_ITEM_IDS,
  LOCATION_RULES,
  SPECIAL_LOCATION_RULES,
  UNIQUE_ITEM_IDS,
  ZOMBIE_TIER_IDS,
  ZOMBIE_TIERS,
  itemDef,
  type CacheDef,
  type CacheId,
  type ItemCategoryId,
  type ItemId,
} from '@/content';
import { rollHordeTraits, traitChanceFor } from '../encounters/horde';
import { itemFindWeight } from '../findWeight';
import { addItem, weaponWeightByTier, type InventoryStack } from '../humans';
import { createRng, type Rng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import { distanceWeight, zombieWeight } from './difficulty';
import { itemCategories, weekStartTurn } from './generate';
import type { Location } from './location';

/**
 * Special locations (rules and caches in src/content/locations/special.ts):
 * from SPECIAL_LOCATION_RULES.firstWeek, a chance each week of one big
 * cache of a single kind of item, on top of the week's normal locations.
 * Far away and heavily infested; called "Unknown Place", with its items'
 * categories hidden, until scouting reveals the cache and its name.
 */

/** Every Tier 4 weapon: what an Armory's unique roll gives once no uniques are left. */
const TIER_4_WEAPONS = FINDABLE_ITEM_IDS.filter((id) => {
  const d = itemDef(id);
  return d.category === 'weapon' && d.tier === 4;
});

/** The id of a week's special location. */
export const specialLocationId = (week: number) => `w${week}-special`;

/** True for a special location (a cache). */
export const isSpecial = (location: Pick<Location, 'cache'>) => location.cache !== undefined;

/** `name`, or "name 2", "name 3"… if it's taken. */
function uniqueName(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

/**
 * The week's special location, or null if none appears. Rolled from its own
 * stream (`special/week<n>`), in this order: whether it appears, the cache,
 * the distance, the horde, how many items, each item, then (a cache with
 * `uniqueChance`) the unique roll and which unique.
 */
export function generateSpecialLocation(
  seed: string,
  week: number,
  takenNames: ReadonlySet<string> = new Set(),
  /** Uniques it can't roll (unavailableUniques: looted, or lying elsewhere on the map). */
  existingUniques: ReadonlySet<ItemId> = new Set(),
): Location | null {
  const r = SPECIAL_LOCATION_RULES;
  if (week < r.firstWeek) return null;
  const rng = createRng(deriveSeed(seed, `${STREAMS.special}/week${week}`));
  if (!rng.chance(r.chance)) return null;

  const cache = rng.pick(CACHE_IDS);
  const { max } = LOCATION_RULES.distance;
  const distance = rng.pickWeighted(
    Array.from({ length: max - r.minDistance + 1 }, (_, d) => r.minDistance + d),
    (d) => distanceWeight(d, week),
  );
  const floor = ZOMBIE_TIERS[r.minZombies].tier;
  const zombies = rng.pickWeighted(
    ZOMBIE_TIER_IDS.filter((z) => ZOMBIE_TIERS[z].tier >= floor),
    (z) => zombieWeight(z, week),
  );
  const items = rollCache(rng, cache, weekStartTurn(week), existingUniques);

  const traits = rollHordeTraits(
    createRng(deriveSeed(seed, `${STREAMS.hordeTraits}/loc/${specialLocationId(week)}`)),
    traitChanceFor(zombies),
    false,
  );

  return {
    id: specialLocationId(week),
    name: uniqueName(r.unknownName, takenNames),
    type: null,
    cache,
    week,
    touchedAtTurn: weekStartTurn(week),
    distance,
    scouted: false,
    hidden: { zombies, ...(traits.length > 0 ? { traits } : {}), items, npc: null },
  };
}

/** The items a cache can hold. */
export function cacheItems(def: CacheDef): ItemId[] {
  return FINDABLE_ITEM_IDS.filter((id) => {
    const d = itemDef(id);
    if (d.category !== def.category) return false;
    if (def.only === 'supplies') return d.category === 'consumable' && d.repairs !== undefined;
    if (def.only === 'skillItems') return d.category === 'consumable' && d.teaches !== undefined;
    return true;
  });
}

/** How likely each of a cache's items is: weapons by its tier weights, the rest as in location loot. */
function cacheWeight(def: CacheDef): (item: ItemId) => number {
  const tiers = def.tierWeights;
  return tiers ? (item) => weaponWeightByTier(item, tiers) : itemFindWeight;
}

/**
 * The chance of a unique with `left` of them still in the pool: `allLeft`
 * with all of them, in a straight line down to `oneLeft` with one; `oneLeft`
 * with none (the roll then gives a Tier 4 instead).
 */
export function uniqueChance(chance: { allLeft: number; oneLeft: number }, left: number): number {
  const total = UNIQUE_ITEM_IDS.length;
  if (left <= 1 || total <= 1) return chance.oneLeft;
  return chance.oneLeft + ((chance.allLeft - chance.oneLeft) * (left - 1)) / (total - 1);
}

/**
 * Rolls a cache's items: how many, then each one; then, with `uniqueChance`,
 * whether one of them is a unique weapon instead: one not in `existing`, or,
 * once none are left, a random Tier 4 weapon. Food is dated from `turn`.
 */
function rollCache(
  rng: Rng,
  cache: CacheId,
  turn: number,
  existing: ReadonlySet<ItemId>,
): InventoryStack[] {
  const def: CacheDef = CACHES[cache];
  const options = cacheItems(def);
  const weight = cacheWeight(def);
  const count = rng.int(def.amount.min, def.amount.max);
  const picks = Array.from({ length: count }, () => rng.pickWeighted(options, weight));
  const left = UNIQUE_ITEM_IDS.filter((id) => !existing.has(id));
  if (def.uniqueChance && rng.chance(uniqueChance(def.uniqueChance, left.length))) {
    picks[picks.length - 1] = rng.pick(left.length > 0 ? left : TIER_4_WEAPONS);
  }
  // Guaranteed items (drawn last, so nothing else in the cache moves): each takes a random pick's place.
  for (const item of def.guaranteed ?? []) picks[rng.int(0, picks.length - 1)] = item;
  let items: InventoryStack[] = [];
  for (const item of picks) items = addItem(items, item, 1, turn);
  return items;
}

/**
 * Reveals a location's hidden details (mutates the draft): marks it scouted
 * and, for a special location, gives it its cache's name (unique among
 * `takenNames`). Called when a scout finishes or a visit arrives.
 */
export function revealLocation(location: Location, takenNames: ReadonlySet<string>): void {
  if (location.scouted) return;
  location.scouted = true;
  if (location.cache) {
    const others = new Set(takenNames);
    others.delete(location.name);
    location.name = uniqueName(CACHES[location.cache].name, others);
  }
}

/**
 * The item categories shown on a location's card before anyone goes there:
 * its items' categories, except null (unknown) for a special location until
 * it's scouted.
 */
export function shownCategories(
  location: Pick<Location, 'cache' | 'scouted' | 'hidden'>,
): ItemCategoryId[] | null {
  return isSpecial(location) && !location.scouted ? null : itemCategories(location);
}
