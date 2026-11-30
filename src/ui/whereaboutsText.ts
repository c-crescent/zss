import { MISSION_KINDS } from '@/content';
import type { Whereabouts } from '@/sim';
import { duration } from './format';

/**
 * One-line description of where a survivor is, e.g. "Travelling to Riverside
 * Pharmacy". `baseName` is the base's current name (GameState.base.name).
 */
export function whereaboutsText(
  where: Whereabouts,
  baseName: string,
): { title: string; detail?: string } {
  switch (where.type) {
    case 'base':
      return { title: `At ${baseName}` };
    case 'assigned':
      return {
        title: `${MISSION_KINDS[where.order.kind].name}: ${where.location.name}`,
        detail: 'Leaves at end of turn',
      };
    case 'mission':
      switch (where.phase) {
        case 'outbound':
          return {
            title: `${where.mission.outboundByVehicle ? 'Driving' : 'Travelling'} to ${where.location.name}`,
            detail: `Arrives in ${duration(where.turnsLeftInPhase ?? 0)}`,
          };
        case 'onSite':
          if (where.mission.kind === 'visit') {
            return where.mission.encounter
              ? { title: `Fighting at ${where.location.name}`, detail: 'The horde is alerted!' }
              : { title: `Visiting ${where.location.name}` };
          }
          return {
            title: `Scouting ${where.location.name}`,
            detail: `${duration(where.turnsLeftInPhase ?? 0)} left`,
          };
        case 'return':
          return {
            title: where.mission.returnByVehicle
              ? `Driving back from ${where.location.name}`
              : `Returning from ${where.location.name}`,
            detail: `Back in ${duration(where.turnsLeft ?? 0)}`,
          };
      }
  }
}
