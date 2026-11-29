import { RELATIONSHIP_RULES, RELATIONSHIP_TIERS, type RelationshipTier } from '@/content';

/**
 * The description tier for some relationship points, e.g. 45 → Friend.
 * Points outside the range are treated as the nearest end.
 */
export function relationshipTier(points: number): RelationshipTier {
  const clamped = Math.min(RELATIONSHIP_RULES.max, Math.max(RELATIONSHIP_RULES.min, points));
  // Compare with `max` only, so fractional points (20.5) fall into a tier too.
  const tier = RELATIONSHIP_TIERS.find((t) => clamped <= t.max);
  return tier ?? (RELATIONSHIP_TIERS.at(-1) as RelationshipTier);
}
