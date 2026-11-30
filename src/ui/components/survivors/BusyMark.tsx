/**
 * The asterisk after a survivor's name in a job picker when they already have
 * something to do. They can still be picked: that takes them off it.
 */
export const BUSY_TITLE = 'Busy: picking them takes them off what they are doing';

export function BusyMark() {
  return (
    <span title={BUSY_TITLE} className="ml-0.5 text-warn">
      *
    </span>
  );
}
