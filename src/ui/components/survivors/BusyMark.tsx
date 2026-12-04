import { BUSY_TITLE, RESTING_TITLE } from './busy';

/**
 * The asterisk after a survivor's name in a job picker when they already have
 * something to do, or the player has ordered them to rest. They can still be
 * picked: that takes them off it.
 */
export function BusyMark({ resting = false }: { resting?: boolean }) {
  return (
    <span title={resting ? RESTING_TITLE : BUSY_TITLE} className="ml-0.5 text-warn">
      *
    </span>
  );
}
