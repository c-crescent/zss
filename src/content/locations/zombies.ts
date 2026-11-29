/**
 * ZOMBIE TIERS
 *
 * How many zombies are at a location. Hidden until the location is scouted.
 *
 * `weight` is how common each tier is, relative to the others.
 * `allowsNpc`: whether another (non-player) survivor can be found there.
 * The order here is the order from fewest to most.
 */

export interface ZombieTierDef {
  name: string;
  weight: number;
  allowsNpc: boolean;
}

export const ZOMBIE_TIERS = {
  none: { name: 'None', weight: 10, allowsNpc: true },
  few: { name: 'Few', weight: 25, allowsNpc: true },
  moderate: { name: 'Moderate', weight: 25, allowsNpc: false },
  many: { name: 'Many', weight: 20, allowsNpc: false },
  excessive: { name: 'Excessive', weight: 12, allowsNpc: false },
  overwhelming: { name: 'Overwhelming', weight: 8, allowsNpc: false },
} as const satisfies Record<string, ZombieTierDef>;

export type ZombieTierId = keyof typeof ZOMBIE_TIERS;

export const ZOMBIE_TIER_IDS = Object.keys(ZOMBIE_TIERS) as ZombieTierId[];
