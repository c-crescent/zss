/**
 * MISSIONS
 *
 * What survivors can be sent to do at a location. How long each takes is a
 * formula in src/sim/missions/schedule.ts.
 *
 * `available: false` shows the mission in the UI but doesn't allow it yet.
 * `maxSurvivors` is how many survivors one mission can take (null = no limit).
 */

export interface MissionKindDef {
  name: string;
  description: string;
  available: boolean;
  maxSurvivors: number | null;
}

export const MISSION_KINDS = {
  scout: {
    name: 'Scout',
    description:
      'Reveals everything hidden about a location (zombies, items and survivors) once the scout is back.',
    available: true,
    maxSurvivors: 1,
  },
  gather: {
    name: 'Gather',
    description: 'Collect items from a location. Coming soon.',
    available: false,
    maxSurvivors: null,
  },
} as const satisfies Record<string, MissionKindDef>;

export type MissionKindId = keyof typeof MISSION_KINDS;

export const MISSION_KIND_IDS = Object.keys(MISSION_KINDS) as MissionKindId[];
