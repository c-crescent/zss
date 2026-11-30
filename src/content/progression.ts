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
} as const;
