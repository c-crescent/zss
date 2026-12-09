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
    description: 'Two cars and plenty of fuel for the road, food, and weapons to fight with.',
    vehicles: 2,
    items: { gasCan: 6 },
    foods: 8,
    weapons: 3,
  },
  builder: {
    name: 'Visionary Package',
    description: 'A pile of building materials and a finished Watchtower.',
    materials: 25,
    facilities: ['watchtower'],
  },
  wilderness: {
    name: 'Wilderness Package',
    description:
      'Arms, first aid and food to live off the land, repair supplies, and three field guides.',
    weapons: 6,
    medicines: 8,
    foods: 6,
    items: {
      whetstone: 2,
      projectiles: 2,
      ammo: 2,
      firstAidManual: 1,
      fieldGuide: 1,
      stalkingGuide: 1,
    },
  },
  helpingHand: {
    name: 'Helping Hand Package',
    description: 'One more survivor joins your group (you don’t get to choose who).',
    survivors: 1,
  },
  chef: {
    name: 'Chef Package',
    description:
      'A finished Kitchen and Dining Area, meals ready to eat and ingredients to cook more.',
    facilities: ['kitchen', 'diningArea'],
    items: { simpleMeal: 8, fineMeal: 6, excellentMeal: 3 },
    foods: 3,
    materials: 20,
  },
  fortress: {
    name: 'Fortress Package',
    description:
      'Level 1 Static Defence already standing, four weapons, and a couple of each repair supply.',
    facilities: ['staticDefence'],
    weapons: 4,
    items: { ammo: 2, projectiles: 2, whetstone: 2 },
  },
  greenThumb: {
    name: 'Green Thumb Package',
    description:
      'A finished level 2 Garden that can be upgraded to level 3 (more vegetables each level), and a few vegetables to start.',
    facilities: ['garden'],
    facilityLevels: { garden: 2 },
    vegetables: 3,
  },
  saltOfTheEarth: {
    name: 'Salt of the Earth Package',
    description: 'A finished level 2 Well (the most water it gives), and 25 Water Bottles.',
    facilities: ['well'],
    facilityLevels: { well: 2 },
    items: { waterBottle: 25 },
    materials: 10,
  },
  labSite: {
    name: 'Lab Site Package',
    description:
      'A finished Generator and Clinic, 10 Gas Cans to run the Generator, medicine and a couple of weapons.',
    facilities: ['generator', 'clinic'],
    items: { gasCan: 10 },
    medicines: 6,
    weapons: 2,
  },
  warehouse: {
    name: 'Warehouse Package',
    description: 'A finished Storage Area and Parking Area, and 40 extra construction materials.',
    facilities: ['logistics', 'parkingArea'],
    materials: 40,
  },
} as const satisfies Record<string, StartingPackageDef>;

export type StartingPackageId = keyof typeof STARTING_PACKAGES;
export const STARTING_PACKAGE_IDS = Object.keys(STARTING_PACKAGES) as StartingPackageId[];

export const STARTING_PACKAGE_RULES = {
  /** How many packages the player chooses between; the rest aren't offered this run. */
  offered: 3,
} as const;
