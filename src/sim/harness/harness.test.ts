import { TURNS_PER_DAY } from '../time';
import {
  balancedBot,
  conservativeBot,
  formatSummary,
  playRun,
  riskyBot,
  summarize,
  type Bot,
  type RunResult,
} from '.';

const DAYS = 25;
const run = (seed: string, bot: Bot = balancedBot) =>
  playRun(seed, bot, { maxTurns: DAYS * TURNS_PER_DAY });

describe('playRun', () => {
  it('is repeatable: the same seed and bot give the same run', () => {
    expect(run('HARNESS-1')).toEqual(run('HARNESS-1'));
  });

  it('stops at the turn cap, or earlier when everyone is lost, and says why', () => {
    for (const seed of ['HARNESS-1', 'HARNESS-2', 'HARNESS-3']) {
      const r = run(seed);
      expect(r.turns).toBeLessThanOrEqual(DAYS * TURNS_PER_DAY);
      expect(r.lost).toBe(r.cause !== null);
      if (!r.lost) expect(r.turns).toBe(DAYS * TURNS_PER_DAY);
      expect(r.weeks.length).toBe(Math.floor(r.turns / (7 * TURNS_PER_DAY)));
    }
  });
});

describe('balancedBot', () => {
  it('keeps a group alive through the first week most of the time', () => {
    const lostEarly = Array.from({ length: 12 }, (_, i) => run(`HARNESS-${i}`)).filter(
      (r) => r.lost && r.day <= 7,
    );
    expect(lostEarly.length).toBeLessThanOrEqual(2);
  });

  it('builds something and survivors are fed (not dying of thirst in week 1)', () => {
    const r = run('HARNESS-4');
    expect(r.causes).not.toContain('Died of thirst');
    expect(r.weeks[0]?.facilities ?? 0).toBeGreaterThan(0);
  });
});

describe('riskyBot', () => {
  it('is repeatable', () => {
    expect(run('HARNESS-1', riskyBot)).toEqual(run('HARNESS-1', riskyBot));
  });

  it('is the floor of the band: loses at least as many runs as the balanced bot on the same seeds', () => {
    // Different play makes different worlds, so no single seed is guaranteed
    // to order the two; over a set of seeds the riskier style loses more.
    const seeds = Array.from({ length: 15 }, (_, i) => `HARNESS-${i}`);
    const losses = (bot: Bot) => seeds.filter((s) => run(s, bot).lost).length;
    expect(losses(riskyBot)).toBeGreaterThanOrEqual(losses(balancedBot));
  });
});

describe('conservativeBot', () => {
  it('is repeatable', () => {
    expect(run('HARNESS-1', conservativeBot)).toEqual(run('HARNESS-1', conservativeBot));
  });

  it('survives week 1, never dies of thirst, and builds more than the basics', () => {
    const runs = Array.from({ length: 6 }, (_, i) => run(`HARNESS-${i}`, conservativeBot));
    expect(runs.filter((r) => r.lost && r.day <= 7).length).toBeLessThanOrEqual(1);
    for (const r of runs) expect(r.causes).not.toContain('Died of thirst');
    expect(Math.max(...runs.map((r) => r.weeks[0]?.facilities ?? 0))).toBeGreaterThan(1);
  });
});

describe('summarize', () => {
  const result = (day: number, lost: boolean, cause: string | null): RunResult => ({
    seed: `S${day}`,
    bot: 'test',
    lost,
    turns: day * TURNS_PER_DAY,
    day,
    cause,
    causes: cause ? [cause] : [],
    weeks: [{ survivors: lost ? 0 : 3, staticDefence: 0, staticDefenceMax: 0, facilities: 0 }],
  });
  const results = [
    result(10, true, 'Starved'),
    result(20, true, 'Starved'),
    result(30, true, 'Consumed when the base fell'),
    result(70, false, null),
  ];

  it('reads the share lost by each day, cumulative', () => {
    const lostBy = Object.fromEntries(summarize(results).lostBy.map((r) => [r.day, r.percent]));
    expect(lostBy[7]).toBe(0);
    expect(lostBy[14]).toBe(25);
    expect(lostBy[21]).toBe(50);
    expect(lostBy[35]).toBe(75);
    expect(lostBy[70]).toBe(75); // the survivor is not "lost"
  });

  it('marks a target ok only within its tolerance', () => {
    const at14 = summarize(results).lostBy.find((r) => r.day === 14);
    expect(at14?.target?.lost).toBe(10);
    expect(at14?.ok).toBe(false); // 25% against 10% ± 3
  });

  it('counts the median day, survivors and causes', () => {
    const s = summarize(results);
    expect(s.runs).toBe(4);
    expect(s.survivedPercent).toBe(25);
    expect(s.causes[0]).toEqual({ cause: 'Starved', percent: 50 });
    expect(s.medianDay).toBe(30);
  });

  it('formats a readable report', () => {
    const text = formatSummary(summarize(results));
    expect(text).toContain('Bot "test", 4 runs');
    expect(text).toContain('Median day lost');
  });
});
