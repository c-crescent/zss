import type { ItemId } from '../items';
import type { FacilityId } from './facilities';

/**
 * STARTING SUPPLIES AND PACKAGES
 *
 * What the base holds at the start of a run.
 *
 * BASE_STARTING_SUPPLIES: every run's base gets this many *different* items
 * of each kind (1 of each), picked at random from the items that can be
 * found (never cooked meals): weapons, medicines, foods that mainly restore
 * hunger, and foods that mainly restore thirst. Plus `materials.total` units
 * of construction materials, at least `materials.minEach` of each, the rest
 * spread at random.
 *
 * STARTING_PACKAGES: after recruiting the group, the player picks one of
 * `STARTING_PACKAGE_RULES.offered` packages, chosen at random from the list
 * below for each seed. A package can hold:
 *   - items:     these exact items and amounts
 *   - vehicles / weapons / medicines / foods: this many different random
 *     ones (1 each; foods may be any findable food), avoiding items the base
 *     already has where possible
 *   - materials: this many extra units, spread at random
 *   - facilities: built from the start
 *   - survivors: this many extra random survivors join the group
 */
export const BASE_STARTING_SUPPLIES = {
  weapons: 3,
  medicines: 3,
  hungerFoods: 3,
  thirstFoods: 3,
  materials: { total: 60, minEach: 10 },
} as const;

export interface StartingPackageDef {
  name: string;
  description: string;
  items?: Partial<Record<ItemId, number>>;
  vehicles?: number;
  weapons?: number;
  medicines?: number;
  foods?: number;
  materials?: number;
  facilities?: readonly FacilityId[];
  survivors?: number;
}

export const STARTING_PACKAGES = {
  scout: {
    name: 'Scout package',
    description: 'Wheels, fuel and food for the road, and something to fight with.',
    vehicles: 1,
    items: { gasCan: 1 },
    foods: 4,
    weapons: 1,
  },
  builder: {
    name: 'Builder package',
    description: 'A pile of building materials and a finished Watchtower.',
    materials: 30,
    facilities: ['watchtower'],
  },
  wilderness: {
    name: 'Wilderness package',
    description: 'Arms, first aid and food to live off the land.',
    weapons: 3,
    medicines: 3,
    foods: 3,
  },
  helpingHand: {
    name: 'Helping hand package',
    description: 'One more survivor joins your group (you don’t get to choose who).',
    survivors: 1,
  },
  chef: {
    name: 'Chef package',
    description: 'A finished Kitchen, meals ready to eat and ingredients to cook more.',
    facilities: ['kitchen'],
    items: { simpleMeal: 3, fineMeal: 2, excellentMeal: 1 },
    foods: 5,
  },
} as const satisfies Record<string, StartingPackageDef>;

export type StartingPackageId = keyof typeof STARTING_PACKAGES;
export const STARTING_PACKAGE_IDS = Object.keys(STARTING_PACKAGES) as StartingPackageId[];

export const STARTING_PACKAGE_RULES = {
  /** How many packages the player chooses between; the rest aren't offered this run. */
  offered: 3,
} as const;
