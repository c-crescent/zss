import type { ItemCategoryId } from '../items';

/**
 * LOCATION TYPES
 *
 * The kinds of place that can appear on the map each week. A generated
 * location is named "<place> <type>", e.g. "Riverside Pharmacy", and its
 * items are rolled from the categories its type can hold.
 *
 * `categories` is a table of WEIGHTS: item category (see
 * src/content/items/categories.ts) → how likely it is. Only the ratios
 * within one location type matter, so use any scale you like (here 1–10).
 * A bigger weight makes the category:
 *   - more likely to be one of the few categories a location has, and
 *   - more likely to get the extra item stacks beyond one per category.
 * A category that is left out (or 0) is never found there. Every location
 * has at least one stack of each category it was given, whatever the weights.
 *
 * To add a location type: add an entry below.
 */

export interface LocationTypeDef {
  name: string;
  /** Item category → weight (> 0). Missing = never found here. */
  categories: Readonly<Partial<Record<ItemCategoryId, number>>>;
}

export const LOCATION_TYPES = {
  gasStation: {
    name: 'Gas Station',
    categories: { consumable: 5, material: 3, food: 4, vehicle: 2 },
  },
  pharmacy: { name: 'Pharmacy', categories: { medicine: 10, food: 2 } },
  supermarket: {
    name: 'Supermarket',
    categories: { food: 10, medicine: 2, consumable: 4, material: 1 },
  },
  hardwareStore: {
    name: 'Hardware Store',
    categories: { material: 10, consumable: 5, weapon: 2 },
  },
  policeStation: {
    name: 'Police Station',
    categories: { weapon: 8, medicine: 3, vehicle: 2 },
  },
  school: {
    name: 'School',
    categories: { food: 6, medicine: 3, consumable: 4, material: 2 },
  },
  hospital: { name: 'Hospital', categories: { medicine: 10, food: 2 } },
  house: {
    name: 'House',
    categories: { food: 6, medicine: 3, consumable: 4, material: 2, weapon: 1 },
  },
  farm: {
    name: 'Farm',
    categories: { food: 10, consumable: 3, material: 3, vehicle: 1 },
  },
  campsite: {
    name: 'Campsite',
    categories: { food: 6, consumable: 5, material: 3, weapon: 1 },
  },
} as const satisfies Record<string, LocationTypeDef>;

export type LocationTypeId = keyof typeof LOCATION_TYPES;

export const LOCATION_TYPE_IDS = Object.keys(LOCATION_TYPES) as LocationTypeId[];

/** The categories a location type can hold (weight above 0), in table order. */
export function typeCategories(type: LocationTypeId): ItemCategoryId[] {
  const table: LocationTypeDef['categories'] = LOCATION_TYPES[type].categories;
  return (Object.keys(table) as ItemCategoryId[]).filter((c) => (table[c] ?? 0) > 0);
}

/** The weight of `category` at a location type (0 = never found there). */
export function categoryWeight(type: LocationTypeId, category: ItemCategoryId): number {
  const table: LocationTypeDef['categories'] = LOCATION_TYPES[type].categories;
  return table[category] ?? 0;
}
