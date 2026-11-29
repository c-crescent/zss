import { BASE, MISSION_KINDS } from '@/content';
import type { Whereabouts } from '@/sim';
import { duration } from './format';

/** One-line description of where a survivor is, e.g. "Travelling to Riverside Pharmacy". */
export function whereaboutsText(where: Whereabouts): { title: string; detail?: string } {
  switch (where.type) {
    case 'base':
      return { title: `At ${BASE.name}` };
    case 'assigned':
      return {
        title: `${MISSION_KINDS[where.order.kind].name}: ${where.location.name}`,
        detail: 'Leaves at end of turn',
      };
    case 'mission':
      switch (where.phase) {
        case 'outbound':
          return {
            title: `Travelling to ${where.location.name}`,
            detail: `Arrives in ${duration(where.turnsLeftInPhase)}`,
          };
        case 'onSite':
          return {
            title: `${where.mission.kind === 'scout' ? 'Scouting' : 'At'} ${where.location.name}`,
            detail: `${duration(where.turnsLeftInPhase)} left`,
          };
        case 'return':
          return {
            title: `Returning from ${where.location.name}`,
            detail: `Back in ${duration(where.turnsLeft)}`,
          };
      }
  }
}
