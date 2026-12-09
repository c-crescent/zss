/**
 * BASE RULES
 *
 * The numbers that shape the base. (The base's starting name is in
 * src/content/locations/rules.ts, under BASE; its starting supplies and
 * packages in starting.ts.)
 */
export const BASE_RULES = {
  /** Longest name the player can give the base, in characters. */
  maxNameLength: 30,

  /** How many survivors can live at the base at once, at the start of a run. */
  startingSurvivorSlots: 10,

  /**
   * Vehicles the base has room for without a Storage Area (each of its
   * levels adds FACILITY_EFFECTS.logistics.parkingSpacesPerLevel). Counts vehicles
   * in base storage and carried by survivors at the base. With no room left,
   * the caravan won't sell more, and vehicles a returning group can't park
   * are left behind (see src/sim/base/parking.ts).
   */
  startingParkingSpaces: 3,

  /**
   * Weight (kg) base storage holds without a Storage Area (each of its levels
   * adds FACILITY_EFFECTS.logistics.storageKgPerLevel). Vehicles don't count.
   * Moving items in, storing materials and caravan purchases are refused
   * past it; the Well and Garden produce nothing while it's full (see
   * src/sim/storage.ts).
   */
  storageCapacityKg: 1000,

  /** Most facilities the base can have, counting ones being built. */
  facilitySlots: 10,

  /**
   * Building: a construction only progresses while exactly one survivor is
   * assigned to it and is at the base. Every this-many points of the
   * builder's Engineering skill take 1 turn off the build time (rounded
   * down), but a build always takes at least `minimumBuildTurns`.
   */
  engineeringPerTurnSaved: 5,
  minimumBuildTurns: 1,

  /**
   * Upgrading a facility to its next level (up to its `maxLevel`) costs its
   * materials ÷ this and takes its build time ÷ this, each rounded up: 2 =
   * half. An upgrade doesn't take another facility slot.
   */
  upgradeDivisor: 2,

  /**
   * Demolishing a built facility takes as long as building it the first
   * time (Engineering shortens it the same way) and gives back this share of
   * everything it cost: its build plus every upgrade up to its level, each
   * material rounded down. It frees its facility slot once done.
   */
  demolishRefundShare: 0.5,
} as const;
