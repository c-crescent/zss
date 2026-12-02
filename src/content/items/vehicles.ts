import type { VehicleItemDef } from './itemTypes';

/**
 * VEHICLES
 *
 * Cars; they never stack. To add one, copy an entry below: the key is the
 * id used in code and saves. See itemTypes.ts for what every item (and this
 * category) needs, and items.ts, which joins all the item files together.
 */
export const VEHICLE_ITEMS = {
  // All vehicles are cars; they differ in body type (durability and value).
  hatchback: {
    name: 'Volkmann Pixel (hatchback)',
    category: 'vehicle',
    durability: 100,
    description: 'A small city hatchback. Easy to park, easy to dent.',
    weight: 0,
    value: 1250,
    startingItem: false,
  },
  compactSedan: {
    name: 'Toyama Corrina (compact sedan)',
    category: 'vehicle',
    durability: 110,
    description: 'The car everyone’s aunt drove. Refuses to die.',
    weight: 0,
    value: 1400,
    startingItem: false,
  },
  familySedan: {
    name: 'Hondai Accolade (family sedan)',
    category: 'vehicle',
    durability: 130,
    description: 'Four doors, a big boot and half a tank.',
    weight: 0,
    value: 1800,
    startingItem: false,
  },
  stationWagon: {
    name: 'Volvik Longway (station wagon)',
    category: 'vehicle',
    durability: 140,
    description: 'Boxy, safe and room for everything.',
    weight: 0,
    value: 1900,
    startingItem: false,
  },
  minivan: {
    name: 'Dodgson Caravelle (minivan)',
    category: 'vehicle',
    durability: 150,
    description: 'Sliding doors and seats for seven.',
    weight: 0,
    value: 2100,
    startingItem: false,
  },
  muscleCar: {
    name: 'Pontique Firebolt (muscle car)',
    category: 'vehicle',
    durability: 90,
    description: 'A V8 that wakes the dead. Thirsty and fragile.',
    weight: 0,
    value: 1100,
    startingItem: false,
  },
  crossover: {
    name: 'Subara Fairhaven (crossover)',
    category: 'vehicle',
    durability: 160,
    description: 'All-wheel drive with a hatchback’s manners.',
    weight: 0,
    value: 2400,
    startingItem: false,
  },
  pickupTruck: {
    name: 'Fjord Workhorse 150 (pickup truck)',
    category: 'vehicle',
    durability: 190,
    description: 'A flatbed full of rust and reliability.',
    weight: 0,
    value: 3000,
    startingItem: false,
  },
  suv: {
    name: 'Chevrell Tahona (SUV)',
    category: 'vehicle',
    durability: 180,
    description: 'Big, heavy and sits high above the crowd.',
    weight: 0,
    value: 2900,
    startingItem: false,
  },
  jeep: {
    name: 'Jepp Wildcat (jeep)',
    category: 'vehicle',
    durability: 200,
    description: 'Open-top four-by-four. Goes where roads don’t.',
    weight: 0,
    value: 3250,
    startingItem: false,
  },
} as const satisfies Record<string, VehicleItemDef>;
