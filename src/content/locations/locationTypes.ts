import type { ItemCategoryId } from '../items';

/**
 * LOCATION TYPES
 *
 * The kinds of place that can appear on the map each day. A generated
 * location is named "<place> <type>", e.g. "Riverside Pharmacy", and its
 * items are rolled from the categories its type can hold.
 *
 * To add a location type: add an entry below. `categories` lists every item
 * category (see src/content/items/categories.ts) that may be found there;
 * each location picks a few of them at random.
 */

export interface LocationTypeDef {
  name: string;
  categories: readonly ItemCategoryId[];
}

export const LOCATION_TYPES = {
  gasStation: { name: 'Gas Station', categories: ['consumable', 'material', 'food', 'vehicle'] },
  pharmacy: { name: 'Pharmacy', categories: ['medicine', 'food'] },
  supermarket: { name: 'Supermarket', categories: ['food', 'medicine', 'consumable', 'material'] },
  hardwareStore: { name: 'Hardware Store', categories: ['consumable', 'material', 'weapon'] },
  policeStation: { name: 'Police Station', categories: ['weapon', 'medicine', 'vehicle'] },
  school: { name: 'School', categories: ['food', 'medicine', 'consumable', 'material'] },
  hospital: { name: 'Hospital', categories: ['medicine', 'food'] },
  house: { name: 'House', categories: ['food', 'medicine', 'consumable', 'material', 'weapon'] },
  farm: { name: 'Farm', categories: ['food', 'consumable', 'material', 'vehicle'] },
  campsite: { name: 'Campsite', categories: ['food', 'consumable', 'material', 'weapon'] },
} as const satisfies Record<string, LocationTypeDef>;

export type LocationTypeId = keyof typeof LOCATION_TYPES;

export const LOCATION_TYPE_IDS = Object.keys(LOCATION_TYPES) as LocationTypeId[];
