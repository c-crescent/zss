/**
 * COMBAT RULES
 *
 * The numbers behind looting, hordes, fighting and fleeing. The formulas
 * themselves are in src/sim/encounters/ (each with an explanation shown to
 * the player).
 */
export const COMBAT_RULES = {
  /** A horde's threat = its zombie tier (0–5) × this. */
  threatPerTier: 50,

  /** Dice rolled for alerts, fleeing and dodging: 1 to this, inclusive. */
  dieSides: 100,

  /** Skills added up per survivor for a flee attempt (then averaged across the group). */
  fleeSkills: ['reflexes', 'athletics'],

  /** The skill a survivor dodges with (plus their own Luck). */
  dodgeSkill: 'reflexes',

  /**
   * Fighting bare-handed: this skill, plus this attribute as bonus damage.
   * (A survivor's fight score is their best option: any weapon they carry,
   * or bare hands.)
   */
  unarmedSkill: 'unarmed',
  unarmedBonusAttribute: 'strength',

  /**
   * Luck, added flat to every survivor-driven roll: the group's checks at a
   * location (alerting the horde, fleeing, persuading or intimidating another
   * survivor) add the average of this attribute across everyone there;
   * personal rolls (a dodge, cooking a meal) add the survivor's own.
   */
  luckAttribute: 'luck',
} as const;
