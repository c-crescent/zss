import type { ConstructionMaterial } from './facilities';

/**
 * BASE RULES
 *
 * The numbers that shape the base. (The base's starting name and its random
 * starting supplies are in src/content/locations/rules.ts, under BASE.)
 */
export const BASE_RULES = {
  /** Longest name the player can give the base, in characters. */
  maxNameLength: 30,

  /** How many survivors can live at the base at once, at the start of a run. */
  startingSurvivorSlots: 10,

  /**
   * The base's own fortification at the start of a run. The total the base
   * defends with also adds the fight scores of everyone at the base (see
   * src/sim/base/fortify.ts).
   */
  startingFortification: 0,

  /** Fortification each survivor assigned to fortify adds per turn at the base. */
  fortifyPerTurn: 30,

  /** Most facilities the base can have, counting ones being built. */
  facilitySlots: 10,

  /**
   * Building: a construction only progresses while exactly one survivor is
   * assigned to it and is at the base. Every this-many points of the
   * builder's Engineering skill take 1 turn off the build time (rounded
   * down), but a build always takes at least `minimumBuildTurns`.
   */
  engineeringPerTurnSaved: 5,
  minimumBuildTurns: 1,

  /**
   * Construction materials the base starts a run with, on top of its random
   * supplies: a random amount in each range, inclusive.
   */
  startingMaterials: {
    wood: { min: 12, max: 24 },
    components: { min: 6, max: 12 },
    machineParts: { min: 0, max: 6 },
    electronicParts: { min: 0, max: 6 },
  } satisfies Record<ConstructionMaterial, { min: number; max: number }>,
} as const;
