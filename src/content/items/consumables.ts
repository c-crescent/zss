import type { ConsumableItemDef } from './itemTypes';

/**
 * CONSUMABLES
 *
 * Skill items (one for each skill: using one adds 1 to that skill), fuel,
 * and repair supplies for weapons. To add one, copy an entry below: the key is the
 * id used in code and saves. See itemTypes.ts for what every item (and this
 * category) needs, and items.ts, which joins all the item files together.
 */
/**
 * How often the Gas Can and each weapon supply come up in location loot,
 * against 1 for each skill item: 4 supplies × 4 = 16 against 15 skill items,
 * so supplies are about half of the consumables found. Weapon repair
 * supplies are 30% more common than that (`WEAPON_SUPPLY_FIND_WEIGHT`).
 */
const SUPPLY_FIND_WEIGHT = 4;
const WEAPON_SUPPLY_FIND_WEIGHT = SUPPLY_FIND_WEIGHT * 1.3;
/**
 * The Gas Can is found twice as often as at `SUPPLY_FIND_WEIGHT`, while the
 * consumable maximum rose from 2 to 3 (categories.ts) so the other supplies
 * and skill items stay at about their old rate: the Generator burns about 3.5
 * a week, more than the map held. Tuned by counting loot over many seeds.
 */
const GAS_CAN_FIND_WEIGHT = 7.7;

export const CONSUMABLE_ITEMS = {
  // Skill items: using one adds 1 trained point to the user's skill (`teaches`).
  selfDefenceManual: {
    name: 'Self-Defence Manual',
    category: 'consumable',
    description: 'Illustrated holds and strikes. Practise on a friend.',
    weight: 0.3,
    value: 15,
    startingItem: false,
    teaches: 'unarmed',
  },
  closeCombatManual: {
    name: 'Close Combat Manual',
    category: 'consumable',
    description: 'An army field manual on bayonets, clubs and knives.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    teaches: 'meleeWeapons',
  },
  marathonTrainingPlan: {
    name: 'Marathon Training Plan',
    category: 'consumable',
    description: 'Twelve weeks to go the distance. Shortened to one.',
    weight: 0.2,
    value: 15,
    startingItem: false,
    teaches: 'endurance',
  },
  reactionDrillCards: {
    name: 'Reaction Drill Cards',
    category: 'consumable',
    description: 'A deck of drills for faster hands and feet.',
    weight: 0.2,
    value: 15,
    startingItem: false,
    teaches: 'reflexes',
  },
  fieldGuide: {
    name: 'Birdwatcher’s Field Guide',
    category: 'consumable',
    description: 'Teaches you to spot the smallest movement in the hedge.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    teaches: 'awareness',
  },
  parkourGuide: {
    name: 'Parkour Guide',
    category: 'consumable',
    description: 'Vaults, rolls and wall runs, with diagrams.',
    weight: 0.3,
    value: 15,
    startingItem: false,
    teaches: 'athletics',
  },
  cookbook: {
    name: 'Cookbook',
    category: 'consumable',
    description: 'Hearty recipes from whatever is in the cupboard.',
    weight: 0.8,
    value: 15,
    startingItem: false,
    teaches: 'cooking',
  },
  engineeringTextbook: {
    name: 'Engineering Textbook',
    category: 'consumable',
    description: 'Load paths, joints and how not to collapse a roof.',
    weight: 1.2,
    value: 15,
    startingItem: false,
    teaches: 'engineering',
  },
  firstAidManual: {
    name: 'First Aid Manual',
    category: 'consumable',
    description: 'Stitches, splints and when not to panic.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    teaches: 'medicine',
  },
  archeryHandbook: {
    name: 'Archery Handbook',
    category: 'consumable',
    description: 'Stance, draw and release, from a club coach.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    teaches: 'rangedWeapons',
  },
  stalkingGuide: {
    name: 'Hunter’s Stalking Guide',
    category: 'consumable',
    description: 'Moving downwind and placing every foot with care.',
    weight: 0.3,
    value: 15,
    startingItem: false,
    teaches: 'stealth',
  },
  gunOwnersManual: {
    name: 'Gun Owner’s Manual',
    category: 'consumable',
    description: 'Safe handling, cleaning and a chapter on aim.',
    weight: 0.3,
    value: 15,
    startingItem: false,
    teaches: 'firearms',
  },
  etiquetteGuide: {
    name: 'Etiquette Guide',
    category: 'consumable',
    description: 'Manners still open doors, even now.',
    weight: 0.3,
    value: 15,
    startingItem: false,
    teaches: 'charm',
  },
  hagglingHandbook: {
    name: 'Haggling Handbook',
    category: 'consumable',
    description: 'Anchor high, walk away, never look keen.',
    weight: 0.3,
    value: 15,
    startingItem: false,
    teaches: 'barter',
  },
  interrogationManual: {
    name: 'Interrogation Manual',
    category: 'consumable',
    description: 'A police manual on getting people to talk.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    teaches: 'intimidate',
  },

  // Fuel for vehicles and the Generator.
  gasCan: {
    name: 'Gas Can',
    category: 'consumable',
    description: 'Five litres of petrol. Tops up a car: +50 durability.',
    weight: 5,
    value: 100,
    startingItem: false,
    repairs: { target: 'vehicle', amount: 50 },
    findWeight: GAS_CAN_FIND_WEIGHT,
  },

  // Repair supplies: each restores durability to one kind of weapon. 50 mends
  // a weapon of up to 100 durability (all but the toughest) from broken in 2 uses.
  whetstone: {
    name: 'Whetstone',
    category: 'consumable',
    description: 'Puts an edge back on knives, axes and bats with nails in.',
    weight: 0.3,
    value: 8,
    startingItem: true,
    repairs: { target: 'melee', amount: 50 },
    findWeight: WEAPON_SUPPLY_FIND_WEIGHT,
  },
  projectiles: {
    name: 'Projectiles',
    category: 'consumable',
    description: 'Arrows, bolts and the odd sharpened stick for bows and crossbows.',
    weight: 0.5,
    value: 6,
    startingItem: false,
    repairs: { target: 'ranged', amount: 50 },
    findWeight: WEAPON_SUPPLY_FIND_WEIGHT,
  },
  ammo: {
    name: 'Ammo',
    category: 'consumable',
    description: 'A box of mixed rounds. Something in here will fit.',
    weight: 0.4,
    value: 15,
    startingItem: false,
    repairs: { target: 'firearm', amount: 50 },
    findWeight: WEAPON_SUPPLY_FIND_WEIGHT,
  },
} as const satisfies Record<string, ConsumableItemDef>;
