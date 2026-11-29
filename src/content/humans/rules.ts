/**
 * HUMAN RULES
 *
 * All the numbers that shape humans and how they are generated, in one place.
 * Formulas (e.g. how strength turns into health) live in
 * src/sim/humans/formulas.ts.
 */
export const HUMAN_RULES = {
  /**
   * Starting a run: the player recruits survivors over `rounds` rounds,
   * picking 1 of `choicesPerRound` generated candidates each round. So a run
   * starts with `rounds` survivors.
   */
  recruitment: { rounds: 3, choicesPerRound: 3 },

  /** Age range of generated survivors, inclusive. */
  age: { min: 18, max: 65 },

  /** Occupation attribute changes must add up to exactly this (see occupations.ts). */
  occupationAttributeTotal: 3,

  attributes: {
    min: 1,
    max: 10,
    /**
     * Every attribute starts at `min`; this many extra points are then
     * scattered at random across them, never taking one above `startingMax`.
     * (6 attributes at 1 plus 20 points: the average is about 4.3.) The
     * occupation's changes are added after, and can go above `startingMax`
     * (up to `max`).
     */
    startingPoints: 20,
    startingMax: 8,
  },

  skills: {
    /**
     * A skill's value = its linked attribute + the ranks trained in it.
     * Example: Strength 6 and 2 trained ranks in Unarmed gives Unarmed 8.
     * Every attribute point therefore adds one point to each linked skill.
     *
     * The final value always stays within min–max. Because attributes go up
     * to 10 and skills up to 30, a skill can have at most 20 trained ranks.
     */
    min: 1,
    max: 30,
    /**
     * Trained ranks at the start: each number goes to a different random
     * skill (a 4-3-2-1 spread, repeated to make 15 points). Add, remove or
     * change numbers freely; each must be within the trained-rank limit.
     */
    startingSpread: [4, 4, 3, 2, 1, 1],
  },

  // Statistic maximums (health, stamina, hunger, thirst, stress, trauma) are
  // formulas: see src/sim/humans/formulas.ts.

  /**
   * Number of random starting items rolled per survivor (see src/content/items),
   * inclusive. In a new game these go into the base inventory, not on the
   * survivors, for the player to hand out.
   */
  startingItems: { min: 1, max: 3 },

  /** Everyone starts here. */
  startingLevel: 1,

  // Relationship points and their descriptions: see relationships.ts.
} as const;
