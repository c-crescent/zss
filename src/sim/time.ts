/**
 * The game clock. A day is split into four time slots; each turn is one slot.
 * Seven days make a week.
 *
 * GameState stores only `turnsElapsed`, the single source of truth. Day and
 * slot are always derived from it, so they can never get out of sync.
 */

export const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

export const TURNS_PER_DAY = TIME_SLOTS.length;

export const DAYS_PER_WEEK = 7;

/** In-game hours one turn represents. The UI shows time in hours, the data in turns. */
export const HOURS_PER_TURN = 24 / TURNS_PER_DAY;

export interface Clock {
  /** Day number, starting at 1. */
  day: number;
  slot: TimeSlot;
  /** Position of the slot within the day, 0 (morning) to 3 (night). */
  slotIndex: number;
  /** Week number, starting at 1 (days 1–7 are week 1). */
  week: number;
  /** Day within the week, 1–7. */
  dayOfWeek: number;
}

export function getClock(turnsElapsed: number): Clock {
  const slotIndex = turnsElapsed % TURNS_PER_DAY;
  const day = Math.floor(turnsElapsed / TURNS_PER_DAY) + 1;
  return {
    day,
    slot: TIME_SLOTS[slotIndex] as TimeSlot,
    slotIndex,
    week: Math.floor((day - 1) / DAYS_PER_WEEK) + 1,
    dayOfWeek: ((day - 1) % DAYS_PER_WEEK) + 1,
  };
}

/** Daytime: the morning and afternoon slots (evening is dusk; night is night). */
export function isDaytime(turnsElapsed: number): boolean {
  const { slot } = getClock(turnsElapsed);
  return slot === 'morning' || slot === 'afternoon';
}
