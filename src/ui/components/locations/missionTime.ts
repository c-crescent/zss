import { totalTurns } from '@/sim';
import { duration } from '../../format';
import type { Assignment } from './useAssignment';

/** How long a mission takes, in a few words. */
export function missionTime({ def, schedule, driving }: Assignment): string {
  if (!def.available) return 'coming soon';
  const time =
    schedule.onSite === null
      ? `${duration(schedule.outbound)} each way`
      : duration(totalTurns(schedule) ?? 0);
  return driving.drives ? `${time}, by vehicle` : time;
}
