/**
 * INFECTION RULES
 *
 * Every number for bites and infection (design: docs/infection.md). Edit them
 * here to rebalance; nothing else needs to change. One game turn is 6 hours,
 * so 4 turns make a day.
 *
 * Only the dead bite: raids and hostile survivors never infect.
 */

/** Where a bite lands. It sets the cost of cutting it out and how long they have. */
export type InfectionSite = 'arm' | 'leg' | 'body';

export const INFECTION_SITES = ['arm', 'leg', 'body'] as const satisfies readonly InfectionSite[];

export const INFECTION_RULES = {
  /**
   * The bite roll, a d100 "under the chance" after a survivor takes damage
   * from the dead:
   *   tierPoints × tierRisk + ⌊damage ÷ damagePerPoint⌋ + closeQuarters
   *   − ⌊Endurance ÷ enduranceDivisor⌋, kept between minChance and maxChance.
   * `tierPoints` is the threat divided by COMBAT_RULES.threatPerTier.
   */
  bite: {
    tierRisk: 6,
    damagePerPoint: 10,
    /** Added for the bare-handed fighting cost: up close. */
    closeQuarters: 7,
    enduranceDivisor: 5,
    minChance: 1,
    maxChance: 35,
  },

  /** Where a bite lands: weights (only the ratios matter). */
  siteWeights: { arm: 35, leg: 35, body: 30 },

  /**
   * Incubation, in turns: rolled between `min` and `max`, plus
   * ⌊Endurance ÷ enduranceDivisor⌋; a body bite then loses `bodyReduction` of
   * it (rounded down), never below `minIncubation`.
   */
  incubation: {
    min: 8,
    max: 16,
    enduranceDivisor: 5,
    bodyReduction: 0.3,
    minIncubation: 4,
  },

  /** Cleaning the wound (Antiseptic): only in the Bitten stage and this many turns after the bite. */
  clean: {
    windowTurns: 2,
    /** The chance is base + Medicine skill + Luck, at most `max`. */
    base: 40,
    max: 95,
    bodyPenalty: 15,
  },

  /** Antibiotics pause the countdown: turns per dose, and the most pause one infection can have. */
  antibiotics: {
    suppressTurns: 8,
    maxSuppressedTotal: 24,
  },

  /** Amputation: allowed in the Bitten and Feverish stages, needs Bandages. */
  amputation: {
    /** At a Clinic: safe, but the patient needs at least this much health. */
    clinicMinHealth: 30,
    /** Without a Clinic: base + Medicine skill + Luck, at most `max`, less `bodyPenalty` for a body bite. */
    improvised: { base: 40, max: 90, bodyPenalty: 15, extraTrauma: 1 },
    /** A botched improvised cut: this share of their health lost, and this much trauma. */
    botched: { healthShare: 0.6, trauma: 2 },
    /** The price of a successful cut, by site. */
    price: {
      arm: { healthShare: 0.4, trauma: 2, loses: { strength: 2 } },
      leg: { healthShare: 0.4, trauma: 2, loses: { speed: 2 } },
      body: { healthShare: 0.6, trauma: 3, loses: { strength: 1, speed: 1 } },
    },
  },

  /** What the stages do (a third of the incubation each: Bitten, Feverish, Critical). */
  stages: {
    /** Feverish: fight score is multiplied by this (rounded), and rest recovers this share of stamina. */
    feverishFightMultiplier: 0.75,
    feverishRestMultiplier: 0.5,
    /** Stress for a Friend or better at the same place, once, when the Feverish stage starts. */
    feverishStressForFriends: 1,
  },

  /**
   * When a survivor turns they are exiled; those at the same place who were
   * close to them grieve. Keys are relationship tier names (see
   * RELATIONSHIP_TIERS); a tier not listed is unmoved.
   */
  grief: {
    Friend: { trauma: 1, stress: 1 },
    'Close Friend': { trauma: 2, stress: 1 },
    Partners: { trauma: 2, stress: 1 },
  },

  /** Putting a survivor down: trauma for those at the same place who were close (tier names as in `grief`). */
  putDown: {
    Friend: 1,
    'Close Friend': 2,
    Partners: 2,
  },
} as const;
