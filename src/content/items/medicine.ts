import type { MedicineItemDef } from './itemTypes';

/**
 * MEDICINE
 *
 * Heals trauma and health. To add one, copy an entry below: the key is the
 * id used in code and saves. See itemTypes.ts for what every item (and this
 * category) needs, and items.ts, which joins all the item files together.
 */
export const MEDICINE_ITEMS = {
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
    cleansWounds: true,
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
    heals: 0,
    treatsInfection: true,
    findWeight: 0.3,
    description: 'A course of amoxicillin. Holds an infection back for a couple of days.',
    weight: 0.1,
    value: 40,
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
  serum: {
    name: 'Serum',
    category: 'medicine',
    heals: 0,
    curesInfection: true,
    cacheOnly: 'fieldHospital',
    description:
      'One dose of something experimental. It stops a bite, whatever stage it has reached.',
    weight: 0.1,
    value: 150,
    startingItem: false,
  },
} as const satisfies Record<string, MedicineItemDef>;
