/**
 * LOCATION RULES
 *
 * The numbers that shape each day's locations.
 */
export const LOCATION_RULES = {
  /**
   * Locations on the map (not counting the base). At the start of every week
   * the map is rerolled back up to this many: locations survivors are still
   * travelling to or from are kept, and the rest are replaced.
   */
  count: 10,

  /** Turns to travel one way between the base and a location, inclusive. */
  distance: { min: 1, max: 5 },

  /** How many of the location type's item categories a location has, inclusive. */
  categories: { min: 1, max: 3 },

  /** Number of different items (stacks) found at a location, inclusive. */
  itemStacks: { min: 2, max: 5 },

  /** How many of each item, inclusive. */
  itemQuantity: { min: 1, max: 4 },

  /**
   * Chance (0–1) that another survivor is present, at locations whose zombie
   * tier allows it (see zombies.ts).
   */
  npcChance: 0.4,
} as const;

/** The player's base: a permanent location where every survivor starts. */
export const BASE = {
  id: 'base',
  /** The base's name at the start of a run; the player can rename it. */
  name: 'Base',
  /**
   * Supplies the base starts a new run with: this many different items
   * (stacks), each with this many of the item, all inclusive. Any item can
   * appear except vehicles.
   */
  startingItems: {
    stacks: { min: 4, max: 8 },
    quantity: { min: 1, max: 5 },
  },
} as const;
