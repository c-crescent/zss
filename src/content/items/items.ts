import type { WeaponTypeId } from './weaponTypes';

/**
 * ITEMS
 *
 * Everything a survivor can carry or find. To add an item, copy an entry from
 * the same category below. The key (e.g. `kitchenKnife`) is the id used in
 * code and saves; `name` and `description` are shown to the player.
 *
 * Every item has:
 *   - category:     consumable, material, weapon, food, vehicle or medicine
 *   - weight:       kilograms, counted against encumbrance (vehicles: 0)
 *   - value:        trade value in dollars
 *   - startingItem: whether new survivors can start a run carrying it
 * Some categories need more (TypeScript will tell you if one is missing):
 *   - weapon:   weaponType (melee, ranged or firearm), durability (when new),
 *               damage. Weapons never stack: each is its own.
 *   - food:     restores { hunger?, thirst? }: how much of each it gives
 *               back; at least one (e.g. soup restores both),
 *               expiresInTurns (4 turns = 1 day, 28 = 1 week)
 *   - vehicle:  durability (when new). Vehicles never stack: each is its own.
 *   - medicine: heals (trauma stacks healed per use; it also heals
 *               ITEM_RULES.medicineHealthPerTrauma health per stack)
 * Optional:
 *   - consumable: repairs { weaponType, amount }: one item restores `amount`
 *               durability to a weapon of that type (see src/sim/repair.ts)
 */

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
  /** Repair supplies only: one item restores `amount` durability to a weapon of this type. */
  repairs?: { weaponType: WeaponTypeId; amount: number };
}
export interface MaterialItemDef extends BaseItemDef {
  category: 'material';
}
export interface WeaponItemDef extends BaseItemDef {
  category: 'weapon';
  weaponType: WeaponTypeId;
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
  /** Turns until it spoils, counted from when it's found or a run starts. */
  expiresInTurns: number;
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

export const ITEMS = {
  // ── Consumables ──────────────────────────────────────────
  flashlight: {
    name: 'Flashlight',
    category: 'consumable',
    description: 'A battery torch. Batteries not guaranteed.',
    weight: 0.3,
    value: 15,
    startingItem: true,
  },
  batteries: {
    name: 'Batteries',
    category: 'consumable',
    description: 'A pack of AA batteries.',
    weight: 0.1,
    value: 6,
    startingItem: false,
  },
  lighter: {
    name: 'Lighter',
    category: 'consumable',
    description: 'For fires, candles and the occasional cigarette.',
    weight: 0.05,
    value: 3,
    startingItem: true,
  },
  hammer: {
    name: 'Hammer',
    category: 'consumable',
    description: 'For building barricades.',
    weight: 0.7,
    value: 12,
    startingItem: true,
  },
  rope: {
    name: 'Rope',
    category: 'consumable',
    description: 'Fifteen metres of nylon rope.',
    weight: 1.5,
    value: 10,
    startingItem: true,
  },
  roadMap: {
    name: 'Road Map',
    category: 'consumable',
    description: 'A folded map of the local area.',
    weight: 0.1,
    value: 5,
    startingItem: true,
  },
  purificationTablets: {
    name: 'Purification Tablets',
    category: 'consumable',
    description: 'Makes questionable water drinkable.',
    weight: 0.05,
    value: 12,
    startingItem: false,
  },
  gasCan: {
    name: 'Gas Can',
    category: 'consumable',
    description: 'Five litres of petrol. Smells like freedom.',
    weight: 5,
    value: 25,
    startingItem: false,
  },

  // Repair supplies: each restores durability to one kind of weapon.
  whetstone: {
    name: 'Whetstone',
    category: 'consumable',
    description: 'Puts an edge back on knives, axes and bats with nails in.',
    weight: 0.3,
    value: 8,
    startingItem: true,
    repairs: { weaponType: 'melee', amount: 25 },
  },
  projectiles: {
    name: 'Projectiles',
    category: 'consumable',
    description: 'Arrows, bolts and the odd sharpened stick for bows and crossbows.',
    weight: 0.5,
    value: 6,
    startingItem: false,
    repairs: { weaponType: 'ranged', amount: 25 },
  },
  ammo: {
    name: 'Ammo',
    category: 'consumable',
    description: 'A box of mixed rounds. Something in here will fit.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    repairs: { weaponType: 'firearm', amount: 25 },
  },

  // ── Materials ────────────────────────────────────────────
  // Used to build facilities (see facilities.ts).
  wood: {
    name: 'Wood',
    category: 'material',
    description: 'Planks and beams, salvaged or freshly cut.',
    weight: 2,
    value: 2,
    startingItem: false,
  },
  components: {
    name: 'Components',
    category: 'material',
    description: 'Nails, screws, brackets and hinges.',
    weight: 0.5,
    value: 3,
    startingItem: false,
  },
  machineParts: {
    name: 'Machine Parts',
    category: 'material',
    description: 'Gears, bearings, belts and pipes.',
    weight: 1,
    value: 8,
    startingItem: false,
  },
  electronicParts: {
    name: 'Electronic Parts',
    category: 'material',
    description: 'Circuit boards, wiring and switches.',
    weight: 0.3,
    value: 10,
    startingItem: false,
  },

  // ── Weapons ──────────────────────────────────────────────
  kitchenKnife: {
    name: 'Kitchen Knife',
    category: 'weapon',
    weaponType: 'melee',
    durability: 30,
    damage: 8,
    description: 'Sharp, but not made for this.',
    weight: 0.3,
    value: 8,
    startingItem: true,
  },
  baseballBat: {
    name: 'Baseball Bat',
    category: 'weapon',
    weaponType: 'melee',
    durability: 60,
    damage: 12,
    description: 'Aluminium. Reliable.',
    weight: 1,
    value: 20,
    startingItem: true,
  },
  crowbar: {
    name: 'Crowbar',
    category: 'weapon',
    weaponType: 'melee',
    durability: 100,
    damage: 15,
    description: 'Opens doors and closes arguments.',
    weight: 2.5,
    value: 18,
    startingItem: true,
  },
  huntingBow: {
    name: 'Hunting Bow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 50,
    damage: 18,
    description: 'Quiet, reusable arrows. Takes practice.',
    weight: 1.2,
    value: 60,
    startingItem: false,
  },
  pistol: {
    name: 'Pistol',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 80,
    damage: 30,
    description: 'Loud. Every zombie for a block will hear it.',
    weight: 0.9,
    value: 250,
    startingItem: false,
  },

  // ── Food ─────────────────────────────────────────────────
  waterBottle: {
    name: 'Water Bottle',
    category: 'food',
    restores: { thirst: 30 },
    expiresInTurns: 224,
    description: 'One litre of clean water.',
    weight: 1,
    value: 4,
    startingItem: true,
  },
  fruitJuice: {
    name: 'Fruit Juice',
    category: 'food',
    restores: { hunger: 5, thirst: 20 },
    expiresInTurns: 112,
    description: 'A carton of long-life orange juice.',
    weight: 1,
    value: 4,
    startingItem: false,
  },
  cannedBeans: {
    name: 'Canned Beans',
    category: 'food',
    restores: { hunger: 25 },
    expiresInTurns: 1344,
    description: 'Calories in a tin.',
    weight: 0.4,
    value: 3,
    startingItem: true,
  },
  cannedSoup: {
    name: 'Canned Soup',
    category: 'food',
    restores: { hunger: 15, thirst: 10 },
    expiresInTurns: 1344,
    description: 'Better warm. Edible cold.',
    weight: 0.4,
    value: 3,
    startingItem: false,
  },
  energyBar: {
    name: 'Energy Bar',
    category: 'food',
    restores: { hunger: 10 },
    expiresInTurns: 448,
    description: 'Dense, sweet and nearly indestructible.',
    weight: 0.05,
    value: 2,
    startingItem: true,
  },
  freshApples: {
    name: 'Fresh Apples',
    category: 'food',
    restores: { hunger: 8 },
    expiresInTurns: 40,
    description: 'A bag of apples. Eat them soon.',
    weight: 0.6,
    value: 4,
    startingItem: false,
  },
  bread: {
    name: 'Loaf of Bread',
    category: 'food',
    restores: { hunger: 15 },
    expiresInTurns: 16,
    description: 'Goes stale in days, mouldy soon after.',
    weight: 0.5,
    value: 3,
    startingItem: false,
  },

  // ── Vehicles ─────────────────────────────────────────────
  bicycle: {
    name: 'Bicycle',
    category: 'vehicle',
    durability: 60,
    description: 'Silent and needs no fuel.',
    weight: 0,
    value: 80,
    startingItem: false,
  },
  motorbike: {
    name: 'Motorbike',
    category: 'vehicle',
    durability: 80,
    description: 'Fast, nimble and very loud.',
    weight: 0,
    value: 1500,
    startingItem: false,
  },
  car: {
    name: 'Car',
    category: 'vehicle',
    durability: 120,
    description: 'A family hatchback with half a tank.',
    weight: 0,
    value: 4000,
    startingItem: false,
  },

  // ── Medicine ─────────────────────────────────────────────
  bandages: {
    name: 'Bandages',
    category: 'medicine',
    heals: 1,
    description: 'A roll of clean bandages.',
    weight: 0.1,
    value: 5,
    startingItem: true,
  },
  painkillers: {
    name: 'Painkillers',
    category: 'medicine',
    heals: 1,
    description: 'Half a packet of ibuprofen.',
    weight: 0.1,
    value: 10,
    startingItem: true,
  },
  antiseptic: {
    name: 'Antiseptic',
    category: 'medicine',
    heals: 1,
    description: 'Keeps cuts from turning into something worse.',
    weight: 0.2,
    value: 8,
    startingItem: false,
  },
  firstAidKit: {
    name: 'First Aid Kit',
    category: 'medicine',
    heals: 3,
    description: 'Everything needed to patch up a serious wound.',
    weight: 0.8,
    value: 40,
    startingItem: false,
  },
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

/** An item's definition, typed as the general ItemDef (handy for narrowing by category). */
export function itemDef(id: ItemId): ItemDef {
  return ITEMS[id];
}
