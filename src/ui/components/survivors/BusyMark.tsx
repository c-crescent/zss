/**
 * The asterisk after a survivor's name in a job picker when they already have
 * something to do, or the player has ordered them to rest. They can still be
 * picked: that takes them off it.
 */
export const BUSY_TITLE = 'Busy: picking them takes them off what they are doing';
export const RESTING_TITLE = 'Resting: picking them cancels their rest';

/** The tooltip for a busy candidate; `undefined` for a free one. */
export function busyTitle(c: { free: boolean; resting: boolean }): string | undefined {
  if (c.free) return undefined;
  return c.resting ? RESTING_TITLE : BUSY_TITLE;
}

export function BusyMark({ resting = false }: { resting?: boolean }) {
  return (
    <span title={resting ? RESTING_TITLE : BUSY_TITLE} className="ml-0.5 text-warn">
      *
    </span>
  );
}
