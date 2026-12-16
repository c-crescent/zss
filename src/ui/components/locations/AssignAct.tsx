import type { MissionKindId } from '@/content';
import type { Location } from '@/sim';
import { Icon } from '../../art/Icon';
import { AssignMenu } from './AssignMenu';
import { missionTime } from './missionTime';
import type { Assignment } from './useAssignment';
import { ButtonTip } from '../ButtonTip';

/**
 * Scout or Visit along the foot of a place on the board: the whole block is
 * the button that lists who could go. Says why when nobody can.
 */
export function AssignAct({
  location,
  kind,
  assignment,
}: {
  location: Location;
  kind: MissionKindId;
  assignment: Assignment;
}) {
  const { def, blocked, done } = assignment;
  const scouted = kind === 'scout' && location.scouted;
  const note = scouted ? 'Already done' : missionTime(assignment);
  const words = (
    <>
      <b>
        <Icon name={kind} />
        {def.name}
      </b>
      <small>{note}</small>
    </>
  );
  if (done) {
    return (
      <div data-testid={`slot-${kind}`} className="act text-muted">
        {words}
      </div>
    );
  }
  const button = (
    <button
      type="button"
      className="act w-full"
      disabled={blocked !== null}
      aria-label={`Add survivor to ${def.name.toLowerCase()} ${location.name}`}
    >
      {words}
    </button>
  );
  return (
    <div data-testid={`slot-${kind}`} className="grid min-w-0">
      {blocked ? (
        <ButtonTip content={blocked} disabled className="grid">
          {button}
        </ButtonTip>
      ) : (
        <AssignMenu assignment={assignment}>{button}</AssignMenu>
      )}
    </div>
  );
}
