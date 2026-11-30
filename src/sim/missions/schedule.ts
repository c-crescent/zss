import { VEHICLE_RULES, type MissionKindId } from '@/content';
import type { Mission } from './mission';

/**
 * How long each kind of mission takes, in turns, from the location's
 * distance (turns to travel one way).
 */
export interface Schedule {
  /** Turns travelling to the location. */
  outbound: number;
  /** Turns spent at the location, or null: stays until the player sends them home. */
  onSite: number | null;
  /** Turns travelling back to base. */
  return: number;
}

export const MISSION_SCHEDULES: Record<MissionKindId, (distance: number) => Schedule> = {
  /**
   * Scouts travel light and fast: 1 turn fewer each way than normal, plus
   * 1 turn scouting. Distance 1 → 0 + 1 + 0 = 1 turn; distance 3 → 2 + 1 + 2 = 5.
   */
  scout: (distance) => ({ outbound: distance - 1, onSite: 1, return: distance - 1 }),

  /**
   * Visitors travel the full distance each way, and stay on site until the
   * player sends them home (or they flee a horde).
   */
  visit: (distance) => ({ outbound: distance, onSite: null, return: distance }),
};

/** Which legs of a trip are driven (missing = on foot). */
export interface Driving {
  outboundByVehicle?: boolean | undefined;
  returnByVehicle?: boolean | undefined;
}

/** Travel turns for a leg: cut by VEHICLE_RULES.travelTimeMultiplier when driven (rounded up). */
export function travelTurns(turns: number, byVehicle: boolean | undefined): number {
  return byVehicle ? Math.ceil(turns * VEHICLE_RULES.travelTimeMultiplier) : turns;
}

/** A mission's schedule: the kind's formula, with driven legs shortened. */
export function missionSchedule(
  kind: MissionKindId,
  distance: number,
  driving: Driving = {},
): Schedule {
  const base = MISSION_SCHEDULES[kind](distance);
  return {
    outbound: travelTurns(base.outbound, driving.outboundByVehicle),
    onSite: base.onSite,
    return: travelTurns(base.return, driving.returnByVehicle),
  };
}

/** Total turns for a fixed-length mission, or null if the stay is open-ended. */
export function totalTurns(schedule: Schedule): number | null {
  return schedule.onSite === null ? null : schedule.outbound + schedule.onSite + schedule.return;
}

export type MissionPhase = 'outbound' | 'onSite' | 'return';

export interface MissionProgress {
  phase: MissionPhase;
  /** Turns until the current phase ends, or null for an open-ended stay. */
  turnsLeftInPhase: number | null;
  /** Turns until the survivors are back at base, or null while staying on site. */
  turnsLeft: number | null;
}

/**
 * Where a mission is in its trip at the start of turn `turnsElapsed`.
 * A phase of 0 turns (e.g. scouting a distance-1 location has no travel)
 * is skipped. For open-ended stays, the return starts at `leftSiteAtTurn`.
 */
export function missionProgress(
  mission: Pick<
    Mission,
    'kind' | 'startedAtTurn' | 'leftSiteAtTurn' | 'outboundByVehicle' | 'returnByVehicle'
  >,
  distance: number,
  turnsElapsed: number,
): MissionProgress {
  const schedule = missionSchedule(mission.kind, distance, mission);
  const done = turnsElapsed - mission.startedAtTurn;

  if (done < schedule.outbound) {
    const left = schedule.onSite === null ? null : (totalTurns(schedule) ?? 0) - done;
    return { phase: 'outbound', turnsLeftInPhase: schedule.outbound - done, turnsLeft: left };
  }

  if (schedule.onSite === null) {
    if (mission.leftSiteAtTurn === undefined || turnsElapsed < mission.leftSiteAtTurn) {
      return { phase: 'onSite', turnsLeftInPhase: null, turnsLeft: null };
    }
    const left = Math.max(0, schedule.return - (turnsElapsed - mission.leftSiteAtTurn));
    return { phase: 'return', turnsLeftInPhase: left, turnsLeft: left };
  }

  const total = schedule.outbound + schedule.onSite + schedule.return;
  const turnsLeft = Math.max(0, total - done);
  if (done < schedule.outbound + schedule.onSite) {
    return {
      phase: 'onSite',
      turnsLeftInPhase: schedule.outbound + schedule.onSite - done,
      turnsLeft,
    };
  }
  return { phase: 'return', turnsLeftInPhase: turnsLeft, turnsLeft };
}
