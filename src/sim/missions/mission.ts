import type { MissionKindId } from '@/content';
import type { HumanId } from '../humans';
import type { LocationId } from '../locations';

/**
 * A group of survivors sent to a location. Only the facts are stored: where
 * they are in the trip (travelling, on site, returning) is worked out from
 * `startedAtTurn` and the current turn with missionProgress().
 */
export interface Mission {
  id: string;
  kind: MissionKindId;
  locationId: LocationId;
  humanIds: HumanId[];
  /** GameState.turnsElapsed when the mission set off. That turn is its first. */
  startedAtTurn: number;
  /**
   * Visits only: the turn the group left the location to head home (that
   * turn is the first of the trip back). Missing while they're still there.
   */
  leftSiteAtTurn?: number;
  /**
   * Whether the group drove each leg (decided as the leg starts; see
   * vehicles.ts). Missing for the trip back until it starts.
   */
  outboundByVehicle?: boolean;
  returnByVehicle?: boolean;
  /** Visits only: an alerted horde the group is facing. Missing if none. */
  encounter?: Encounter;
}

/**
 * A horde that has noticed the survivors, or a hostile survivor who attacked
 * after a failed scare (`hostile`). Looting stops until it's dealt with.
 */
export interface Encounter {
  /** What's left of the threat; the group takes this as damage each turn. */
  threat: number;
  /** A hostile survivor's attack (the location's `npc`), not zombies. */
  hostile?: boolean;
}

/**
 * A mission the player has set up this turn but not yet sent. The store
 * keeps these until End turn, when resolveTurn() turns them into missions.
 */
export interface MissionOrder {
  kind: MissionKindId;
  locationId: LocationId;
  humanIds: HumanId[];
}
