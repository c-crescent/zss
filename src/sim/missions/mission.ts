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
