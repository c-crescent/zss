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
 *   - vegetables: this many different random garden vegetables
 *   - facilities: built from the start, at level 1 unless `facilityLevels`
 *     gives a higher one (Static Defence starts at full strength for its level)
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
  vegetables?: number;
  materials?: number;
  facilities?: readonly FacilityId[];
  facilityLevels?: Partial<Record<FacilityId, number>>;
  survivors?: number;
}

export const STARTING_PACKAGES = {
  scout: {
    name: 'Scout Package',
    description: 'Wheels, fuel and food for the road, and something to fight with.',
    vehicles: 1,
    items: { gasCan: 1 },
    foods: 4,
    weapons: 1,
    materials: 10,
  },
  builder: {
    name: 'Visionary Package',
    description: 'A pile of building materials and a finished Watchtower.',
    materials: 30,
    facilities: ['watchtower'],
  },
  wilderness: {
    name: 'Wilderness Package',
    description: 'Arms, first aid and food to live off the land.',
    weapons: 6,
    medicines: 6,
    foods: 6,
    materials: 10,
  },
  helpingHand: {
    name: 'Helping Hand Package',
    description: 'One more survivor joins your group (you don’t get to choose who).',
    survivors: 1,
  },
  chef: {
    name: 'Chef Package',
    description: 'A finished Kitchen, meals ready to eat and ingredients to cook more.',
    facilities: ['kitchen'],
    items: { simpleMeal: 3, fineMeal: 2, excellentMeal: 1 },
    foods: 5,
    materials: 25,
  },
  fortress: {
    name: 'Fortress Package',
    description:
      'Level 1 Static Defence already standing, five weapons, and a couple of each repair supply.',
    facilities: ['staticDefence'],
    weapons: 5,
    items: { ammo: 2, projectiles: 2, whetstone: 2 },
  },
  greenThumb: {
    name: 'Green Thumb Package',
    description:
      'A finished Garden that can be upgraded to level 3 (more vegetables each level), and a few vegetables to start.',
    facilities: ['garden'],
    vegetables: 3,
  },
  saltOfTheEarth: {
    name: 'Salt of the Earth Package',
    description:
      'A finished Well that can be upgraded to level 2 (more water), and 5 Water Bottles.',
    facilities: ['well'],
    items: { waterBottle: 5 },
  },
  labSite: {
    name: 'Lab Site Package',
    description: 'A finished Generator, and 5 Gas Cans to run it.',
    facilities: ['generator'],
    items: { gasCan: 5 },
    materials: 20,
  },
  warehouse: {
    name: 'Warehouse Package',
    description: 'A finished Storage Area and Parking Area, and 30 extra construction materials.',
    facilities: ['logistics', 'parkingArea'],
    materials: 30,
  },
} as const satisfies Record<string, StartingPackageDef>;

export type StartingPackageId = keyof typeof STARTING_PACKAGES;
export const STARTING_PACKAGE_IDS = Object.keys(STARTING_PACKAGES) as StartingPackageId[];

export const STARTING_PACKAGE_RULES = {
  /** How many packages the player chooses between; the rest aren't offered this run. */
  offered: 3,
} as const;
