/**
 * RELATIONSHIPS
 *
 * How one survivor feels about another, as points from 0 to 100.
 * Directional: A's opinion of B can differ from B's opinion of A.
 */

export const RELATIONSHIP_RULES = {
  min: 0,
  max: 100,
  /**
   * Each starting relationship is a random whole number in this range,
   * rolled separately for each direction (A → B and B → A).
   */
  starting: { min: 0, max: 29 },
  /**
   * At the end of every turn, survivors in the same place (at the base, or
   * together on a mission, travelling or at a location) gain this much
   * towards each other, both ways, up to `max`.
   */
  perTurnTogether: 1,
  /**
   * Charm: every this many points of Charm, in either the one who warms or the
   * one warmed to, adds 1 to what A gains towards B each time they bond.
   */
  charmPerBonus: 20,
  /**
   * Intimidate, the cost of Discipline: every this many points of Intimidate
   * takes 1 off what the others gain towards that survivor each time they bond.
   */
  intimidatePerPenalty: 10,
} as const;

export interface RelationshipTier {
  /** Shown in brackets after the other person's name, e.g. "Sam Lee (Friend)". */
  name: string;
  /** Lowest points for this tier, inclusive. */
  min: number;
  /** Highest points for this tier, inclusive. */
  max: number;
  /**
   * Teamwork bonus on a location visit, for each relationship at this tier
   * between two members of the group (see src/sim/encounters/chances.ts):
   * added to the group's fight score and flee target, and taken off the
   * chance of alerting the horde (percentage points).
   */
  teamwork: number;
}

/**
 * Text descriptions by points, lowest first. The tiers must cover 0–100
 * with no gaps or overlaps; a test (humans.test.ts) checks this.
 */
export const RELATIONSHIP_TIERS = [
  { name: 'Distant', min: 0, max: 20, teamwork: 0 },
  { name: 'Acquaintance', min: 21, max: 40, teamwork: 1 },
  { name: 'Friend', min: 41, max: 60, teamwork: 2 },
  { name: 'Close Friend', min: 61, max: 80, teamwork: 3 },
  { name: 'Partners', min: 81, max: 100, teamwork: 4 },
] as const satisfies readonly RelationshipTier[];

/** What a loss costs one survivor, in trauma and stress. */
export interface GriefFelt {
  trauma: number;
  stress: number;
}

/**
 * GRIEF: what survivors feel when someone they were close to is lost (dies,
 * turns and is exiled, or is put down). Keys are relationship tier names
 * (RELATIONSHIP_TIERS); a tier not listed is unmoved. Rules in src/sim/grief.ts.
 */
export const GRIEF_RULES = {
  /** Any death, and turning (exile). Putting someone down has its own amounts (INFECTION_RULES.putDown). */
  loss: {
    Friend: { trauma: 1, stress: 1 },
    'Close Friend': { trauma: 2, stress: 1 },
    Partners: { trauma: 2, stress: 1 },
  },
  /**
   * Those somewhere else when it happens (on another mission, or at the base
   * while it happened out there) feel this share of it, rounded down; the
   * news reaches them straight away.
   */
  awayShare: 0.5,
} as const satisfies {
  loss: Record<string, GriefFelt>;
  awayShare: number;
};
