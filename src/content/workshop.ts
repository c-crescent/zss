import type { ConstructionMaterial, FacilityId } from './base';
import type { ItemId } from './items';

/**
 * WORKSHOP
 *
 * Crafting at the base, once the Workshop is built (which needs a Generator
 * first). One survivor at a time crafts one thing: any weapon, or a batch of
 * weapon supplies. The materials are used up when crafting starts (from base
 * storage first, then survivors at the base) and given back if it's
 * cancelled. It then takes `turns` turns of work, minus 1 for every
 * BASE_RULES.engineeringPerTurnSaved points of the crafter's Engineering
 * (never under BASE_RULES.minimumBuildTurns), like building. The finished
 * item goes into base storage at full durability.
 *
 * Weapons cost what their tier costs (`tier` in weapons.ts; see
 * items/weaponTiers.ts): higher tiers cost more and take longer. Crafting uses
 * only Machine and Electronic Parts, so it never takes the Wood and Components
 * the base is built and repaired with.
 *
 * Supplies: Whetstones are cheap, Projectiles medium, Ammo expensive. Each
 * craft makes `makes` of them.
 */

export interface CraftCost {
  /** Materials used up when crafting starts. */
  cost: Partial<Record<ConstructionMaterial, number>>;
  /** Turns of work before Engineering. */
  turns: number;
}

export interface SupplyRecipeDef extends CraftCost {
  /** How many are made by one craft. */
  makes: number;
}

export const WORKSHOP_RULES = {
  /** The facility a base needs before anyone can craft. */
  facility: 'workshop',
  /**
   * Crafting a weapon, by its tier (index 0 is Tier 1; see weaponTiers.ts).
   * Tier 5 weapons are unique and can't be crafted.
   * Higher tiers take more parts, and longer.
   */
  weaponTiers: [
    { cost: { machineParts: 1 }, turns: 1 },
    { cost: { machineParts: 2, electronicParts: 1 }, turns: 2 },
    { cost: { machineParts: 3, electronicParts: 2 }, turns: 3 },
    { cost: { machineParts: 4, electronicParts: 3 }, turns: 4 },
  ],
  /** Weapon supplies, cheapest first. */
  supplies: {
    whetstone: { cost: { machineParts: 1 }, turns: 1, makes: 4 },
    projectiles: { cost: { machineParts: 2 }, turns: 1, makes: 4 },
    ammo: { cost: { machineParts: 2, electronicParts: 1 }, turns: 1, makes: 6 },
  },
} as const satisfies {
  facility: FacilityId;
  weaponTiers: readonly [CraftCost, CraftCost, CraftCost, CraftCost];
  supplies: Partial<Record<ItemId, SupplyRecipeDef>>;
};
