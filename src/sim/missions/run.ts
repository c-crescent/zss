import { MISSION_KINDS } from '@/content';
import type { HumanId } from '../humans';
import type { GameState } from '../state';
import type { Mission, MissionOrder } from './mission';
import { revealLocation, takenNames } from '../locations';
import { scoutNoticesMore } from './awareness';
import { canAssign } from './orders';
import { missionSchedule, totalTurns } from './schedule';
import { drivingCheck } from './vehicles';

/**
 * Turn phases for missions. Both mutate an Immer draft inside resolveTurn().
 */

/**
 * Sends this turn's orders out as missions. Invalid assignments are skipped,
 * and no mission takes more survivors than its kind allows.
 */
export function startMissions(draft: GameState, orders: readonly MissionOrder[]): void {
  const sent = new Set<string>();
  for (const order of orders) {
    const max = MISSION_KINDS[order.kind].maxSurvivors ?? Infinity;
    const humanIds = order.humanIds
      .filter((id) => !sent.has(id) && canAssign(draft, id, order.locationId, order.kind) === null)
      .slice(0, max);
    if (humanIds.length === 0) continue;
    for (const id of humanIds) sent.add(id);
    const party = draft.humans.filter((h) => humanIds.includes(h.id));
    draft.missions.push({
      id: `m${draft.turnsElapsed}-${order.locationId}-${order.kind}`,
      kind: order.kind,
      locationId: order.locationId,
      humanIds,
      startedAtTurn: draft.turnsElapsed,
      outboundByVehicle: drivingCheck(party, draft).drives,
    });
  }
}

/**
 * Plays out the current turn for every mission, and brings survivors home
 * when the trip is over. Returns who came home this turn.
 *   - Scouting: the location's hidden details are revealed once the scout is
 *     back at base to report them.
 *   - Visiting: revealed as soon as the group arrives (they can see it all).
 *     The group then stays until it leaves (leaveLocation, or fleeing).
 */
export function advanceMissions(draft: GameState): HumanId[] {
  const home: HumanId[] = [];
  const finish = (mission: Mission) => {
    home.push(...mission.humanIds);
    draft.missions = draft.missions.filter((m) => m.id !== mission.id);
  };
  for (const mission of [...draft.missions]) {
    const location = draft.locations.find((l) => l.id === mission.locationId);
    if (!location) {
      // Shouldn't happen (locations with missions are kept), but never strand anyone.
      draft.missions = draft.missions.filter((m) => m.id !== mission.id);
      continue;
    }
    const schedule = missionSchedule(mission.kind, location.distance, mission);
    const done = draft.turnsElapsed - mission.startedAtTurn + 1; // including this turn
    const total = totalTurns(schedule);

    if (total !== null) {
      if (done >= total) {
        if (mission.kind === 'scout') {
          revealLocation(location, takenNames(draft));
          scoutNoticesMore(draft, mission, location); // a sharp-eyed scout finds extra
        }
        finish(mission);
      }
      continue;
    }

    // Open-ended stay (visits)
    if (done >= schedule.outbound) revealLocation(location, takenNames(draft)); // arrived
    const left = mission.leftSiteAtTurn;
    if (left !== undefined && draft.turnsElapsed - left + 1 >= schedule.return) {
      finish(mission);
    }
  }
  return home;
}
