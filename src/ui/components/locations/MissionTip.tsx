import { totalTurns } from '@/sim';
import { duration, whole } from '../../format';
import type { Assignment } from './useAssignment';

/** What a mission is, how long each part takes, whether the group drives, and why it can't be sent. */
export function MissionTip({ assignment }: { assignment: Assignment }) {
  const { def, driving, schedule, blocked } = assignment;
  return (
    <>
      <p>{def.description}</p>
      {def.maxSurvivors !== null && (
        <p className="mt-1 text-muted">
          Takes {def.maxSurvivors} survivor{def.maxSurvivors === 1 ? '' : 's'}.
        </p>
      )}
      {def.available && (
        <p className="mt-1 text-muted tabular-nums">
          {schedule.onSite === null
            ? `${duration(schedule.outbound)} each way; stay as long as you like.`
            : `${duration(schedule.outbound)} there + ${duration(schedule.onSite)} on site + ${duration(schedule.return)} back = ${duration(totalTurns(schedule) ?? 0)}`}
        </p>
      )}
      {driving.vehicles > 0 && (
        <p className={`mt-1 tabular-nums ${driving.drives ? 'text-success' : 'text-warn'}`}>
          {driving.drives
            ? `By vehicle: half the travel time. Uses ${driving.needed} durability per turn travelling (${whole(driving.durability)} left).`
            : `Not driving: the vehicles have ${whole(driving.durability)} durability, and the group needs ${driving.needed}.`}
        </p>
      )}
      {blocked && <p className="mt-1 text-warn">{blocked}</p>}
    </>
  );
}
