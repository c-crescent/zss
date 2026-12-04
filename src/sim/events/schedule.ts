import {
  EVENT_RULES,
  HORDE_TRAIT_RULES,
  RAIDER_TYPES,
  RAIDER_TYPE_IDS,
  type EventKindId,
  type HordeTraitId,
  type RaiderTypeId,
} from '@/content';
import { rollHordeTraits } from '../encounters/horde';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';

/**
 * When base events happen. Nothing is stored: the schedule is rolled from
 * the seed, so it never drifts and a seed always has the same events.
 *
 *   - Caravans: one in every period (EVENT_RULES.periodDays), arriving at a
 *     random turn and staying `caravan.stayDays`.
 *   - Horde attacks: one in every period, at a random turn at least
 *     `spacingDays` clear of any caravan's stay. Their periods start on
 *     `horde.startDay` (the beginning of week 2), a week behind the
 *     caravans', so the first horde arrives in days 8–21.
 *   - Raids: from `raid.startDay`, each day has `raid.dailyChance` of one,
 *     at a random time of day, by a random type of raiders (RAIDER_TYPES;
 *     its strength is the baseline times the type's), unless it's within `spacingDays` of a
 *     caravan's stay or a horde attack, or within `raid.minGapDays` of an
 *     earlier raid (the earlier one stays; a raid that was itself dropped
 *     doesn't count).
 *
 * Attacks escalate: a horde's strength range grows by
 * `horde.growthPerWeek` for every full week since the run began, a raid's by
 * `raid.growthPerWeek` for every full week since raids started, plus
 * `raid.lateGrowthPerWeek` for every full week after week 4
 * (`attackStrengthRange`). Growth only moves the range, not the random draw,
 * so it never changes when anything happens.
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
  /** Horde attacks: what sets this horde apart (HORDE_TRAITS). Missing for none, and for raids. */
  traits?: HordeTraitId[];
  /** Raids: who is behind it (RAIDER_TYPES), which scales its strength and says what else it does. */
  raiders?: RaiderTypeId;
  /** A siege comes in waves, a turn apart: which one this is (from 1) and how many there are. */
  wave?: { number: number; of: number };
}

const PERIOD = EVENT_RULES.periodDays * TURNS_PER_DAY;
const SPACING = EVENT_RULES.spacingDays * TURNS_PER_DAY;
const WEEK = DAYS_PER_WEEK * TURNS_PER_DAY;
/** The first turn of the horde cycle (turn 0 is the start of day 1). */
const HORDE_START = (EVENT_RULES.horde.startDay - 1) * TURNS_PER_DAY;
const STAY = EVENT_RULES.caravan.stayDays * TURNS_PER_DAY;

/** The strength range of a horde attack or raid arriving at `turn`, after weekly growth. */
export function attackStrengthRange(
  kind: 'horde' | 'raid',
  turn: number,
): { min: number; max: number } {
  const rules = EVENT_RULES[kind];
  const since = kind === 'raid' ? (EVENT_RULES.raid.startDay - 1) * TURNS_PER_DAY : 0;
  let bonus = Math.max(0, Math.floor((turn - since) / WEEK)) * rules.growthPerWeek;
  if (kind === 'horde') {
    const { afterWeek, weeks, perWeek } = EVENT_RULES.horde.breather;
    const w = Math.floor(turn / WEEK) - afterWeek;
    const held = Math.min(Math.max(w, 0), weeks) - Math.min(Math.max(w - weeks, 0), weeks);
    bonus -= held * perWeek;
    const ramp = EVENT_RULES.horde.ramp;
    bonus += Math.max(0, Math.floor(turn / WEEK) - ramp.afterWeek) * ramp.perWeek;
  }
  if (kind === 'raid') {
    const { lateAfterWeek, lateGrowthPerWeek } = EVENT_RULES.raid;
    bonus += Math.max(0, Math.floor(turn / WEEK) - lateAfterWeek) * lateGrowthPerWeek;
  }
  return { min: rules.strength.min + bonus, max: rules.strength.max + bonus };
}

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

/** The horde cycle's period (0-based) that `turn` falls in; negative before it starts. */
const hordePeriodOf = (turn: number) => Math.floor((turn - HORDE_START) / PERIOD);

/** The horde attack of a horde period (they start at `horde.startDay`): a random turn clear of caravans. */
function hordeOf(seed: string, period: number): ScheduledEvent | null {
  const rng = periodRng(seed, period);
  rng.int(0, PERIOD - 1); // the caravan's draw (see rolledCaravanTurn)
  const start = HORDE_START + period * PERIOD;
  const options = Array.from({ length: PERIOD }, (_, i) => start + i).filter(
    (t) => t > 0 && !nearCaravan(seed, t),
  );
  if (options.length === 0) return null;
  const turn = rng.pick(options);
  const { min, max } = attackStrengthRange('horde', turn);
  const strength = rng.int(min, max);
  // Traits come from their own stream, so the turn and strength above are as they were.
  const traits = rollHordeTraits(
    createRng(deriveSeed(seed, `${STREAMS.hordeTraits}/base/turn${turn}`)),
    HORDE_TRAIT_RULES.chance.base,
    true,
  );
  return { kind: 'horde', turn, strength, ...(traits.length > 0 ? { traits } : {}) };
}

/**
 * A horde attack as it reaches the base: a siege is two or three waves, one
 * turn apart, that together are a little stronger than a single attack
 * (HORDE_TRAIT_RULES.siege); anything else is one attack.
 */
function wavesOf(seed: string, horde: ScheduledEvent): ScheduledEvent[] {
  if (!horde.traits?.includes('siege')) return [horde];
  const { waves, totalMultiplier } = HORDE_TRAIT_RULES.siege;
  const rng = createRng(deriveSeed(seed, `${STREAMS.hordeTraits}/siege/turn${horde.turn}`));
  const count = rng.int(waves.min, waves.max);
  const total = Math.round((horde.strength ?? 0) * totalMultiplier);
  return Array.from({ length: count }, (_, i) => ({
    ...horde,
    turn: horde.turn + i,
    strength: Math.floor(total / count) + (i === count - 1 ? total % count : 0),
    wave: { number: i + 1, of: count },
  }));
}

/** Whether `turn` is within the spacing of a horde attack. */
function nearHorde(seed: string, turn: number): boolean {
  const period = hordePeriodOf(turn);
  for (const p of [period - 1, period, period + 1]) {
    if (p < 0) continue;
    const h = hordeOf(seed, p);
    // A siege runs on for a few turns, and the raid keeps its distance from all of it.
    const span = h?.traits?.includes('siege') ? HORDE_TRAIT_RULES.siege.waves.max - 1 : 0;
    if (h && turn >= h.turn - SPACING && turn <= h.turn + span + SPACING) return true;
  }
  return false;
}

/** A day's raid as rolled and cleared of caravans and hordes, before the gap between raids is applied. */
function candidateRaidOn(seed: string, day: number): ScheduledEvent | null {
  if (day < EVENT_RULES.raid.startDay) return null;
  const rng = createRng(deriveSeed(seed, `${STREAMS.events}/raid/day${day}`));
  if (!rng.chance(EVENT_RULES.raid.dailyChance)) return null;
  const turn = (day - 1) * TURNS_PER_DAY + rng.int(0, TURNS_PER_DAY - 1);
  const { min, max } = attackStrengthRange('raid', turn);
  const baseline = rng.int(min, max);
  if (nearCaravan(seed, turn) || nearHorde(seed, turn)) return null;
  // The type has its own stream, so the day, turn and baseline above are as they were.
  const raiders = createRng(deriveSeed(seed, `${STREAMS.raiders}/turn${turn}`)).pickWeighted(
    RAIDER_TYPE_IDS,
    (id) => RAIDER_TYPES[id].weight,
  );
  const strength = Math.round(baseline * RAIDER_TYPES[raiders].strength);
  return { kind: 'raid', turn, strength, raiders };
}

/**
 * The raid on a day (1-based), if there is one: the candidate, unless a raid
 * on one of the days before it is less than `raid.minGapDays` earlier.
 * (Only days with a candidate look back, so the recursion stays short.)
 */
function raidOn(seed: string, day: number): ScheduledEvent | null {
  const raid = candidateRaidOn(seed, day);
  if (!raid) return null;
  const gap = EVENT_RULES.raid.minGapDays * TURNS_PER_DAY;
  for (
    let d = Math.max(EVENT_RULES.raid.startDay, day - EVENT_RULES.raid.minGapDays);
    d < day;
    d++
  ) {
    const earlier = raidOn(seed, d);
    if (earlier && raid.turn - earlier.turn < gap) return null;
  }
  return raid;
}

/** Every event arriving from turn `from` to turn `to` (inclusive), in order. */
export function eventsBetween(seed: string, from: number, to: number): ScheduledEvent[] {
  const events: ScheduledEvent[] = [];
  for (let p = Math.floor(from / PERIOD); p <= Math.floor(to / PERIOD); p++) {
    if (p < 0) continue;
    events.push(caravanOf(seed, p));
  }
  // A siege's later waves can land in the next period's first turns, so look back a little.
  for (let p = Math.max(0, hordePeriodOf(from - 2)); p <= hordePeriodOf(to); p++) {
    const horde = hordeOf(seed, p);
    if (horde) events.push(...wavesOf(seed, horde));
  }
  const firstDay = Math.floor(from / TURNS_PER_DAY) + 1;
  const lastDay = Math.floor(to / TURNS_PER_DAY) + 1;
  for (let d = firstDay; d <= lastDay; d++) {
    const raid = raidOn(seed, d);
    if (raid) events.push(raid);
  }
  return events.filter((e) => e.turn >= from && e.turn <= to).sort((a, b) => a.turn - b.turn);
}

/** Whether a horde attack or raid hits the base at `turn`. */
export function attackAt(seed: string, turn: number): boolean {
  return eventsBetween(seed, turn, turn).some((e) => e.kind === 'horde' || e.kind === 'raid');
}
