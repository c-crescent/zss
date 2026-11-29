import type { ItemId } from '../items';

/**
 * FACILITIES
 *
 * What can be built at the base. Each facility can be built once, and the
 * base has a limited number of facility slots (BASE_RULES.facilitySlots), so
 * the player has to choose.
 *
 * To build one, the materials in `cost` must be at the base: in the base
 * inventory, or carried by survivors who are at the base. They're used up
 * when building starts. Building then takes `buildTurns` turns
 * (4 turns = 1 day; the UI shows this in hours and days).
 *
 * Facilities have no gameplay effects yet; `description` says what each is
 * for. To add one, copy an entry below.
 */

/** The items used as construction materials. */
export const CONSTRUCTION_MATERIALS = [
  'wood',
  'components',
  'machineParts',
  'electronicParts',
] as const satisfies readonly ItemId[];

export type ConstructionMaterial = (typeof CONSTRUCTION_MATERIALS)[number];

export interface FacilityDef {
  name: string;
  description: string;
  /** Materials used up when building starts. */
  cost: Partial<Record<ConstructionMaterial, number>>;
  /** Turns from starting to finished. */
  buildTurns: number;
}

export const FACILITIES = {
  parkingArea: {
    name: 'Parking Area',
    description: 'Space to keep vehicles safe and ready.',
    cost: { wood: 10, components: 5 },
    buildTurns: 8,
  },
  clinic: {
    name: 'Clinic',
    description: 'Treat wounds, illness and trauma.',
    cost: { wood: 8, components: 6, electronicParts: 4 },
    buildTurns: 12,
  },
  sleepingArea: {
    name: 'Sleeping Area',
    description: 'Proper beds, so survivors actually rest.',
    cost: { wood: 12, components: 4 },
    buildTurns: 6,
  },
  workshop: {
    name: 'Workshop',
    description: 'Repair weapons and vehicles, and craft equipment.',
    cost: { wood: 8, components: 8, machineParts: 4 },
    buildTurns: 10,
  },
  watchtower: {
    name: 'Watchtower',
    description: 'See threats coming before they reach the walls.',
    cost: { wood: 15, components: 4 },
    buildTurns: 8,
  },
  kitchen: {
    name: 'Kitchen',
    description: 'Cook raw food into proper meals.',
    cost: { wood: 6, components: 6, machineParts: 2 },
    buildTurns: 8,
  },
  diningArea: {
    name: 'Dining Area',
    description: 'Eating together keeps spirits up.',
    cost: { wood: 10, components: 2 },
    buildTurns: 4,
  },
  garden: {
    name: 'Garden',
    description: 'Grow your own food.',
    cost: { wood: 6, components: 2 },
    buildTurns: 6,
  },
  trainingArea: {
    name: 'Training Area',
    description: 'Practise fighting and fitness.',
    cost: { wood: 8, components: 4 },
    buildTurns: 6,
  },
  generator: {
    name: 'Generator',
    description: 'Power for lights, radios and machines.',
    cost: { components: 6, machineParts: 8, electronicParts: 6 },
    buildTurns: 12,
  },
  latrine: {
    name: 'Latrine',
    description: 'Keeps the base clean and disease at bay.',
    cost: { wood: 6, components: 2 },
    buildTurns: 4,
  },
  logistics: {
    name: 'Logistics',
    description: 'Organised storage and supply planning.',
    cost: { wood: 8, components: 6, electronicParts: 4 },
    buildTurns: 10,
  },
} as const satisfies Record<string, FacilityDef>;

export type FacilityId = keyof typeof FACILITIES;

export const FACILITY_IDS = Object.keys(FACILITIES) as FacilityId[];
