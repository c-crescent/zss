/**
 * PROGRESSION RULES
 *
 * How survivors gain experience, levels and skill points.
 *
 * Experience comes from effort: every point of stamina a survivor spends
 * (while busy: travelling, scouting, building, fighting) is worth
 * `experiencePerStamina` experience. Fighting costs more stamina (see
 * SURVIVAL_RULES.fightingStaminaMultiplier), so it's worth more too.
 */
export const PROGRESSION_RULES = {
  /** Experience gained per point of stamina spent. */
  experiencePerStamina: 1,

  /** Experience needed for each level up. Any extra carries over. */
  experiencePerLevel: 100,

  /** Skill points awarded per level up, to spend on any skills. */
  skillPointsPerLevel: 15,

  /**
   * The levels a random survivor (another survivor at a location, a radio
   * recruit) can have in week 1, inclusive. Each week after, the range grows
   * by one level, the top then the bottom in turn: 1–2, 1–3, 2–3, 2–4, 3–4...
   * (see randomSurvivorLevels in sim/humans/progression.ts). They arrive with
   * the skill points those levels are worth, already spent at random.
   */
  randomSurvivorLevel: { min: 1, max: 2 },
} as const;
