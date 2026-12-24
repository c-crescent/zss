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
 * (4 turns = 1 day; the UI shows this in hours and days). A facility with a
 * `maxLevel` above 1 can then be upgraded, a level at a time, for less.
 *
 * `description` says what each is for. Facilities with gameplay effects so
 * far: Latrine & Showers (FACILITY_EFFECTS.latrine), Kitchen (cooking, src/content/cooking.ts), Workshop (crafting,
 * src/content/workshop.ts), Watchtower (sees events
 * coming), and the ones in FACILITY_EFFECTS below (Static Defence: the
 * base's own fortification, src/sim/base/staticDefence.ts). To add one, copy an
 * entry below.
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
  /**
   * Highest level it can be upgraded to (default 1: no upgrades). Each
   * upgrade costs the `cost` ÷ BASE_RULES.upgradeDivisor and takes the
   * `buildTurns` ÷ BASE_RULES.upgradeDivisor, both rounded up.
   */
  maxLevel?: number;
  /** True while the facility isn't implemented yet: it's listed but can't be built. */
  disabled?: boolean;
}

export const FACILITIES = {
  staticDefence: {
    name: 'Static Defence',
    description:
      'Walls and barricades: 100 fortification per level (up to level 10). Attacks wear it down first; a builder can repair up to 100 a turn, using construction materials.',
    cost: { wood: 15, components: 10 },
    buildTurns: 8,
    maxLevel: 10,
  },
  clinic: {
    name: 'Clinic',
    description:
      'Medicine used at the base heals 25% more health, using the best Medicine skill among survivors there (for treating bites too). Amputations here are safe. Survivors resting at the base also regain 3 health. Someone at the base about to break under the stress takes a healing medicine instead, which eases 3 stress (6 at level 2). Level 2 also heals 1 more trauma from medicine, and each rest at the base eases 1 trauma.',
    cost: { wood: 8, components: 6, electronicParts: 4 },
    buildTurns: 12,
    maxLevel: 2,
  },
  sleepingArea: {
    name: 'Sleeping Area',
    description:
      'Proper beds: survivors resting at the base regain stamina twice as fast. Level 2: 20% more again, and each rest eases 1 stress.',
    cost: { wood: 10, components: 4 },
    buildTurns: 6,
    maxLevel: 2,
  },
  workshop: {
    name: 'Workshop',
    description:
      'Craft weapons (better ones cost more materials and time), Whetstones, Projectiles and Ammo. Needs a Generator to build. Level 2 (needs a Generator) is a Forge: every craft takes a turn less, and supplies come out 50% more plentiful.',
    cost: { wood: 8, components: 8, machineParts: 4 },
    buildTurns: 10,
    maxLevel: 2,
  },
  watchtower: {
    name: 'Watchtower',
    description:
      'See hordes, raids and caravans coming 36 hours ahead (half as far in rain). Level 2 adds a radio tower (needs a Generator; works while the power is on): now and then a friendly survivor answers its call.',
    cost: { wood: 12, components: 4 },
    buildTurns: 8,
    maxLevel: 2,
  },
  kitchen: {
    name: 'Kitchen',
    description:
      'Cook raw food into proper meals, which also restore stamina and ease stress. One meal a turn, and the cook can still do something else. Any food eaten at the base eases 1 stress, and no food spoils in base storage while the power is on. Level 2 (needs a Generator) eases 2 stress per meal.',
    cost: { wood: 6, components: 6, machineParts: 2 },
    buildTurns: 8,
    maxLevel: 2,
  },
  diningArea: {
    name: 'Dining Area',
    description:
      'Eating together: food eaten at the base restores 20% more hunger and thirst, and meals 20% more stamina and stress eased (rounded up). Level 2 is a Mess Hall: whenever a survivor eats or drinks at the base, they grow a little closer to everyone else there.',
    cost: { wood: 8, components: 2 },
    buildTurns: 4,
    maxLevel: 2,
  },
  garden: {
    name: 'Garden',
    description:
      'Grow your own food: from 5 days after it’s built, vegetables for 2 survivors’ hunger. Each level grows more: level 3 feeds 8.',
    cost: { wood: 6, components: 2 },
    buildTurns: 6,
    maxLevel: 3,
  },
  well: {
    name: 'Well',
    description:
      'Clean water on tap: a Water Bottle three turns out of four, and another each turn it rains or storms. Level 2 gives one more each time.',
    cost: { wood: 8, components: 4, machineParts: 2 },
    buildTurns: 6,
    maxLevel: 2,
  },
  trainingArea: {
    name: 'Training Area',
    description:
      'One survivor at the base can train: 3× the stamina a turn, for twice the experience per point. Level 2: after each turn of training, a small chance (better with Luck) to raise a random attribute.',
    cost: { wood: 8, components: 4 },
    buildTurns: 6,
    maxLevel: 2,
  },
  generator: {
    name: 'Generator',
    description:
      'Electricity for the whole base while it runs: each Gas Can fed in keeps it going 2 days (fuel can’t be taken back out). While the power is on, floodlights add 50 to the defence of anyone at the base. Can be switched off to save fuel. Costly to build. Level 2 is an efficient engine: each Gas Can keeps it going 3 days.',
    // Deliberately the most expensive facility: well above the average cost and build time.
    cost: { wood: 6, components: 8, machineParts: 12, electronicParts: 10 },
    buildTurns: 14,
    maxLevel: 2,
  },
  latrine: {
    name: 'Latrine & Showers',
    description:
      'Keeps the base clean: survivors resting at the base ease 1 stress, and compost brings the Garden’s first harvest 2 days sooner. Level 2 (needs a Generator; works while the power is on) adds hot showers: a survivor resting at the base eases 1 trauma every 2 days, using a Water Bottle from base storage each time.',
    cost: { wood: 8, components: 4, machineParts: 2 },
    buildTurns: 6,
    maxLevel: 2,
  },
  logistics: {
    name: 'Storage Area',
    description:
      'Shelving, a yard and a garage: base storage holds 50 kg more and there is room for 2 more vehicles with each level.',
    cost: { wood: 8, components: 6, electronicParts: 4 },
    buildTurns: 10,
    maxLevel: 5,
  },
} as const satisfies Record<string, FacilityDef>;

export type FacilityId = keyof typeof FACILITIES;

export const FACILITY_IDS = Object.keys(FACILITIES) as FacilityId[];

/** Facilities that can only be built once another facility is built. */
export const FACILITY_BUILD_NEEDS: Partial<Record<FacilityId, FacilityId>> = {
  workshop: 'generator',
};

/** Facilities that can only be upgraded once another facility is built. */
export const FACILITY_UPGRADE_NEEDS: Partial<Record<FacilityId, FacilityId>> = {
  kitchen: 'generator',
  watchtower: 'generator',
  latrine: 'generator',
  workshop: 'generator',
};

/**
 * What some finished facilities do (the numbers; the rules are in
 * src/sim/base/facilityEffects.ts).
 */
export const FACILITY_EFFECTS = {
  /** Adds `perTurn` × its level of `item` to base storage each turn once it's built, except one turn in every `dryEvery` (4: three turns in four, 25% less). */
  well: { item: 'waterBottle', perTurn: 1, dryEvery: 4 },
  /**
   * Medicine used at the base heals `healthMultiplier` times the health
   * (rounded), plus the best Medicine skill among survivors at the base
   * instead of the user's own. From `extraTraumaLevel`, it also heals
   * `extraTrauma` more trauma. A survivor resting at the base regains
   * `restHealth` health, and from `restTraumaLevel` eases `restTrauma` trauma
   * (not while feverish or critical from an infection). A survivor at the
   * base whose stress would kill them uses a healing medicine there instead,
   * easing `calmStressPerLevel` stress for each Clinic level (calmAtClinic).
   */
  clinic: {
    healthMultiplier: 1.25,
    extraTraumaLevel: 2,
    extraTrauma: 1,
    restHealth: 3,
    restTraumaLevel: 2,
    restTrauma: 1,
    calmStressPerLevel: 3,
  },
  /**
   * Static Defence: the base's own fortification. Each level adds
   * `pointsPerLevel` (the new level comes at full strength). Attacks take it
   * off first. Repairing is a job for one builder at the base: up to
   * `repairPerTurn` points a turn, using only the materials in `repairMaterials`
   * (the common ones: the rare parts are kept for building and crafting): 1 of
   * each for every `repairPointsPerMaterial` points, times its share there,
   * rounded up. A repair with nothing to spend ends (see staticDefence.ts).
   */
  staticDefence: {
    pointsPerLevel: 100,
    repairPerTurn: 100,
    repairPointsPerMaterial: 10,
    repairMaterials: { wood: 0.25, components: 0.25 },
  },
  /**
   * Generator: runs on `fuelItem` fed in at the base; each one keeps it
   * running `daysPerFuel` days (`efficientDaysPerFuel` from `efficientLevel`).
   * Fuel fed in can't be taken back out. While the base has electricity, its
   * floodlights add `floodlightFight` to what the defenders fight an attack
   * with (nothing with nobody home).
   */
  generator: {
    fuelItem: 'gasCan',
    daysPerFuel: 2,
    efficientLevel: 2,
    efficientDaysPerFuel: 3,
    floodlightFight: 50,
  },
  /**
   * Kitchen: from `refrigerationLevel`, while the base has electricity, food
   * in base storage doesn't spoil (its spoil-by turn is pushed back a turn
   * each turn). Any food that fills hunger, eaten at the base, eases
   * `mealStressPerLevel` stress for each Kitchen level.
   */
  kitchen: { refrigerationLevel: 1, mealStressPerLevel: 1 },
  /**
   * Watchtower: from `radioLevel` it's also a radio tower. Each turn it
   * starts with the power on (and no one already waiting), there's
   * `recruitChance` that a friendly survivor answers the call and turns up at
   * the base; if the player takes them in, they and everyone at the base
   * gain `relationshipBonus` towards each other.
   */
  watchtower: { radioLevel: 2, recruitChance: 0.03, relationshipBonus: 5 },
  /**
   * Training Area: one survivor at the base trains, spending
   * `staminaMultiplier` × the usual busy stamina a turn and earning
   * `experienceMultiplier` × the usual experience per point spent. From
   * `attributeLevel`, after each turn of training there's
   * `attributeChancePercent` % (plus `luckEffectiveness` × their Luck) that a
   * random attribute (one not at its maximum) goes up by 1.
   */
  trainingArea: {
    staminaMultiplier: 3,
    experienceMultiplier: 2,
    attributeLevel: 2,
    attributeChancePercent: 5,
    luckEffectiveness: 0.5,
  },
  /**
   * Storage Area (id `logistics`): each level adds this many kg to
   * BASE_RULES.storageCapacityKg and this many spaces to BASE_RULES.startingParkingSpaces.
   */
  logistics: { storageKgPerLevel: 50, parkingSpacesPerLevel: 2 },
  /**
   * Survivors resting at the base gain `restStaminaMultiplier` times the
   * usual stamina. From `level2`, that's `level2.staminaMultiplier` times
   * more again (rounded), and resting there eases `level2.extraStressRelief`
   * stress. Resting eases stress only through facilities like this one (and
   * the Latrine & Showers), never by itself.
   */
  sleepingArea: {
    restStaminaMultiplier: 2,
    level2: { staminaMultiplier: 1.2, extraStressRelief: 1 },
  },
  /**
   * Latrine & Showers: resting at the base eases `restStressRelief`
   * stress; compost brings the Garden's first harvest `gardenDaysSooner`
   * days sooner. From `showerLevel`, while the base has electricity, a
   * survivor resting at the base with trauma takes a hot shower at most once
   * every `showerEveryTurns` turns: −`showerTrauma` trauma, using
   * `showerWater` of `showerItem` from base storage (none there, no shower).
   */
  latrine: {
    restStressRelief: 1,
    gardenDaysSooner: 2,
    showerLevel: 2,
    showerEveryTurns: 8,
    showerTrauma: 1,
    showerItem: 'waterBottle',
    showerWater: 1,
  },
  /** Food eaten at the base restores this many times its hunger and thirst (rounded). */
  diningArea: { foodRestoresMultiplier: 1.2, messHallLevel: 2, bondPerMeal: 1 },
  /**
   * Workshop: from `forgeLevel`, every craft takes `turnsSaved` fewer turns
   * (never under 1) and supply crafts make `supplyMultiplier` times as many (rounded).
   */
  workshop: { forgeLevel: 2, turnsSaved: 1, supplyMultiplier: 1.5 },
  /**
   * From `firstHarvestAfterDays` after it's finished, the garden adds random
   * vegetables from `crops` to base storage, `cropsPer100Turns[level − 1]` of
   * them for every 100 turns (whole ones, spread evenly: see gardenCropsThisTurn).
   * A vegetable restores 10 hunger and a survivor loses 4 a day, so 20 a
   * hundred turns (0.8 a day) feeds 2 survivors, 50 (2 a day) feeds 5 and
   * 80 (3.2 a day) feeds 8.
   */
  garden: {
    firstHarvestAfterDays: 5,
    cropsPer100Turns: [20, 50, 80],
    crops: [
      'carrots',
      'potatoes',
      'tomatoes',
      'cabbage',
      'lettuce',
      'cucumbers',
      'onions',
      'bellPeppers',
      'zucchini',
      'greenBeans',
    ],
  },
} as const satisfies {
  well: { item: ItemId; perTurn: number; dryEvery: number };
  clinic: {
    healthMultiplier: number;
    extraTraumaLevel: number;
    extraTrauma: number;
    restHealth: number;
    restTraumaLevel: number;
    restTrauma: number;
    calmStressPerLevel: number;
  };
  staticDefence: {
    pointsPerLevel: number;
    repairPerTurn: number;
    repairPointsPerMaterial: number;
    /** The materials a repair uses, each with its share of the cost (1 = 1 per `repairPointsPerMaterial` points). */
    repairMaterials: Partial<Record<ConstructionMaterial, number>>;
  };
  generator: {
    fuelItem: ItemId;
    daysPerFuel: number;
    efficientLevel: number;
    efficientDaysPerFuel: number;
    floodlightFight: number;
  };
  kitchen: { refrigerationLevel: number; mealStressPerLevel: number };
  trainingArea: {
    staminaMultiplier: number;
    experienceMultiplier: number;
    attributeLevel: number;
    attributeChancePercent: number;
    luckEffectiveness: number;
  };
  watchtower: { radioLevel: number; recruitChance: number; relationshipBonus: number };
  logistics: { storageKgPerLevel: number; parkingSpacesPerLevel: number };
  sleepingArea: {
    restStaminaMultiplier: number;
    level2: { staminaMultiplier: number; extraStressRelief: number };
  };
  latrine: {
    restStressRelief: number;
    gardenDaysSooner: number;
    showerLevel: number;
    showerEveryTurns: number;
    showerTrauma: number;
    showerItem: ItemId;
    showerWater: number;
  };
  diningArea: { foodRestoresMultiplier: number; messHallLevel: number; bondPerMeal: number };
  workshop: { forgeLevel: number; turnsSaved: number; supplyMultiplier: number };
  garden: {
    firstHarvestAfterDays: number;
    cropsPer100Turns: readonly number[];
    crops: readonly ItemId[];
  };
};
