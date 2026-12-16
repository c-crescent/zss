import type { MissionKindId } from '@/content';
import type { Location } from '@/sim';
import { Icon } from '../../art/Icon';
import { Tip } from '../Tip';
import { AssignedList } from './AssignedList';
import { AssignMenu } from './AssignMenu';
import { MissionTip } from './MissionTip';
import { missionTime } from './missionTime';
import { useAssignment } from './useAssignment';

interface AssignSlotProps {
  location: Location;
  kind: MissionKindId;
}

/**
 * One mission slot in a location's sheet (e.g. "Scout"): what it takes, who
 * is set up to go this turn, and a button to pick a survivor from a list.
 *
 * The button is removed once there's nothing more to do here: the location
 * has been scouted, or the slot already has as many survivors as it can take.
 * It's disabled when the mission isn't possible right now (e.g. already under
 * way), and the line under the name then says why.
 */
export function AssignSlot({ location, kind }: AssignSlotProps) {
  const slot = useAssignment(location, kind);
  const { def, blocked, done, error } = slot;
  const scouted = kind === 'scout' && location.scouted;
  const send = (
    <button
      type="button"
      disabled={blocked !== null}
      aria-label={`Add survivor to ${def.name.toLowerCase()} ${location.name}`}
      className="btn shrink-0"
    >
      <Icon name="plus" />
      Send
    </button>
  );
  return (
    <div className="min-w-0 flex-1 basis-56" data-testid={`slot-${kind}`}>
      <div className="flex items-center gap-3">
        <Tip content={<MissionTip assignment={slot} />}>
          <span tabIndex={0} className="min-w-0 flex-1 cursor-help">
            <span className="flex items-center gap-2 font-display text-xl">
              <Icon name={kind} />
              {def.name}
            </span>
            <span className="block text-sm leading-tight text-muted">
              {scouted ? 'Done: you know what’s here' : (blocked ?? missionTime(slot))}
            </span>
          </span>
        </Tip>
        {!done && (blocked ? send : <AssignMenu assignment={slot}>{send}</AssignMenu>)}
      </div>
      {slot.assigned.length > 0 && (
        <div className="mt-1.5">
          <AssignedList assignment={slot} />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-warn">
          {error}
        </p>
      )}
    </div>
  );
}
