import type { SkillId } from '../humans';
import type { WeaponTier } from './weaponTiers';
import type { WeaponTypeId } from './weaponTypes';

/**
 * ITEM TYPES
 *
 * What an item definition looks like. The items themselves are in one file
 * per category (consumables.ts, materials.ts, weapons.ts, food.ts,
 * vehicles.ts, medicine.ts) and joined in items.ts. To add an item, copy an
 * entry from the file of its category. The key (e.g. `kitchenKnife`) is the id used in
 * code and saves; `name` and `description` are shown to the player.
 *
 * Every item has:
 *   - category:     consumable, material, weapon, food, vehicle or medicine
 *   - weight:       kilograms, counted against encumbrance (vehicles: 0)
 *   - value:        trade value in dollars
 *   - startingItem: whether new survivors can start a run carrying it
 *                   (medicine and food; a starting weapon can be any weapon
 *                   of the type, weighted by tier)
 * Some categories need more (TypeScript will tell you if one is missing):
 *   - weapon:   weaponType (melee, ranged or firearm), tier (1–4, see
 *               weaponTiers.ts), durability (when new), damage. Weapons never stack: each is its own. Keep value
 *               near damage × durability × the type's valuePerPoint
 *               (weaponTypes.ts); a test allows 10% either way.
 *   - food:     restores { hunger?, thirst? }: how much of each it gives
 *               back; at least one (e.g. soup restores both),
 *               expiresInTurns (4 turns = 1 day, 28 = 1 week; leave it
 *               out for food that never spoils, like Water Bottles)
 *   - vehicle:  durability (when new). Vehicles never stack: each is its own.
 *               Every vehicle is a car; put its body type in the name.
 *   - medicine: heals (trauma stacks healed per use; it also heals
 *               ITEM_RULES.medicineHealthPerTrauma health per stack, plus the
 *               user's Medicine skill)
 * Optional:
 *   - food:     drink: true for drinks (the log and buttons say "drink", not "eat")
 *   - food:     cookedOnly: true for meals that can only be cooked (never
 *               found in locations, caravans, base supplies or kits)
 *   - consumable: repairs { target, amount }: one item restores `amount`
 *               durability to a weapon of that type, or to the survivor's
 *               vehicle with target 'vehicle' (see src/sim/repair.ts)
 *   - consumable: teaches: a skill id; using one adds 1 to that skill
 *               (see src/sim/consumables.ts)
 */

/** What a repair supply fixes: weapons of one type, or a vehicle. */
export type RepairTarget = WeaponTypeId | 'vehicle';

interface BaseItemDef {
  name: string;
  description: string;
  /** Kilograms. */
  weight: number;
  /** Trade value in dollars. */
  value: number;
  /** Can appear in a new survivor's starting inventory. */
  startingItem: boolean;
}

export interface ConsumableItemDef extends BaseItemDef {
  category: 'consumable';
  /**
   * Repair supplies only: one item restores `amount` durability to a weapon
   * of this type, or to the survivor's vehicle ('vehicle', e.g. fuel).
   */
  repairs?: { target: RepairTarget; amount: number };
  /**
   * How often it comes up in location loot, relative to the other
   * consumables (default 1). Only the ratios matter.
   */
  findWeight?: number;
  /**
   * Skill items only: using one adds 1 trained point to this skill of the
   * survivor who uses it (see src/sim/consumables.ts).
   */
  teaches?: SkillId;
}
export interface MaterialItemDef extends BaseItemDef {
  category: 'material';
  /**
   * How often this material comes up, relative to the others, wherever
   * materials are rolled (location loot, the base's starting materials,
   * starting packages). Only the ratios between materials matter.
   */
  findWeight: number;
}
export interface WeaponItemDef extends BaseItemDef {
  category: 'weapon';
  weaponType: WeaponTypeId;
  /** 1 (common, weak) to 4 (rare, strong): see weaponTiers.ts. */
  tier: WeaponTier;
  /** Durability when new. Each weapon tracks how much it has left. */
  durability: number;
  /** Damage per hit. */
  damage: number;
}
/** Hunger, thirst, or both. TypeScript requires at least one. */
export type FoodRestores =
  { hunger: number; thirst?: number } | { hunger?: number; thirst: number };

export interface FoodItemDef extends BaseItemDef {
  category: 'food';
  /**
   * How much hunger and/or thirst it gives back. At least one is required;
   * some food (e.g. soup) restores both.
   */
  restores: FoodRestores;
  /**
   * Turns until it spoils, counted from when it's found or a run starts.
   * Leave it out for food that never spoils: its stacks have no expiry turn,
   * so they all merge.
   */
  expiresInTurns?: number;
  /** Drinks (water, juice, milk…): survivors drink them rather than eat them. */
  drink?: true;
  /**
   * Meals only: made by cooking at the base (see src/content/cooking.ts),
   * never found, traded or carried from the start of a run.
   */
  cookedOnly?: true;
}
export interface VehicleItemDef extends BaseItemDef {
  category: 'vehicle';
  /** Vehicles don't count against encumbrance. */
  weight: 0;
  /** Durability when new. Each vehicle tracks how much it has left. */
  durability: number;
}
export interface MedicineItemDef extends BaseItemDef {
  category: 'medicine';
  /** How many trauma stacks one use heals. Also heals health, scaled by this (see ITEM_RULES). */
  heals: number;
}

export type ItemDef =
  | ConsumableItemDef
  | MaterialItemDef
  | WeaponItemDef
  | FoodItemDef
  | VehicleItemDef
  | MedicineItemDef;

export const ITEM_RULES = {
  /** How many of one item a single inventory slot (stack) can hold. */
  stack: { min: 1, max: 99 },
  /** How many vehicles one survivor can have. */
  maxVehiclesPerSurvivor: 1,
  /**
   * Medicine also heals health: this much per trauma stack it heals
   * (Bandages heal 1 trauma → 15 health; a First Aid Kit 3 → 45).
   */
  medicineHealthPerTrauma: 15,
} as const;
