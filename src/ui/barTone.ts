/**
 * Colour of a statistics bar (health, stamina, hunger, thirst) by how full
 * it is. Every bar counts down, so a low bar is bad.
 */

/** At or below this fraction of max, a bar turns yellow. */
export const BAR_WARN_AT = 0.5;
/** At or below this fraction of max, a bar turns red. */
export const BAR_DANGER_AT = 0.2;

export type BarTone = 'ok' | 'warn' | 'danger';

export function barTone(value: number, max: number): BarTone {
  const fraction = max > 0 ? value / max : 0;
  if (fraction <= BAR_DANGER_AT) return 'danger';
  if (fraction <= BAR_WARN_AT) return 'warn';
  return 'ok';
}

/** At or above this fraction of capacity, a load bar (encumbrance) turns yellow. */
export const LOAD_WARN_AT = 0.8;

/**
 * Colour of a bar that fills up as things get worse (encumbrance): yellow
 * from 80% full, red only once it's over capacity (over-encumbered).
 */
export function loadTone(value: number, max: number): BarTone {
  if (value > max) return 'danger';
  return max > 0 && value / max >= LOAD_WARN_AT ? 'warn' : 'ok';
}
