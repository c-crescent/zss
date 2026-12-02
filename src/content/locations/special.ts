import type { ItemCategoryId, ItemId } from '../items';
import type { ZombieTierId } from './zombies';

/**
 * SPECIAL LOCATIONS
 *
 * Big caches of one kind of item, on top of the week's normal locations.
 * From `firstWeek`, each week has `chance` of one appearing (rolled when the
 * map is rerolled, from its own stream). It's always at least `minDistance`
 * turns away and has a horde of at least `minZombies`, both still rolled by
 * the week's usual weights (see difficulty.ts) above those floors. It lasts
 * its week, like any location.
 *
 * Until it's scouted it's called `unknownName` and its item categories
 * aren't shown; scouting (or arriving on a visit) reveals which cache it is
 * and gives it that cache's name. The UI marks it with the special border.
 *
 * Each cache holds `amount` items of one `category`, each a random item of
 * it (`only` narrows the items; weapons use `tierWeights`, otherwise as in
 * location loot), and with `uniqueChance` (scaling with how many are left) one
 * of them is a unique weapon
 * instead. One cache is picked at random, all equally likely.
 */
export const SPECIAL_LOCATION_RULES = {
  firstWeek: 2,
  /** Chance (0–1) each week, from `firstWeek`. */
  chance: 0.5,
  minDistance: 3,
  minZombies: 'many',
  /** Its name until it's scouted. */
  unknownName: 'Unknown Place',
} as const satisfies {
  firstWeek: number;
  chance: number;
  minDistance: number;
  minZombies: ZombieTierId;
  unknownName: string;
};

export interface CacheDef {
  /** The location's name once scouted. */
  name: string;
  category: ItemCategoryId;
  /** How many items, inclusive. */
  amount: { min: number; max: number };
  /**
   * Narrows a category's items: `supplies` = items that repair (fuel and
   * weapon supplies), `skillItems` = items that teach a skill.
   */
  only?: 'supplies' | 'skillItems';
  /**
   * Weapons only: how the weapons split between Tiers 1–5, within each
   * weapon type (a tier a type has no weapons in drops out for it).
   */
  tierWeights?: readonly [number, number, number, number, number];
  /**
   * Chance (0–1) that one of the items is instead a unique weapon (Tier 5):
   * one not looted yet this run and not lying elsewhere on the map. It
   * scales with how many are left: `allLeft` with every unique left, down in
   * a straight line to `oneLeft` with just one. With none left it's still
   * `oneLeft`, for a random Tier 4 weapon instead. At most one per cache.
   */
  uniqueChance?: { allLeft: number; oneLeft: number };
  /**
   * Items it always holds, one each, in place of random picks (the Serum in a
   * Field Hospital). They may be `cacheOnly` items, which nothing else holds.
   */
  guaranteed?: readonly ItemId[];
}

export const CACHES = {
  buildersDepot: {
    name: 'Builders’ Depot',
    category: 'material',
    amount: { min: 60, max: 100 },
  },
  armory: {
    name: 'Armory',
    category: 'weapon',
    amount: { min: 8, max: 12 },
    // Tiers 2–4 only; a 10% chance that one of them is a unique Tier 5 instead.
    tierWeights: [0, 40, 30, 20, 0],
    // 50% while all 9 are left, 45%, 40%… down to 10% with one left.
    uniqueChance: { allLeft: 0.5, oneLeft: 0.1 },
  },
  fieldHospital: {
    name: 'Field Hospital',
    category: 'medicine',
    amount: { min: 15, max: 25 },
    guaranteed: ['serum'],
  },
  rationDepot: {
    name: 'Ration Depot',
    category: 'food',
    amount: { min: 30, max: 50 },
  },
  supplyBunker: {
    name: 'Supply Bunker',
    category: 'consumable',
    amount: { min: 20, max: 30 },
    only: 'supplies',
  },
  library: {
    name: 'Abandoned Library',
    category: 'consumable',
    amount: { min: 8, max: 12 },
    only: 'skillItems',
  },
} as const satisfies Record<string, CacheDef>;

export type CacheId = keyof typeof CACHES;

export const CACHE_IDS = Object.keys(CACHES) as CacheId[];
