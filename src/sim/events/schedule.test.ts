import { EVENT_RULES, RAIDER_TYPES } from '@/content';
import { TURNS_PER_DAY } from '../time';
// The rules of the schedule itself; what each event does when it comes is in events.test.ts.
import { attackStrengthRange, eventsBetween, type ScheduledEvent } from './schedule';
import { yearOf } from './testing';

const PERIOD = EVENT_RULES.periodDays * TURNS_PER_DAY;
const SPACING = EVENT_RULES.spacingDays * TURNS_PER_DAY;
const STAY = EVENT_RULES.caravan.stayDays * TURNS_PER_DAY;
const SEEDS = Array.from({ length: 30 }, (_, i) => `SCHEDULE-${i}`);
const key = (e: ScheduledEvent) => JSON.stringify(e);

describe('eventsBetween', () => {
  it('returns nothing for an empty or negative range', () => {
    expect(eventsBetween('S', 10, 9)).toEqual([]);
    expect(eventsBetween('S', -50, -1)).toEqual([]);
  });

  it('includes both ends of the range', () => {
    for (const seed of SEEDS) {
      for (const e of eventsBetween(seed, 0, PERIOD * 3)) {
        expect(eventsBetween(seed, e.turn, e.turn)).toContainEqual(e);
      }
    }
  });

  it('gives the same events however the range is split up', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const whole = eventsBetween(seed, 0, PERIOD * 4).map(key);
      // Turn by turn, as runEvents asks.
      const turnByTurn: string[] = [];
      for (let t = 0; t <= PERIOD * 4; t++) turnByTurn.push(...eventsBetween(seed, t, t).map(key));
      expect(turnByTurn).toEqual(whole);
      // Odd-sized chunks that cross period and day boundaries.
      const chunks: string[] = [];
      for (let t = 0; t <= PERIOD * 4; t += 37) {
        chunks.push(...eventsBetween(seed, t, Math.min(t + 36, PERIOD * 4)).map(key));
      }
      expect(chunks).toEqual(whole);
    }
  });

  it('finds a siege’s later waves when asked only about their turn', () => {
    const later = SEEDS.flatMap((seed) =>
      yearOf(seed).flatMap((e) => ((e.wave?.number ?? 1) > 1 ? [{ seed, e }] : [])),
    );
    expect(later.length).toBeGreaterThan(0);
    for (const { seed, e } of later) expect(eventsBetween(seed, e.turn, e.turn)).toContainEqual(e);
  });

  it('starts from a negative turn without breaking', () => {
    expect(eventsBetween('S', -20, PERIOD)).toEqual(eventsBetween('S', 0, PERIOD));
  });

  it('is sorted by turn, with no two events on the same one, and none on turn 0', () => {
    for (const seed of SEEDS) {
      const turns = yearOf(seed).map((e) => e.turn);
      expect(turns).toEqual([...new Set(turns)].sort((a, b) => a - b));
      expect(turns[0]).toBeGreaterThan(0);
    }
  });

  it('differs between seeds', () => {
    const distinct = new Set(SEEDS.map((s) => JSON.stringify(yearOf(s))));
    expect(distinct.size).toBe(SEEDS.length);
  });

  it('gives each caravan a stay of exactly stayDays, and no strength', () => {
    for (const seed of SEEDS) {
      for (const c of yearOf(seed).filter((e) => e.kind === 'caravan')) {
        expect(c.leavesAtTurn).toBe(c.turn + STAY);
        expect(c.strength).toBeUndefined();
      }
    }
  });

  it('gives attacks a whole-number strength and no leaving turn', () => {
    for (const seed of SEEDS) {
      for (const e of yearOf(seed).filter((x) => x.kind !== 'caravan')) {
        expect(Number.isInteger(e.strength)).toBe(true);
        expect(e.leavesAtTurn).toBeUndefined();
      }
    }
  });

  it('has one caravan in every two-week period, one at a time', () => {
    for (const seed of SEEDS) {
      const caravans = yearOf(seed).filter((e) => e.kind === 'caravan');
      for (let p = 0; p < 26; p++) {
        expect(caravans.filter((e) => Math.floor(e.turn / PERIOD) === p)).toHaveLength(1);
      }
      // GameState holds one caravan, so one rolled to arrive while the
      // previous period's is still here must wait until that one leaves.
      caravans.slice(1).forEach((c, i) => {
        expect(c.turn).toBeGreaterThanOrEqual(caravans[i]?.leavesAtTurn ?? Infinity);
      });
    }
  });

  it('starts the horde cycle on day 8: none in week 1, then one in each two-week window', () => {
    const start = (EVENT_RULES.horde.startDay - 1) * TURNS_PER_DAY;
    for (const seed of SEEDS) {
      const hordes = yearOf(seed).filter((e) => e.kind === 'horde' && (e.wave?.number ?? 1) === 1);
      const windows = hordes.map((h) => Math.floor((h.turn - start) / PERIOD));
      expect(windows.slice(0, 25)).toEqual(Array.from({ length: 25 }, (_, i) => i));
    }
  });

  it('has at most one raid a day, and none in the first 14 days for any seed', () => {
    for (const seed of SEEDS) {
      const raids = yearOf(seed).filter((e) => e.kind === 'raid');
      const days = raids.map((r) => Math.floor(r.turn / TURNS_PER_DAY) + 1);
      expect(new Set(days).size).toBe(days.length);
      expect(Math.min(...days)).toBeGreaterThanOrEqual(EVENT_RULES.raid.startDay);
    }
  });

  it('rolls raids on about 10% of eligible days (loosely)', () => {
    let days = 0;
    let raids = 0;
    for (const seed of SEEDS) {
      raids += yearOf(seed).filter((e) => e.kind === 'raid').length;
      days += 365 - EVENT_RULES.raid.startDay + 1;
    }
    // Some raid days are dropped for being near a caravan or horde, so below 10%.
    expect(raids / days).toBeGreaterThan(0.02);
    expect(raids / days).toBeLessThanOrEqual(EVENT_RULES.raid.dailyChance + 0.02);
  });
});

describe('escalating attacks', () => {
  const week = 7 * TURNS_PER_DAY;
  it('grows a horde’s min and max by 100 every week from the start', () => {
    const { min, max } = EVENT_RULES.horde.strength;
    expect(attackStrengthRange('horde', 1)).toEqual({ min, max });
    expect(attackStrengthRange('horde', week - 1)).toEqual({ min, max });
    expect(attackStrengthRange('horde', week)).toEqual({ min: min + 100, max: max + 100 });
  });

  it('holds hordes back by `perWeek` more each week for `weeks` weeks, then gives it back', () => {
    const { min } = EVENT_RULES.horde.strength;
    const { perWeek, weeks, afterWeek } = EVENT_RULES.horde.breather;
    const ramp = EVENT_RULES.horde.ramp;
    const rampBy = (w: number) => Math.max(0, w - ramp.afterWeek) * ramp.perWeek;
    const held = (w: number) =>
      min + 100 * w + rampBy(w) - attackStrengthRange('horde', w * week).min;
    expect(held(afterWeek)).toBe(0);
    expect(held(afterWeek + 1)).toBe(perWeek);
    expect(held(afterWeek + weeks)).toBe(perWeek * weeks); // the deepest dip
    expect(held(afterWeek + weeks + 1)).toBe(perWeek * (weeks - 1));
  });

  it('climbs faster than the plain 100 a week once the ramp starts', () => {
    const { afterWeek, perWeek } = EVENT_RULES.horde.ramp;
    const { afterWeek: from, weeks, perWeek: dip } = EVENT_RULES.horde.breather;
    const w = from + 2 * weeks + 2; // past the breather
    const plain = 100 * w + EVENT_RULES.horde.strength.min;
    expect(attackStrengthRange('horde', w * week).min).toBe(plain + (w - afterWeek) * perWeek);
    expect(dip).toBeGreaterThan(0);
  });

  it('grows raids by 25 a week counted from when raids start', () => {
    const { min, max } = EVENT_RULES.raid.strength;
    const start = (EVENT_RULES.raid.startDay - 1) * TURNS_PER_DAY;
    expect(attackStrengthRange('raid', start)).toEqual({ min, max });
    expect(attackStrengthRange('raid', start + week)).toEqual({ min: min + 25, max: max + 25 });
    expect(attackStrengthRange('raid', start + 1.5 * week)).toEqual({
      min: min + 25,
      max: max + 25,
    });
  });

  it('adds 50 more a week to raids for every full week after week 4', () => {
    const { min, max } = EVENT_RULES.raid.strength;
    const start = (EVENT_RULES.raid.startDay - 1) * TURNS_PER_DAY;
    // Week 5 has begun (turn 4 weeks): two weeks of raid growth so far, no late bonus yet.
    expect(attackStrengthRange('raid', 4 * week)).toEqual({ min: min + 50, max: max + 50 });
    // One full week after week 4: 3 weeks of raid growth + 1 late week.
    expect(attackStrengthRange('raid', 5 * week)).toEqual({
      min: min + 75 + 50,
      max: max + 75 + 50,
    });
    expect(attackStrengthRange('raid', start + 4 * week)).toEqual({
      min: min + 100 + 100,
      max: max + 100 + 100,
    });
  });

  it('is applied to scheduled attacks without moving them', () => {
    for (const seed of SEEDS) {
      for (const e of yearOf(seed)) {
        if (e.kind === 'caravan' || e.wave) continue; // a siege's waves split a stronger total
        const range = attackStrengthRange(e.kind, e.turn);
        const k = e.raiders ? RAIDER_TYPES[e.raiders].strength : 1;
        expect(e.strength).toBeGreaterThanOrEqual(Math.round(range.min * k));
        expect(e.strength).toBeLessThanOrEqual(Math.round(range.max * k));
      }
    }
  });
});

describe('spacing', () => {
  const raids = (seed: string) => yearOf(seed).filter((e) => e.kind === 'raid');

  it('keeps raids at least 3 days apart', () => {
    const gap = EVENT_RULES.raid.minGapDays * TURNS_PER_DAY;
    let count = 0;
    for (const seed of SEEDS) {
      const r = raids(seed);
      count += r.length;
      for (let i = 1; i < r.length; i++) {
        expect(
          (r[i] as ScheduledEvent).turn - (r[i - 1] as ScheduledEvent).turn,
        ).toBeGreaterThanOrEqual(gap);
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  it('keeps hordes and raids at least a day clear of a caravan’s stay, and raids of hordes', () => {
    for (const seed of SEEDS) {
      const events = yearOf(seed);
      const caravans = events.filter((e) => e.kind === 'caravan');
      const hordes = events.filter((e) => e.kind === 'horde');
      for (const attack of events) {
        // A siege's later waves follow its first; only the first is placed clear of a caravan.
        if (attack.kind === 'caravan' || (attack.wave?.number ?? 1) > 1) continue;
        const clearOf = (e: ScheduledEvent) =>
          attack.turn < e.turn - SPACING || attack.turn > (e.leavesAtTurn ?? e.turn) + SPACING;
        expect(caravans.every(clearOf), `${seed}: turn ${attack.turn}`).toBe(true);
        if (attack.kind === 'raid') {
          expect(hordes.every(clearOf), `${seed}: turn ${attack.turn}`).toBe(true);
        }
      }
    }
  });
});
