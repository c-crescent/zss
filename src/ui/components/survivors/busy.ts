/** Tooltips for a survivor marked busy in a job picker (see BusyMark). */
export const BUSY_TITLE = 'Busy: picking them takes them off what they are doing';
export const RESTING_TITLE = 'Resting: picking them cancels their rest';

/** The tooltip for a busy candidate; `undefined` for a free one. */
export function busyTitle(c: { free: boolean; resting: boolean }): string | undefined {
  if (c.free) return undefined;
  return c.resting ? RESTING_TITLE : BUSY_TITLE;
}
