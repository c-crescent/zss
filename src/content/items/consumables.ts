import type { ConsumableItemDef } from './itemTypes';

/**
 * CONSUMABLES
 *
 * Everyday supplies, and repair supplies for weapons and vehicles. To add one, copy an entry below: the key is the
 * id used in code and saves. See itemTypes.ts for what every item (and this
 * category) needs, and items.ts, which joins all the item files together.
 */
export const CONSUMABLE_ITEMS = {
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
} as const satisfies Record<string, ConsumableItemDef>;
