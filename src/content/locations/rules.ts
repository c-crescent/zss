/**
 * LOCATION RULES
 *
 * The numbers that shape each day's locations.
 */
export const LOCATION_RULES = {
  /**
   * Normal locations on the map (not counting the base or a special
   * location). One that's replaced (see below) gets a new one in its place,
   * so the map always has this many.
   */
  count: 10,

  /**
   * Days a location lasts untouched (no mission going to, at or coming back
   * from it) before it's replaced by a new one. A location left empty (no
   * items, no survivor) is replaced as soon as the group leaves it.
   */
  refreshAfterDays: 3,

  /** Turns to travel one way between the base and a location, inclusive. */
  distance: { min: 1, max: 5 },

  /**
   * How common each distance is among the locations that aren't one of the
   * guaranteed ones (the map always holds one of every distance and one of
   * every horde size, see generateLocations and generateReplacement), at the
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
  difficulty: { tippingWeek: 6, growthPerWeek: 1.35 },

  /** How many of the location type's item categories a location has, inclusive. */
  categories: { min: 1, max: 3 },

  // How many items of each category a location has: see categoryMax() in locationTypes.ts.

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
