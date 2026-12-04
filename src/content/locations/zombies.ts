/**
 * ZOMBIE TIERS
 *
 * How many zombies are at a location. Hidden until the location is scouted.
 *
 * `weight` is how common each tier is, relative to the others.
 * `allowsNpc`: whether another (non-player) survivor can be found there.
 * `tier`: danger level, 0 (none) to 5 (overwhelming). A horde's threat is
 *   tier × COMBAT_RULES.threatPerTier (see src/content/combat.ts).
 * `loot`: how much a location of this tier holds, as a multiple of the
 *   normal amount (the items of each category a location rolls are scaled by
 *   it, vehicles aside): the more dangerous the place, the more to gain. The
 *   values average about 1 over the tiers' weights at the tipping week.
 * `stealthChance`: chance (0–1) of taking an item without alerting the horde,
 *   before the survivors' Stealth is taken into account.
 * `minAlertChance`: the least the alert chance can fall to (percent), however
 *   stealthy the group: the bigger the horde, the harder it is to stay unheard.
 * The order here is the order from fewest to most.
 */

export interface ZombieTierDef {
  name: string;
  weight: number;
  allowsNpc: boolean;
  tier: number;
  loot: number;
  stealthChance: number;
  minAlertChance: number;
}

export const ZOMBIE_TIERS = {
  none: {
    name: 'None',
    weight: 10,
    allowsNpc: true,
    tier: 0,
    loot: 0.55,
    stealthChance: 1,
    minAlertChance: 0,
  },
  few: {
    name: 'Few',
    weight: 25,
    allowsNpc: true,
    tier: 1,
    loot: 0.75,
    stealthChance: 0.8,
    minAlertChance: 2,
  },
  moderate: {
    name: 'Moderate',
    weight: 25,
    allowsNpc: false,
    tier: 2,
    loot: 0.95,
    stealthChance: 0.6,
    minAlertChance: 5,
  },
  many: {
    name: 'Many',
    weight: 20,
    allowsNpc: false,
    tier: 3,
    loot: 1.15,
    stealthChance: 0.4,
    minAlertChance: 10,
  },
  excessive: {
    name: 'Excessive',
    weight: 12,
    allowsNpc: false,
    tier: 4,
    loot: 1.35,
    stealthChance: 0.2,
    minAlertChance: 15,
  },
  overwhelming: {
    name: 'Overwhelming',
    weight: 8,
    allowsNpc: false,
    tier: 5,
    loot: 1.55,
    stealthChance: 0,
    minAlertChance: 20,
  },
} as const satisfies Record<string, ZombieTierDef>;

export type ZombieTierId = keyof typeof ZOMBIE_TIERS;

export const ZOMBIE_TIER_IDS = Object.keys(ZOMBIE_TIERS) as ZombieTierId[];
