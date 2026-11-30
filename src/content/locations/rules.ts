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

  /**
   * How common each distance is among the locations that aren't one of the
   * guaranteed ones (each week's first locations always include one of every
   * distance and one of every horde size, see generateLocations), at the
   * tipping week below. Relative numbers; index 0 = distance `distance.min`.
   */
  distanceWeights: [25, 25, 20, 15, 15],

  /**
   * How the weights drift as the game goes on. The weights of the horde
   * sizes (ZOMBIE_TIERS[...].weight) and of the distances above are exactly
   * as written in `tippingWeek`. Each week after it, the overwhelming
   * hordes and furthest locations get `growthPerWeek` times more likely and
   * the none/closest ones that much less likely, in between in proportion
   * (and the reverse for each week before it). So early weeks have easier
   * hordes and closer locations, later ones harder and further.
   */
  difficulty: { tippingWeek: 6, growthPerWeek: 1.2 },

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
} as const;
