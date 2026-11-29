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
} as const;

export interface RelationshipTier {
  /** Shown in brackets after the other person's name, e.g. "Sam Lee (Friend)". */
  name: string;
  /** Lowest points for this tier, inclusive. */
  min: number;
  /** Highest points for this tier, inclusive. */
  max: number;
}

/**
 * Text descriptions by points, lowest first. The tiers must cover 0–100
 * with no gaps or overlaps; a test (humans.test.ts) checks this.
 */
export const RELATIONSHIP_TIERS = [
  { name: 'Distant', min: 0, max: 20 },
  { name: 'Acquaintance', min: 21, max: 40 },
  { name: 'Friend', min: 41, max: 60 },
  { name: 'Close Friend', min: 61, max: 80 },
  { name: 'Partners', min: 81, max: 100 },
] as const satisfies readonly RelationshipTier[];
