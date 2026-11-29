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

  /**
   * Skills added up per survivor for a flee attempt (then averaged across
   * the group). Driving only counts for a survivor who has a vehicle.
   */
  fleeSkills: ['reflexes', 'climb', 'swim'],
  fleeVehicleSkill: 'driving',

  /**
   * Fighting bare-handed: this skill, plus this attribute as bonus damage.
   * (A survivor's fight score is their best option: any weapon they carry,
   * or bare hands.)
   */
  unarmedSkill: 'unarmed',
  unarmedBonusAttribute: 'strength',

  /**
   * Luck: the group's checks at a location (alerting the horde, fleeing) add
   * the average of this attribute across everyone there; a survivor's dodge
   * adds their own.
   */
  luckAttribute: 'luck',
} as const;
