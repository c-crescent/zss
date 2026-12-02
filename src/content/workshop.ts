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
 * Weapons are sorted into tiers by their trade value: a weapon belongs to the
 * highest tier whose `minValue` it reaches. Better tiers cost more materials
 * (and the rarer ones) and take longer.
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

export interface WeaponTierDef extends CraftCost {
  name: string;
  /** The lowest weapon value ($) in this tier. */
  minValue: number;
}

export interface SupplyRecipeDef extends CraftCost {
  /** How many are made by one craft. */
  makes: number;
}

export const WORKSHOP_RULES = {
  /** The facility a base needs before anyone can craft. */
  facility: 'workshop',
  /** Lowest tier first; every weapon is in one (the first starts at 0). */
  weaponTiers: [
    { name: 'Tier 1', minValue: 0, cost: { wood: 2, components: 2 }, turns: 1 },
    { name: 'Tier 2', minValue: 25, cost: { wood: 3, components: 4, machineParts: 1 }, turns: 2 },
    {
      name: 'Tier 3',
      minValue: 60,
      cost: { wood: 4, components: 6, machineParts: 3, electronicParts: 1 },
      turns: 3,
    },
    {
      name: 'Tier 4',
      minValue: 200,
      cost: { wood: 2, components: 8, machineParts: 6, electronicParts: 3 },
      turns: 4,
    },
  ],
  /** Weapon supplies, cheapest first. */
  supplies: {
    whetstone: { cost: { wood: 1, components: 1 }, turns: 1, makes: 2 },
    projectiles: { cost: { wood: 2, components: 2 }, turns: 1, makes: 2 },
    ammo: { cost: { components: 2, machineParts: 2, electronicParts: 1 }, turns: 1, makes: 2 },
  },
} as const satisfies {
  facility: FacilityId;
  weaponTiers: readonly WeaponTierDef[];
  supplies: Partial<Record<ItemId, SupplyRecipeDef>>;
};
