import { EVENT_RULES, type EventKindId } from '@/content';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import { TURNS_PER_DAY } from '../time';

/**
 * When base events happen. Nothing is stored: the schedule is rolled from
 * the seed, so it never drifts and a seed always has the same events.
 *
 *   - Caravans: one in every period (EVENT_RULES.periodDays), arriving at a
 *     random turn and staying `caravan.stayDays`.
 *   - Horde attacks: one in every period, at a random turn at least
 *     `spacingDays` clear of any caravan's stay.
 *   - Raids: from `raid.startDay`, each day has `raid.dailyChance` of one,
 *     at a random time of day, unless it's within `spacingDays` of a
 *     caravan's stay or a horde attack.
 *
 * Each period and each raid day has its own random stream, so the events of
 * one never shift another's.
 */

export interface ScheduledEvent {
  kind: EventKindId;
  /** GameState.turnsElapsed it arrives at (the start of that turn). */
  turn: number;
  /** Horde attacks and raids: how much fortification they take. */
  strength?: number;
  /** Caravans: the turn it leaves. */
  leavesAtTurn?: number;
}

const PERIOD = EVENT_RULES.periodDays * TURNS_PER_DAY;
const SPACING = EVENT_RULES.spacingDays * TURNS_PER_DAY;
const STAY = EVENT_RULES.caravan.stayDays * TURNS_PER_DAY;

const periodRng = (seed: string, period: number) =>
  createRng(deriveSeed(seed, `${STREAMS.events}/block${period}`));

/** A period's caravan turn as rolled (its first draw). Never on turn 0: the run has only just begun. */
function rolledCaravanTurn(seed: string, period: number): number {
  const rng = periodRng(seed, period);
  return period * PERIOD + rng.int(period === 0 ? 1 : 0, PERIOD - 1);
}

/**
 * The caravan of a period. GameState holds one caravan at a time, so one
 * rolled to arrive while the previous period's is still staying waits until
 * that one leaves. Only the rolled previous turn matters: a delayed caravan
 * arrives early in its period, so it never runs into the next one.
 */
function caravanOf(seed: string, period: number): ScheduledEvent {
  let turn = rolledCaravanTurn(seed, period);
  if (period > 0) turn = Math.max(turn, rolledCaravanTurn(seed, period - 1) + STAY);
  return { kind: 'caravan', turn, leavesAtTurn: turn + STAY };
}

/** Whether `turn` is within the spacing of a caravan's stay. */
function nearCaravan(seed: string, turn: number): boolean {
  const period = Math.floor(turn / PERIOD);
  for (const p of [period - 1, period, period + 1]) {
    if (p < 0) continue;
    const c = caravanOf(seed, p);
    if (turn >= c.turn - SPACING && turn <= (c.leavesAtTurn ?? c.turn) + SPACING) return true;
  }
  return false;
}

/** The horde attack of a period: a random turn clear of caravans. */
function hordeOf(seed: string, period: number): ScheduledEvent | null {
  const rng = periodRng(seed, period);
  rng.int(0, PERIOD - 1); // the caravan's draw (see rolledCaravanTurn)
  const start = period * PERIOD;
  const options = Array.from({ length: PERIOD }, (_, i) => start + i).filter(
    (t) => t > 0 && !nearCaravan(seed, t),
  );
  if (options.length === 0) return null;
  const turn = rng.pick(options);
  const { min, max } = EVENT_RULES.horde.strength;
  return { kind: 'horde', turn, strength: rng.int(min, max) };
}

/** Whether `turn` is within the spacing of a horde attack. */
function nearHorde(seed: string, turn: number): boolean {
  const period = Math.floor(turn / PERIOD);
  for (const p of [period - 1, period, period + 1]) {
    if (p < 0) continue;
    const h = hordeOf(seed, p);
    if (h && Math.abs(turn - h.turn) <= SPACING) return true;
  }
  return false;
}

/** The raid on a day (1-based), if there is one. */
function raidOn(seed: string, day: number): ScheduledEvent | null {
  if (day < EVENT_RULES.raid.startDay) return null;
  const rng = createRng(deriveSeed(seed, `${STREAMS.events}/raid/day${day}`));
  if (!rng.chance(EVENT_RULES.raid.dailyChance)) return null;
  const turn = (day - 1) * TURNS_PER_DAY + rng.int(0, TURNS_PER_DAY - 1);
  const { min, max } = EVENT_RULES.raid.strength;
  const strength = rng.int(min, max);
  if (nearCaravan(seed, turn) || nearHorde(seed, turn)) return null;
  return { kind: 'raid', turn, strength };
}

/** Every event arriving from turn `from` to turn `to` (inclusive), in order. */
export function eventsBetween(seed: string, from: number, to: number): ScheduledEvent[] {
  const events: ScheduledEvent[] = [];
  for (let p = Math.floor(from / PERIOD); p <= Math.floor(to / PERIOD); p++) {
    if (p < 0) continue;
    events.push(caravanOf(seed, p));
    const horde = hordeOf(seed, p);
    if (horde) events.push(horde);
  }
  const firstDay = Math.floor(from / TURNS_PER_DAY) + 1;
  const lastDay = Math.floor(to / TURNS_PER_DAY) + 1;
  for (let d = firstDay; d <= lastDay; d++) {
    const raid = raidOn(seed, d);
    if (raid) events.push(raid);
  }
  return events.filter((e) => e.turn >= from && e.turn <= to).sort((a, b) => a.turn - b.turn);
}
