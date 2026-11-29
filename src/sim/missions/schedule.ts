import type { MissionKindId } from '@/content';
import type { Mission } from './mission';

/**
 * How long each kind of mission takes, in turns, from the location's
 * distance (turns to travel one way).
 */
export interface Schedule {
  /** Turns travelling to the location. */
  outbound: number;
  /** Turns spent at the location. */
  onSite: number;
  /** Turns travelling back to base. */
  return: number;
}

export const MISSION_SCHEDULES: Record<MissionKindId, (distance: number) => Schedule> = {
  /**
   * Scouts travel light and fast: 1 turn fewer each way than normal, plus
   * 1 turn scouting. Distance 1 → 0 + 1 + 0 = 1 turn; distance 3 → 2 + 1 + 2 = 5.
   */
  scout: (distance) => ({ outbound: distance - 1, onSite: 1, return: distance - 1 }),

  /** PLACEHOLDER until gathering is designed: normal travel each way, 1 turn gathering. */
  gather: (distance) => ({ outbound: distance, onSite: 1, return: distance }),
};

export function missionSchedule(kind: MissionKindId, distance: number): Schedule {
  return MISSION_SCHEDULES[kind](distance);
}

export function totalTurns(schedule: Schedule): number {
  return schedule.outbound + schedule.onSite + schedule.return;
}

export type MissionPhase = 'outbound' | 'onSite' | 'return';

export interface MissionProgress {
  phase: MissionPhase;
  /** Turns until the current phase ends. */
  turnsLeftInPhase: number;
  /** Turns until the survivors are back at base. */
  turnsLeft: number;
}

/**
 * Where a mission is in its trip at the start of turn `turnsElapsed`.
 * A phase of 0 turns (e.g. scouting a distance-1 location has no travel)
 * is skipped.
 */
export function missionProgress(
  mission: Pick<Mission, 'kind' | 'startedAtTurn'>,
  distance: number,
  turnsElapsed: number,
): MissionProgress {
  const schedule = missionSchedule(mission.kind, distance);
  const total = totalTurns(schedule);
  const done = turnsElapsed - mission.startedAtTurn;
  const turnsLeft = Math.max(0, total - done);

  if (done < schedule.outbound) {
    return { phase: 'outbound', turnsLeftInPhase: schedule.outbound - done, turnsLeft };
  }
  if (done < schedule.outbound + schedule.onSite) {
    return {
      phase: 'onSite',
      turnsLeftInPhase: schedule.outbound + schedule.onSite - done,
      turnsLeft,
    };
  }
  return { phase: 'return', turnsLeftInPhase: turnsLeft, turnsLeft };
}
