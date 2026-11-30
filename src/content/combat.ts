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

  /** Skills added up per survivor for a flee attempt (then averaged across the group). Reflexes is for dodging. */
  fleeSkills: ['athletics'],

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

  /**
   * Night (the "night" time slot, see src/sim/time.ts): easier to sneak and
   * slip away, harder to fight. `stealthBonus` percentage points come off the
   * alert chance, `fleeBonus` are added to the flee target (a d100 roll, so
   * also percentage points), and every survivor's fight score is multiplied
   * by `fightMultiplier` (rounded). Applies to every fight, including the
   * base's own defence.
   */
  night: { stealthBonus: 10, fleeBonus: 10, fightMultiplier: 0.9 },
} as const;
