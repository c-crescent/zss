/**
 * WEAPON TIERS
 *
 * Every weapon is in one tier (`tier` in weapons.ts), 1 the most common and
 * weakest, 5 the rarest and strongest. Each weapon type has 6 / 4 / 3 / 2
 * weapons in tiers 1–4, and Tier 5 is 9 unique weapons, 3 of each type
 * (only one of each exists at a time; only an Armory holds them), and a higher
 * tier's weapons always hit harder and
 * last longer (damage × durability) than a lower tier's of the same type
 * (a content test checks both).
 *
 * `findWeight`: how the weapons found anywhere at random (location loot,
 * caravans, the base's starting weapons, starting packages) split between
 * the tiers: 4 : 3 : 2 : 1 means 4 in every 10 are Tier 1 and 1 in 10 Tier 4,
 * however many weapons each tier has. A tier with no weapons is left out.
 * The UI colours weapon names by tier (Tier 1 plain, then green, blue,
 * purple, gold). Crafting a tier costs more the higher
 * it is (src/content/workshop.ts).
 */

export type WeaponTier = 1 | 2 | 3 | 4 | 5;

export interface WeaponTierDef {
  name: string;
  /** Share of the weapons found at random that are this tier (relative). */
  findWeight: number;
  /**
   * Unique weapons: only one of each exists at a time in a run, never rolled
   * at random (left out of FINDABLE_ITEM_IDS) or crafted; only an Armory
   * can hold one (src/content/locations/special.ts).
   */
  unique?: true;
}

/** By tier: index 0 is Tier 1. */
export const WEAPON_TIERS = [
  { name: 'Tier 1', findWeight: 4 },
  { name: 'Tier 2', findWeight: 3 },
  { name: 'Tier 3', findWeight: 2 },
  { name: 'Tier 4', findWeight: 1 },
  // Unique: never rolled at random (findWeight 0), only found in an Armory.
  { name: 'Unique', findWeight: 0, unique: true },
] as const satisfies readonly WeaponTierDef[];
