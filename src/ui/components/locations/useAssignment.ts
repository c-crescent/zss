import { useState } from 'react';
import { MISSION_KINDS, type MissionKindDef, type MissionKindId } from '@/content';
import {
  assignedTo,
  canSendMission,
  drivingCheck,
  humansOnMissions,
  isSlotFull,
  missionSchedule,
  sortForJob,
  type Location,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';

/**
 * Everything one mission slot at a location needs: who is set up to go, who
 * could, how long it takes, and why not when it isn't possible. Shared by the
 * board's buttons and the location's own sheet.
 */
export function useAssignment(location: Location, kind: MissionKindId) {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const assign = useGameStore((s) => s.assign);
  const unassign = useGameStore((s) => s.unassign);
  const [error, setError] = useState<string | null>(null);

  const def: MissionKindDef = MISSION_KINDS[kind];
  const ids = assignedTo(orders, location.id, kind);
  const assigned = game.humans.filter((h) => ids.includes(h.id));
  // The group set up so far drives both ways if it can (decided again as each leg starts).
  const driving = drivingCheck(assigned, game);
  const away = humansOnMissions(game);
  return {
    def,
    assigned,
    driving,
    schedule: missionSchedule(kind, location.distance, {
      outboundByVehicle: driving.drives,
      returnByVehicle: driving.drives,
    }),
    /** Why nobody can be sent, or null. */
    blocked: canSendMission(game, location.id, kind),
    /** Nothing more to do here: already scouted, or everyone who fits is going. */
    done: (kind === 'scout' && location.scouted) || isSlotFull(orders, location.id, kind),
    // Free survivors first, then the best at the job's skill; busy ones stay pickable (marked *).
    available: sortForJob(
      game,
      orders,
      game.humans.filter((h) => !away.has(h.id) && !ids.includes(h.id)),
      def.skill,
      rests,
    ),
    error,
    add: (humanId: string) => setError(assign(humanId, location.id, kind)),
    remove: (humanId: string) => unassign(humanId),
  };
}

export type Assignment = ReturnType<typeof useAssignment>;
