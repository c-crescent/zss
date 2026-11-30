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
 *               damage. Weapons never stack: each is its own. Keep value
 *               near damage × durability × the type's valuePerPoint
 *               (weaponTypes.ts); a test allows 10% either way.
 *   - food:     restores { hunger?, thirst? }: how much of each it gives
 *               back; at least one (e.g. soup restores both),
 *               expiresInTurns (4 turns = 1 day, 28 = 1 week)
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
    description: 'Five litres of petrol. Tops up a car: +40 durability.',
    weight: 5,
    value: 25,
    startingItem: false,
    repairs: { target: 'vehicle', amount: 40 },
  },

  // Repair supplies: each restores durability to one kind of weapon.
  whetstone: {
    name: 'Whetstone',
    category: 'consumable',
    description: 'Puts an edge back on knives, axes and bats with nails in.',
    weight: 0.3,
    value: 8,
    startingItem: true,
    repairs: { target: 'melee', amount: 25 },
  },
  projectiles: {
    name: 'Projectiles',
    category: 'consumable',
    description: 'Arrows, bolts and the odd sharpened stick for bows and crossbows.',
    weight: 0.5,
    value: 6,
    startingItem: false,
    repairs: { target: 'ranged', amount: 25 },
  },
  ammo: {
    name: 'Ammo',
    category: 'consumable',
    description: 'A box of mixed rounds. Something in here will fit.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    repairs: { target: 'firearm', amount: 25 },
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
  // 15 of each weapon type. Value scales with damage × durability (the
  // weapon's total damage over its life); a test keeps it within 10%.

  screwdriver: {
    name: 'Screwdriver',
    category: 'weapon',
    weaponType: 'melee',
    durability: 25,
    damage: 6,
    description: 'Flathead. Better in an eye socket than a screw.',
    weight: 0.2,
    value: 4,
    startingItem: true,
  },
  kitchenKnife: {
    name: 'Kitchen Knife',
    category: 'weapon',
    weaponType: 'melee',
    durability: 30,
    damage: 8,
    description: 'Sharp, but not made for this.',
    weight: 0.3,
    value: 6,
    startingItem: true,
  },
  policeBaton: {
    name: 'Police Baton',
    category: 'weapon',
    weaponType: 'melee',
    durability: 120,
    damage: 9,
    description: 'Telescopic steel. Barely dents, barely kills.',
    weight: 0.6,
    value: 27,
    startingItem: true,
  },
  golfClub: {
    name: 'Golf Club',
    category: 'weapon',
    weaponType: 'melee',
    durability: 40,
    damage: 10,
    description: 'A seven iron. The shaft bends after a few swings.',
    weight: 0.4,
    value: 10,
    startingItem: true,
  },
  tireIron: {
    name: 'Tire Iron',
    category: 'weapon',
    weaponType: 'melee',
    durability: 90,
    damage: 11,
    description: 'Found in every boot. Hard to break.',
    weight: 1.2,
    value: 25,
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
    value: 18,
    startingItem: true,
  },
  shovel: {
    name: 'Shovel',
    category: 'weapon',
    weaponType: 'melee',
    durability: 90,
    damage: 13,
    description: 'Digs graves and fills them.',
    weight: 2,
    value: 29,
    startingItem: false,
  },
  hatchet: {
    name: 'Hatchet',
    category: 'weapon',
    weaponType: 'melee',
    durability: 65,
    damage: 14,
    description: 'A camping axe, light enough for one hand.',
    weight: 0.7,
    value: 23,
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
    value: 38,
    startingItem: true,
  },
  machete: {
    name: 'Machete',
    category: 'weapon',
    weaponType: 'melee',
    durability: 70,
    damage: 17,
    description: 'Made for jungle, works on crowds.',
    weight: 0.8,
    value: 30,
    startingItem: false,
  },
  spikedBat: {
    name: 'Spiked Bat',
    category: 'weapon',
    weaponType: 'melee',
    durability: 55,
    damage: 18,
    description: 'A bat with nails in. The nails work loose.',
    weight: 1.3,
    value: 25,
    startingItem: false,
  },
  fireAxe: {
    name: 'Fire Axe',
    category: 'weapon',
    weaponType: 'melee',
    durability: 85,
    damage: 21,
    description: 'Red handle, heavy head, made for doors.',
    weight: 2.5,
    value: 45,
    startingItem: false,
  },
  pickaxe: {
    name: 'Pickaxe',
    category: 'weapon',
    weaponType: 'melee',
    durability: 95,
    damage: 22,
    description: 'Slow to swing, hard to stop.',
    weight: 3,
    value: 52,
    startingItem: false,
  },
  katana: {
    name: 'Katana',
    category: 'weapon',
    weaponType: 'melee',
    durability: 60,
    damage: 24,
    description: 'Probably decorative. Still very sharp.',
    weight: 1.1,
    value: 36,
    startingItem: false,
  },
  sledgehammer: {
    name: 'Sledgehammer',
    category: 'weapon',
    weaponType: 'melee',
    durability: 110,
    damage: 25,
    description: 'Ends any fight it lands in. Exhausting.',
    weight: 5,
    value: 69,
    startingItem: false,
  },

  blowgun: {
    name: 'Blowgun',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 25,
    damage: 6,
    description: 'Silent darts. Needs good lungs and better aim.',
    weight: 0.3,
    value: 9,
    startingItem: true,
  },
  slingshot: {
    name: 'Slingshot',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 40,
    damage: 5,
    description: 'Ball bearings at speed. More sting than stop.',
    weight: 0.2,
    value: 12,
    startingItem: true,
  },
  sling: {
    name: 'Sling',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 50,
    damage: 7,
    description: 'A leather pouch and a rock, as old as war.',
    weight: 0.2,
    value: 21,
    startingItem: true,
  },
  throwingKnives: {
    name: 'Throwing Knives',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 30,
    damage: 9,
    description: 'A set of six. Go and fetch them after.',
    weight: 0.6,
    value: 16,
    startingItem: true,
  },
  pistolCrossbow: {
    name: 'Pistol Crossbow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 35,
    damage: 12,
    description: 'A toy-sized crossbow with a real bolt.',
    weight: 1,
    value: 25,
    startingItem: false,
  },
  throwingAxes: {
    name: 'Throwing Axes',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 40,
    damage: 12,
    description: 'Three small axes that spin true.',
    weight: 1.2,
    value: 29,
    startingItem: false,
  },
  nailGun: {
    name: 'Nail Gun',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 50,
    damage: 14,
    description: 'Cordless. Short range, long battery.',
    weight: 2.2,
    value: 42,
    startingItem: false,
  },
  javelins: {
    name: 'Javelins',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 35,
    damage: 15,
    description: 'A bundle of sharpened poles, thrown hard.',
    weight: 2.5,
    value: 32,
    startingItem: false,
  },
  recurveBow: {
    name: 'Recurve Bow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 45,
    damage: 16,
    description: 'A club archer’s bow. Light and forgiving.',
    weight: 1,
    value: 43,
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
    value: 54,
    startingItem: false,
  },
  longbow: {
    name: 'Longbow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 55,
    damage: 20,
    description: 'Yew and string. Hits hard at range.',
    weight: 1.3,
    value: 66,
    startingItem: false,
  },
  spearGun: {
    name: 'Spear Gun',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 40,
    damage: 22,
    description: 'Made for fish. Works on anything wet.',
    weight: 2,
    value: 53,
    startingItem: false,
  },
  compoundBow: {
    name: 'Compound Bow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 70,
    damage: 24,
    description: 'Pulleys do half the work.',
    weight: 2,
    value: 101,
    startingItem: false,
  },
  crossbow: {
    name: 'Crossbow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 60,
    damage: 26,
    description: 'Slow to reload, punches through skulls.',
    weight: 3,
    value: 94,
    startingItem: false,
  },
  compoundCrossbow: {
    name: 'Compound Crossbow',
    category: 'weapon',
    weaponType: 'ranged',
    durability: 75,
    damage: 30,
    description: 'Scoped, heavy and deadly quiet.',
    weight: 3.8,
    value: 135,
    startingItem: false,
  },

  flareGun: {
    name: 'Flare Gun',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 20,
    damage: 12,
    description: 'Burns, blinds and signals for miles.',
    weight: 0.6,
    value: 24,
    startingItem: true,
  },
  smallBoreRifle: {
    name: '.22 Rifle',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 100,
    damage: 18,
    description: 'A farm rifle for rabbits. Cheap rounds.',
    weight: 2.5,
    value: 180,
    startingItem: true,
  },
  compactPistol: {
    name: 'Compact Pistol',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 60,
    damage: 22,
    description: 'Fits a pocket. Kicks like a mule.',
    weight: 0.6,
    value: 132,
    startingItem: true,
  },
  servicePistol: {
    name: 'Service Pistol',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 110,
    damage: 26,
    description: 'Standard police issue. Built to last.',
    weight: 0.8,
    value: 286,
    startingItem: false,
  },
  submachineGun: {
    name: 'Submachine Gun',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 90,
    damage: 28,
    description: 'Sprays more than it aims.',
    weight: 3,
    value: 252,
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
    value: 240,
    startingItem: false,
  },
  revolver: {
    name: 'Revolver',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 90,
    damage: 32,
    description: 'Six shots, never jams.',
    weight: 1.1,
    value: 288,
    startingItem: false,
  },
  leverActionRifle: {
    name: 'Lever-Action Rifle',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 85,
    damage: 34,
    description: 'A cowboy’s rifle. Quick follow-up shots.',
    weight: 3.2,
    value: 289,
    startingItem: false,
  },
  assaultRifle: {
    name: 'Assault Rifle',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 110,
    damage: 36,
    description: 'Military grade. Ammo hungry.',
    weight: 3.6,
    value: 396,
    startingItem: false,
  },
  magnumRevolver: {
    name: 'Magnum Revolver',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 70,
    damage: 38,
    description: 'Massive recoil, massive holes.',
    weight: 1.4,
    value: 266,
    startingItem: false,
  },
  sawedOffShotgun: {
    name: 'Sawed-Off Shotgun',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 40,
    damage: 40,
    description: 'Brutal up close, worn out fast.',
    weight: 2,
    value: 160,
    startingItem: false,
  },
  huntingRifle: {
    name: 'Hunting Rifle',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 80,
    damage: 40,
    description: 'Bolt action, scoped. One shot, one kill.',
    weight: 3.5,
    value: 320,
    startingItem: false,
  },
  doubleBarrelShotgun: {
    name: 'Double-Barrel Shotgun',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 60,
    damage: 42,
    description: 'Two shells, then a long reload.',
    weight: 3.3,
    value: 252,
    startingItem: false,
  },
  pumpShotgun: {
    name: 'Pump Shotgun',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 90,
    damage: 42,
    description: 'The crowd-control classic.',
    weight: 3.4,
    value: 378,
    startingItem: false,
  },
  sniperRifle: {
    name: 'Sniper Rifle',
    category: 'weapon',
    weaponType: 'firearm',
    durability: 60,
    damage: 45,
    description: 'Accurate at a kilometre. Overkill at ten metres.',
    weight: 6,
    value: 270,
    startingItem: false,
  },

  // ── Food ─────────────────────────────────────────────────
  // 30 in all: some for hunger, some for thirst, some for both.
  waterBottle: {
    name: 'Water Bottle',
    category: 'food',
    restores: { thirst: 30 },
    expiresInTurns: 224,
    description: 'One litre of clean water.',
    weight: 1,
    value: 4,
    startingItem: true,
    drink: true,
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
    drink: true,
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
  cannedTuna: {
    name: 'Canned Tuna',
    category: 'food',
    restores: { hunger: 20 },
    expiresInTurns: 1344,
    description: 'Oily, salty and full of protein.',
    weight: 0.2,
    value: 4,
    startingItem: true,
  },
  crackers: {
    name: 'Crackers',
    category: 'food',
    restores: { hunger: 10 },
    expiresInTurns: 448,
    description: 'Dry, crumbly and somehow comforting.',
    weight: 0.2,
    value: 2,
    startingItem: true,
  },
  peanutButter: {
    name: 'Peanut Butter',
    category: 'food',
    restores: { hunger: 30 },
    expiresInTurns: 672,
    description: 'A whole jar. Eat it with a spoon.',
    weight: 0.5,
    value: 5,
    startingItem: false,
  },
  riceBag: {
    name: 'Bag of Rice',
    category: 'food',
    restores: { hunger: 35 },
    expiresInTurns: 2688,
    description: 'Keeps for years. Needs a pot and patience.',
    weight: 1,
    value: 5,
    startingItem: false,
  },
  chocolateBar: {
    name: 'Chocolate Bar',
    category: 'food',
    restores: { hunger: 8 },
    expiresInTurns: 448,
    description: 'Half melted, still worth it.',
    weight: 0.1,
    value: 2,
    startingItem: true,
  },
  beefJerky: {
    name: 'Beef Jerky',
    category: 'food',
    restores: { hunger: 18 },
    expiresInTurns: 672,
    description: 'Chewy strips of dried meat.',
    weight: 0.1,
    value: 5,
    startingItem: true,
  },
  cannedHam: {
    name: 'Canned Ham',
    category: 'food',
    restores: { hunger: 28 },
    expiresInTurns: 1344,
    description: 'Pink, square and surprisingly filling.',
    weight: 0.4,
    value: 5,
    startingItem: false,
  },
  trailMix: {
    name: 'Trail Mix',
    category: 'food',
    restores: { hunger: 14 },
    expiresInTurns: 448,
    description: 'Nuts, raisins and the odd chocolate button.',
    weight: 0.3,
    value: 3,
    startingItem: true,
  },
  cheese: {
    name: 'Block of Cheese',
    category: 'food',
    restores: { hunger: 20 },
    expiresInTurns: 56,
    description: 'Sweats in the heat. Eat it this week.',
    weight: 0.4,
    value: 4,
    startingItem: false,
  },
  eggs: {
    name: 'Box of Eggs',
    category: 'food',
    restores: { hunger: 16 },
    expiresInTurns: 28,
    description: 'A half-dozen, carefully carried.',
    weight: 0.7,
    value: 3,
    startingItem: false,
  },
  militaryRation: {
    name: 'Military Ration',
    category: 'food',
    restores: { hunger: 45 },
    expiresInTurns: 2688,
    description: 'A full day’s meal in a brown pouch.',
    weight: 0.7,
    value: 12,
    startingItem: false,
  },
  sparklingWater: {
    name: 'Sparkling Water',
    category: 'food',
    restores: { thirst: 20 },
    expiresInTurns: 448,
    description: 'Fizzy, flavourless and wet.',
    weight: 1,
    value: 3,
    startingItem: false,
    drink: true,
  },
  sportsDrink: {
    name: 'Sports Drink',
    category: 'food',
    restores: { thirst: 25 },
    expiresInTurns: 336,
    description: 'Neon blue electrolytes.',
    weight: 0.6,
    value: 3,
    startingItem: true,
    drink: true,
  },
  rainwater: {
    name: 'Jug of Rainwater',
    category: 'food',
    restores: { thirst: 40 },
    expiresInTurns: 56,
    description: 'Collected off a roof. Drink it soon.',
    weight: 4,
    value: 3,
    startingItem: false,
    drink: true,
  },
  icedTea: {
    name: 'Iced Tea',
    category: 'food',
    restores: { thirst: 18 },
    expiresInTurns: 224,
    description: 'A can of sweet lemon tea.',
    weight: 0.5,
    value: 2,
    startingItem: false,
    drink: true,
  },
  waterJug: {
    name: 'Water Jug',
    category: 'food',
    restores: { thirst: 60 },
    expiresInTurns: 224,
    description: 'Five litres of clean water. Heavy.',
    weight: 5,
    value: 8,
    startingItem: false,
    drink: true,
  },
  coconutWater: {
    name: 'Coconut Water',
    category: 'food',
    restores: { thirst: 22 },
    expiresInTurns: 112,
    description: 'Tastes like a holiday you’ll never take.',
    weight: 0.4,
    value: 3,
    startingItem: false,
    drink: true,
  },
  cannedPeaches: {
    name: 'Canned Peaches',
    category: 'food',
    restores: { hunger: 12, thirst: 10 },
    expiresInTurns: 1344,
    description: 'Peach halves in syrup. Drink the syrup.',
    weight: 0.4,
    value: 3,
    startingItem: false,
  },
  milk: {
    name: 'Carton of Milk',
    category: 'food',
    restores: { hunger: 10, thirst: 20 },
    expiresInTurns: 12,
    description: 'Fresh today. Sour in three days.',
    weight: 1,
    value: 3,
    startingItem: false,
    drink: true,
  },
  instantNoodles: {
    name: 'Instant Noodles',
    category: 'food',
    restores: { hunger: 20, thirst: 5 },
    expiresInTurns: 1344,
    description: 'Salty broth and squiggly noodles.',
    weight: 0.1,
    value: 2,
    startingItem: true,
  },
  watermelon: {
    name: 'Watermelon',
    category: 'food',
    restores: { hunger: 10, thirst: 25 },
    expiresInTurns: 40,
    description: 'Heavy, sweet and mostly water.',
    weight: 3,
    value: 4,
    startingItem: false,
  },
  oranges: {
    name: 'Bag of Oranges',
    category: 'food',
    restores: { hunger: 8, thirst: 10 },
    expiresInTurns: 56,
    description: 'Juicy, and they keep the scurvy away.',
    weight: 0.6,
    value: 3,
    startingItem: false,
  },
  proteinShake: {
    name: 'Protein Shake',
    category: 'food',
    restores: { hunger: 20, thirst: 15 },
    expiresInTurns: 224,
    description: 'Chocolate flavour, gym-bro approved.',
    weight: 0.4,
    value: 5,
    startingItem: false,
    drink: true,
  },

  // Vegetables: grown by the Garden (see FACILITY_EFFECTS.garden), also found while scavenging.
  carrots: {
    name: 'Carrots',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'A bunch of carrots, soil still on them.',
    weight: 0.5,
    value: 2,
    startingItem: false,
  },
  potatoes: {
    name: 'Potatoes',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'A few knobbly potatoes.',
    weight: 0.8,
    value: 2,
    startingItem: false,
  },
  tomatoes: {
    name: 'Tomatoes',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'Ripe, red and a little squashed.',
    weight: 0.5,
    value: 2,
    startingItem: false,
  },
  cabbage: {
    name: 'Cabbage',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'A dense green head of cabbage.',
    weight: 1,
    value: 2,
    startingItem: false,
  },
  lettuce: {
    name: 'Lettuce',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'Crisp leaves, mostly water.',
    weight: 0.3,
    value: 2,
    startingItem: false,
  },
  cucumbers: {
    name: 'Cucumbers',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'Cool and crunchy.',
    weight: 0.5,
    value: 2,
    startingItem: false,
  },
  onions: {
    name: 'Onions',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'They make the cook cry, and the stew sing.',
    weight: 0.4,
    value: 2,
    startingItem: false,
  },
  bellPeppers: {
    name: 'Bell Peppers',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'Red, yellow and green.',
    weight: 0.4,
    value: 2,
    startingItem: false,
  },
  zucchini: {
    name: 'Zucchini',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'There are always too many of these.',
    weight: 0.6,
    value: 2,
    startingItem: false,
  },
  greenBeans: {
    name: 'Green Beans',
    category: 'food',
    restores: { hunger: 10, thirst: 10 },
    expiresInTurns: 28,
    description: 'A handful of fresh pods.',
    weight: 0.3,
    value: 2,
    startingItem: false,
  },

  // Meals: only ever made by cooking in the Kitchen (src/content/cooking.ts).
  simpleMeal: {
    name: 'Simple Meal',
    category: 'food',
    restores: { hunger: 30, thirst: 40 },
    expiresInTurns: 12,
    description: 'A hot stew from whatever was to hand. Eat it within 3 days.',
    weight: 0.6,
    value: 10,
    startingItem: false,
    cookedOnly: true,
  },
  fineMeal: {
    name: 'Fine Meal',
    category: 'food',
    restores: { hunger: 60, thirst: 80 },
    expiresInTurns: 12,
    description: 'Properly seasoned and served with a drink. Eat it within 3 days.',
    weight: 0.6,
    value: 25,
    startingItem: false,
    cookedOnly: true,
  },
  excellentMeal: {
    name: 'Excellent Meal',
    category: 'food',
    restores: { hunger: 100, thirst: 100 },
    expiresInTurns: 12,
    description: 'A feast that makes you forget the world ended. Eat it within 3 days.',
    weight: 0.6,
    value: 50,
    startingItem: false,
    cookedOnly: true,
  },

  // ── Vehicles ─────────────────────────────────────────────
  // All vehicles are cars; they differ in body type (durability and value).
  hatchback: {
    name: 'Volkmann Pixel (hatchback)',
    category: 'vehicle',
    durability: 100,
    description: 'A small city hatchback. Easy to park, easy to dent.',
    weight: 0,
    value: 2500,
    startingItem: false,
  },
  compactSedan: {
    name: 'Toyama Corrina (compact sedan)',
    category: 'vehicle',
    durability: 110,
    description: 'The car everyone’s aunt drove. Refuses to die.',
    weight: 0,
    value: 2800,
    startingItem: false,
  },
  familySedan: {
    name: 'Hondai Accolade (family sedan)',
    category: 'vehicle',
    durability: 130,
    description: 'Four doors, a big boot and half a tank.',
    weight: 0,
    value: 3600,
    startingItem: false,
  },
  stationWagon: {
    name: 'Volvik Longway (station wagon)',
    category: 'vehicle',
    durability: 140,
    description: 'Boxy, safe and room for everything.',
    weight: 0,
    value: 3800,
    startingItem: false,
  },
  minivan: {
    name: 'Dodgson Caravelle (minivan)',
    category: 'vehicle',
    durability: 150,
    description: 'Sliding doors and seats for seven.',
    weight: 0,
    value: 4200,
    startingItem: false,
  },
  muscleCar: {
    name: 'Pontique Firebolt (muscle car)',
    category: 'vehicle',
    durability: 90,
    description: 'A V8 that wakes the dead. Thirsty and fragile.',
    weight: 0,
    value: 5000,
    startingItem: false,
  },
  crossover: {
    name: 'Subara Fairhaven (crossover)',
    category: 'vehicle',
    durability: 160,
    description: 'All-wheel drive with a hatchback’s manners.',
    weight: 0,
    value: 4800,
    startingItem: false,
  },
  pickupTruck: {
    name: 'Fjord Workhorse 150 (pickup truck)',
    category: 'vehicle',
    durability: 190,
    description: 'A flatbed full of rust and reliability.',
    weight: 0,
    value: 6000,
    startingItem: false,
  },
  suv: {
    name: 'Chevrell Tahona (SUV)',
    category: 'vehicle',
    durability: 180,
    description: 'Big, heavy and sits high above the crowd.',
    weight: 0,
    value: 5800,
    startingItem: false,
  },
  jeep: {
    name: 'Jepp Wildcat (jeep)',
    category: 'vehicle',
    durability: 200,
    description: 'Open-top four-by-four. Goes where roads don’t.',
    weight: 0,
    value: 6500,
    startingItem: false,
  },

  // ── Medicine ─────────────────────────────────────────────
  plasters: {
    name: 'Plasters',
    category: 'medicine',
    heals: 1,
    description: 'A tin of sticking plasters for small cuts.',
    weight: 0.05,
    value: 3,
    startingItem: true,
  },
  bandages: {
    name: 'Bandages',
    category: 'medicine',
    heals: 1,
    description: 'A roll of clean bandages.',
    weight: 0.1,
    value: 5,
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
  painkillers: {
    name: 'Painkillers',
    category: 'medicine',
    heals: 1,
    description: 'Half a packet of ibuprofen.',
    weight: 0.1,
    value: 10,
    startingItem: true,
  },
  splint: {
    name: 'Splint',
    category: 'medicine',
    heals: 1,
    description: 'Padded aluminium. Holds a broken bone still.',
    weight: 0.4,
    value: 12,
    startingItem: false,
  },
  sutureKit: {
    name: 'Suture Kit',
    category: 'medicine',
    heals: 2,
    description: 'Needle, thread and a steady hand required.',
    weight: 0.2,
    value: 25,
    startingItem: false,
  },
  antibiotics: {
    name: 'Antibiotics',
    category: 'medicine',
    heals: 2,
    description: 'A course of amoxicillin. Stops infection cold.',
    weight: 0.1,
    value: 30,
    startingItem: false,
  },
  morphine: {
    name: 'Morphine Syrette',
    category: 'medicine',
    heals: 2,
    description: 'One shot and the pain goes very far away.',
    weight: 0.05,
    value: 45,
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
  surgicalKit: {
    name: 'Surgical Kit',
    category: 'medicine',
    heals: 3,
    description: 'Scalpels, clamps and sterile gauze for real surgery.',
    weight: 1.2,
    value: 60,
    startingItem: false,
  },
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

/**
 * Items that can turn up by chance (locations, caravans, base supplies,
 * starting kits): everything except cooked-only meals.
 */
export const FINDABLE_ITEM_IDS = ITEM_IDS.filter((id) => !('cookedOnly' in ITEMS[id]));

/** An item's definition, typed as the general ItemDef (handy for narrowing by category). */
export function itemDef(id: ItemId): ItemDef {
  return ITEMS[id];
}
