import type { Human, HumanId } from '../humans';
import type { Location } from '../locations';
import { missionProgress, type Mission } from '../missions';
import type { GameState } from '../state';

/**
 * The group on a visit, and where they are.
 */

/** The survivors on a mission (alive ones only). */
export function partyOf(state: Pick<GameState, 'humans'>, mission: Mission): Human[] {
  return mission.humanIds
    .map((id) => state.humans.find((h) => h.id === id))
    .filter((h): h is Human => h !== undefined);
}

/** A visit whose group is at its location right now, with the location. */
export interface ActiveVisit {
  mission: Mission;
  location: Location;
  party: Human[];
}

/** The visit at a location whose group has arrived and not yet left, if any. */
export function activeVisitAt(
  state: Pick<GameState, 'humans' | 'missions' | 'locations' | 'turnsElapsed'>,
  locationId: string,
): ActiveVisit | null {
  const location = state.locations.find((l) => l.id === locationId);
  if (!location) return null;
  const mission = state.missions.find(
    (m) =>
      m.kind === 'visit' &&
      m.locationId === locationId &&
      missionProgress(m, location.distance, state.turnsElapsed).phase === 'onSite',
  );
  return mission ? { mission, location, party: partyOf(state, mission) } : null;
}

/** The active visit a survivor is part of, if they're on site somewhere. */
export function activeVisitOf(
  state: Pick<GameState, 'humans' | 'missions' | 'locations' | 'turnsElapsed'>,
  humanId: HumanId,
): ActiveVisit | null {
  const mission = state.missions.find((m) => m.kind === 'visit' && m.humanIds.includes(humanId));
  return mission ? activeVisitAt(state, mission.locationId) : null;
}
