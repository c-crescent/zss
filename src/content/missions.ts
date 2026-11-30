/**
 * MISSIONS
 *
 * What survivors can be sent to do at a location. How long each takes is a
 * formula in src/sim/missions/schedule.ts.
 *
 * `available: false` shows the mission in the UI but doesn't allow it yet.
 * `maxSurvivors` is how many survivors one mission can take (null = no limit).
 */
import type { SkillId } from './humans';

export interface MissionKindDef {
  name: string;
  description: string;
  available: boolean;
  maxSurvivors: number | null;
  /** The skill the job uses, if any: pickers list the best at it first (none do yet). */
  skill?: SkillId;
}

export const MISSION_KINDS = {
  scout: {
    name: 'Scout',
    description:
      'Reveals everything hidden about a location (zombies, items and survivors) once the scout is back.',
    available: true,
    maxSurvivors: 1,
    skill: 'awareness',
  },
  visit: {
    name: 'Visit',
    description:
      'Travel there with up to 4 survivors, look around and take what you can. Stay as long as you like; once a trip is under way, nobody else can join it.',
    available: true,
    maxSurvivors: 4,
  },
} as const satisfies Record<string, MissionKindDef>;

export type MissionKindId = keyof typeof MISSION_KINDS;

export const MISSION_KIND_IDS = Object.keys(MISSION_KINDS) as MissionKindId[];

/**
 * Travelling by vehicle. A group drives a leg of the trip (there, or back)
 * if anyone in it has a vehicle and the group's vehicles have at least as
 * much durability in total as there are people. Driving multiplies that
 * leg's travel turns by `travelTimeMultiplier` (rounded up). Each turn of a
 * driven leg costs each vehicle 1 durability, plus 1 more for each person
 * without a vehicle of their own, taken from whichever vehicle has the most.
 */
export const VEHICLE_RULES = {
  travelTimeMultiplier: 0.5,
  wearPerVehicle: 1,
  wearPerPassenger: 1,
} as const;

/**
 * Scouting with a sharp eye: when the scout gets back, they roll a d100
 * against their Awareness score; on a success (roll at most the score) one
 * item at the location, picked at random (never a vehicle), has 1 more in its
 * stack, and they roll again. Each further success in a row adds 1 more to
 * that same stack, up to `maxSuccesses` in a row. The first miss ends it.
 */
export const SCOUT_RULES = {
  skill: 'awareness',
  maxSuccesses: 10,
} as const;
