import { LOCATION_RULES, ZOMBIE_TIERS, type ZombieTierId } from '@/content';

/**
 * How the weekly map gets harder or easier with the week (numbers in
 * LOCATION_RULES.difficulty): at the tipping week the weights are exactly
 * the ones in content; before it the dangerous and far ends are rarer, after
 * it more common, by a factor of `growthPerWeek` per week at the extremes
 * and proportionally less towards the middle.
 */

/** Multiplier for something at `position` (−1 = easiest end, +1 = hardest end) in `week`. */
function drift(position: number, week: number): number {
  const { tippingWeek, growthPerWeek } = LOCATION_RULES.difficulty;
  return Math.pow(growthPerWeek, (Math.max(1, week) - tippingWeek) * position);
}

/** How likely a horde size is at a location generated in `week` (relative to the others). */
export function zombieWeight(tier: ZombieTierId, week: number): number {
  const top = Math.max(...Object.values(ZOMBIE_TIERS).map((z) => z.tier));
  const position = (ZOMBIE_TIERS[tier].tier - top / 2) / (top / 2);
  return ZOMBIE_TIERS[tier].weight * drift(position, week);
}

/** How likely a distance (in turns) is at a location generated in `week`. */
export function distanceWeight(distance: number, week: number): number {
  const { min, max } = LOCATION_RULES.distance;
  const base = LOCATION_RULES.distanceWeights[distance - min] ?? 0;
  const half = (max - min) / 2;
  return base * drift(half === 0 ? 0 : (distance - min - half) / half, week);
}
