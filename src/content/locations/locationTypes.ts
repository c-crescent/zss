import { ITEM_CATEGORIES, type ItemCategoryId } from '../items';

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
 * The weight is also added to the category's `maxPerLocation` (see
 * src/content/items/categories.ts) to give the most items of it a location of
 * this type can start with: Supermarket food 11 + 4 = up to 15, Pharmacy food
 * 2 + 4 = up to 6. Weight-less categories (left out or 0) never appear.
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
  // Consumables are fuel, weapon supplies and skill items (books and manuals):
  // heaviest where people kept fuel, ammo or books. Materials are in short
  // supply (facilities, upgrades, repairs and the Workshop all use them), so
  // the places that store them weigh them heavily.
  gasStation: {
    name: 'Gas Station',
    categories: { consumable: 5, food: 4, material: 2, vehicle: 2 },
  },
  pharmacy: { name: 'Pharmacy', categories: { medicine: 8, consumable: 2, food: 2 } },
  supermarket: {
    name: 'Supermarket',
    categories: { food: 11, consumable: 3, medicine: 2, material: 1 },
  },
  hardwareStore: {
    name: 'Hardware Store',
    categories: { material: 12, consumable: 4, weapon: 2 },
  },
  policeStation: {
    name: 'Police Station',
    categories: { weapon: 4, consumable: 4, medicine: 2, vehicle: 2 },
  },
  school: {
    name: 'School',
    categories: { consumable: 6, food: 4, material: 2, medicine: 2 },
  },
  hospital: { name: 'Hospital', categories: { medicine: 10, consumable: 2, food: 2 } },
  house: {
    name: 'House',
    categories: { food: 6, consumable: 3, material: 2, medicine: 2, weapon: 1 },
  },
  farm: {
    name: 'Farm',
    categories: { food: 10, material: 5, consumable: 2, vehicle: 1 },
  },
  campsite: {
    name: 'Campsite',
    categories: { food: 5, consumable: 3, material: 3, weapon: 2 },
  },
  warehouse: {
    name: 'Warehouse',
    categories: { material: 10, consumable: 4, food: 3, vehicle: 2 },
  },
  garage: {
    name: 'Garage',
    categories: { material: 6, consumable: 5, vehicle: 4 },
  },
  restaurant: {
    name: 'Restaurant',
    categories: { food: 9, consumable: 2, medicine: 1 },
  },
  militaryOutpost: {
    name: 'Military Outpost',
    categories: { weapon: 8, consumable: 6, medicine: 3, vehicle: 3, food: 2 },
  },
  sportingGoodsStore: {
    name: 'Sporting Goods Store',
    categories: { weapon: 5, consumable: 5, medicine: 2, material: 1 },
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

/**
 * The most items (all stacks together) of `category` a location of `type`
 * can start with: the category's own maximum plus the type's weight for it
 * (unless the category's `weightRaisesMax` is false). 0 if not found there.
 */
export function categoryMax(type: LocationTypeId, category: ItemCategoryId): number {
  const weight = categoryWeight(type, category);
  if (weight <= 0) return 0;
  const def: { maxPerLocation: number; weightRaisesMax?: boolean } = ITEM_CATEGORIES[category];
  return def.maxPerLocation + (def.weightRaisesMax === false ? 0 : weight);
}
