/**
 * ZOMBIE TIERS
 *
 * How many zombies are at a location. Hidden until the location is scouted.
 *
 * `weight` is how common each tier is, relative to the others.
 * `allowsNpc`: whether another (non-player) survivor can be found there.
 * `tier`: danger level, 0 (none) to 5 (overwhelming). A horde's threat is
 *   tier × COMBAT_RULES.threatPerTier (see src/content/combat.ts).
 * `stealthChance`: chance (0–1) of taking an item without alerting the horde,
 *   before the survivors' Stealth is taken into account.
 * The order here is the order from fewest to most.
 */

export interface ZombieTierDef {
  name: string;
  weight: number;
  allowsNpc: boolean;
  tier: number;
  stealthChance: number;
}

export const ZOMBIE_TIERS = {
  none: { name: 'None', weight: 10, allowsNpc: true, tier: 0, stealthChance: 1 },
  few: { name: 'Few', weight: 25, allowsNpc: true, tier: 1, stealthChance: 0.8 },
  moderate: { name: 'Moderate', weight: 25, allowsNpc: false, tier: 2, stealthChance: 0.6 },
  many: { name: 'Many', weight: 20, allowsNpc: false, tier: 3, stealthChance: 0.4 },
  excessive: { name: 'Excessive', weight: 12, allowsNpc: false, tier: 4, stealthChance: 0.2 },
  overwhelming: { name: 'Overwhelming', weight: 8, allowsNpc: false, tier: 5, stealthChance: 0 },
} as const satisfies Record<string, ZombieTierDef>;

export type ZombieTierId = keyof typeof ZOMBIE_TIERS;

export const ZOMBIE_TIER_IDS = Object.keys(ZOMBIE_TIERS) as ZombieTierId[];
