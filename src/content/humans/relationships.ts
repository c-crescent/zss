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
