import type { HumanId } from '../humans';
import type { Location } from '../locations';
import type { GameState } from '../state';
import type { Mission, MissionOrder } from './mission';
import { orderFor } from './orders';
import { missionProgress, type MissionProgress } from './schedule';

/** Where a survivor is right now, for display. Derived, never stored. */
export type Whereabouts =
  | { type: 'base' }
  /** Assigned this turn; leaves when the turn ends. */
  | { type: 'assigned'; order: MissionOrder; location: Location }
  | ({ type: 'mission'; mission: Mission; location: Location } & MissionProgress);

export function whereabouts(
  state: Pick<GameState, 'missions' | 'locations' | 'turnsElapsed'>,
  orders: readonly MissionOrder[],
  humanId: HumanId,
): Whereabouts {
  const mission = state.missions.find((m) => m.humanIds.includes(humanId));
  if (mission) {
    const location = state.locations.find((l) => l.id === mission.locationId);
    if (location) {
      return {
        type: 'mission',
        mission,
        location,
        ...missionProgress(mission, location.distance, state.turnsElapsed),
      };
    }
  }
  const order = orderFor(orders, humanId);
  const location = order && state.locations.find((l) => l.id === order.locationId);
  if (order && location) return { type: 'assigned', order, location };
  return { type: 'base' };
}
