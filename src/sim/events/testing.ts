import { TURNS_PER_DAY } from '../time';
import { eventsBetween, type ScheduledEvent } from './schedule';

const YEAR = 365 * TURNS_PER_DAY;
const years = new Map<string, ScheduledEvent[]>();

/**
 * Test helper: a seed's events for the whole year, rolled once and shared by
 * every test that asks (eventsBetween is pure and nothing may change the
 * arrays), since rolling a year is the slow part of the event tests.
 * Determinism tests should call eventsBetween directly instead.
 */
export function yearOf(seed: string): ScheduledEvent[] {
  let events = years.get(seed);
  if (!events) {
    events = eventsBetween(seed, 0, YEAR);
    years.set(seed, events);
  }
  return events;
}
