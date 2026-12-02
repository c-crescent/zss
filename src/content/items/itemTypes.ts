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
 *               weaponTiers.ts), durability (when new), damage.
 *               Optional luckBonus / skillBonus: Luck / skills added
 *               while it's equipped;
 *               dayDamageMultiplier: damage × this by day;
 *               selfRepairPerTurn: durability it mends itself each turn;
 *               ageDamageYears: +1 damage per this many years of the
 *               wielder's age; damagePerTrauma: +this much damage per
 *               point of the wielder's trauma; healPerFight: health the
 *               wielder gets back every turn they fight with it;
 *               needsDrainMultiplier: hunger and thirst fall at this
 *               fraction of the rate while it's equipped. Weapons never stack: each is its own. Keep value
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
 *   - medicine: treatsInfection / curesInfection: infection medicines (heals 0);
 *               cacheOnly: a special cache id, for items only a cache holds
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
  /**
   * While equipped: added to the wielder's Luck, even past the usual
   * maximum (see effectiveLuck in src/sim/humans/weapons.ts).
   */
  luckBonus?: number;
  /**
   * While equipped: added to the wielder's skills, up to the skill maximum
   * (see effectiveSkill in src/sim/humans/weapons.ts), e.g. `{ stealth: 40 }`.
   */
  skillBonus?: Partial<Record<SkillId, number>>;
  /**
   * Its damage is multiplied by this by day (the morning and afternoon slots;
   * see damageAt in src/sim/humans/weapons.ts).
   */
  dayDamageMultiplier?: number;
  /**
   * Durability it restores to itself every turn, wherever it is, up to its
   * maximum (see src/sim/selfRepair.ts).
   */
  selfRepairPerTurn?: number;
  /**
   * Extra damage from its wielder's age: +1 for every this many years of
   * age, rounded down (see damageAt in src/sim/humans/weapons.ts).
   */
  ageDamageYears?: number;
  /**
   * Extra damage for every point of trauma its wielder has (see damageAt in
   * src/sim/humans/weapons.ts).
   */
  damagePerTrauma?: number;
  /**
   * Health it restores to its wielder (up to their maximum) every turn they
   * fight with it (see healFromFighting in src/sim/humans/weapons.ts).
   */
  healPerFight?: number;
  /**
   * While equipped: its wielder's hunger and thirst fall at this fraction of
   * the usual rate (0.5 = half as fast); see needsDrain in
   * src/sim/humans/weapons.ts.
   */
  needsDrainMultiplier?: number;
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
  /**
   * Meals only: stamina restored and stress eased when it's eaten, on top of
   * hunger and thirst. Stamina is 20% higher at a base with a Dining Area;
   * stress isn't scaled (it's too small a number).
   */
  relief?: { stamina: number; stress: number };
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
  /**
   * How often it comes up in location loot, relative to the other
   * medicines (default 1). Only the ratios matter.
   */
  findWeight?: number;
  /**
   * Antiseptic: using one (by hand, or on their own) also tries to clean a
   * fresh bite (see docs/infection.md).
   */
  cleansWounds?: true;
  /**
   * Antibiotics: using one pauses an infection's countdown instead of
   * healing (see docs/infection.md). Never used automatically.
   */
  treatsInfection?: true;
  /**
   * Serum: using one removes an infection at any stage. Never used
   * automatically.
   */
  curesInfection?: true;
  /**
   * Only ever generated by this special cache (a CACHES id), never by loot,
   * caravans, base supplies, kits or packages. A test checks the id.
   */
  cacheOnly?: string;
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
