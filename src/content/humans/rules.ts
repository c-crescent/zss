/**
 * HUMAN RULES
 *
 * All the numbers that shape humans and how they are generated, in one place.
 * Formulas (e.g. how strength turns into health) live in
 * src/sim/humans/formulas.ts.
 */
export const HUMAN_RULES = {
  /** Longest name the player can give a survivor, in characters. */
  maxNameLength: 30,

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
    max: 20,
    /**
     * Every attribute except Luck gets one of these values, shuffled (so one
     * is 15, one 12, and so on). Luck is rolled on its own, anywhere from
     * `min` to `max`. The occupation's changes are added after, staying
     * within min–max.
     */
    startingSpread: [15, 12, 10, 8, 5],
  },

  skills: {
    /**
     * A skill's value = its linked attribute + the points trained in it.
     * Example: Strength 12 and 5 points in Unarmed gives Unarmed 17.
     * Every attribute point therefore adds one point to each linked skill.
     *
     * The value stays within min–max, except that a survivor trait's bonus
     * goes on top of the max (a trait's penalty doesn't). Because attributes go up
     * to 20 and skills up to 100, a skill can have at most 80 trained points
     * (so only an attribute of 20 reaches 100).
     */
    min: 1,
    max: 100,
    /**
     * Trained points at the start (every skill begins at 0): each number
     * goes to a different random skill, so two skills get +15, two others
     * +10 and two others +5. Add, remove or change numbers freely; each must
     * be within the trained-point limit.
     */
    startingSpread: [15, 15, 10, 10, 5, 5],
  },

  // Statistic maximums (health, stamina, hunger, thirst, stress, trauma) are
  // formulas: see src/sim/humans/formulas.ts.

  // Starting items: every survivor carries a kit of one weapon (for their
  // best weapon skill), one medicine and one food, picked from items marked
  // `startingItem` (see src/content/items and startingKit() in generate.ts).

  /** Everyone starts here. */
  startingLevel: 1,

  // Relationship points and their descriptions: see relationships.ts.
} as const;
