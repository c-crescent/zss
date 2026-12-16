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
/** Plays one run from scratch (determinism tests call this, so they really run twice). */
const runFresh = (seed: string, bot: Bot = balancedBot) =>
  playRun(seed, bot, { maxTurns: DAYS * TURNS_PER_DAY });

// Runs are deterministic and by far the slowest thing here, and the tests below
// keep asking for the same seeds: play each (bot, seed) once for the whole file.
const cache = new Map<string, RunResult>();
const run = (seed: string, bot: Bot = balancedBot): RunResult => {
  const key = `${bot.name}/${seed}`;
  let result = cache.get(key);
  if (!result) {
    result = runFresh(seed, bot);
    cache.set(key, result);
  }
  return result;
};

describe('playRun', () => {
  it('is repeatable: the same seed and bot give the same run', () => {
    expect(runFresh('HARNESS-1')).toEqual(runFresh('HARNESS-1'));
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

  it('records every attack on the base, with its strength and the defence that met it', () => {
    // Hordes start on day 8, so a 25-day run has attacks unless it ends first.
    for (const seed of ['HARNESS-1', 'HARNESS-2', 'HARNESS-3', 'HARNESS-4']) {
      const r = run(seed);
      for (const a of r.attacks) {
        expect(a.turn).toBeGreaterThan(0);
        expect(a.turn).toBeLessThanOrEqual(r.turns);
        expect(['horde', 'raid']).toContain(a.kind);
        expect(a.strength).toBeGreaterThan(0);
        expect(a.wall).toBeGreaterThanOrEqual(0);
        expect(a.fight).toBeGreaterThanOrEqual(0);
        expect(a.defenders).toBeGreaterThanOrEqual(0);
      }
      const fell = r.attacks.filter((a) => a.fell);
      const fellCause = r.cause?.endsWith('when the base fell') ?? false;
      if (fellCause) {
        expect(fell).toHaveLength(1);
        expect(r.attacks.at(-1)?.fell).toBe(true);
      } else {
        expect(fell).toEqual([]);
      }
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
    expect(runFresh('HARNESS-1', riskyBot)).toEqual(runFresh('HARNESS-1', riskyBot));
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
    expect(runFresh('HARNESS-1', conservativeBot)).toEqual(runFresh('HARNESS-1', conservativeBot));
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
    won: day >= 50,
    turns: day * TURNS_PER_DAY,
    day,
    cause,
    causes: cause ? [cause] : [],
    weeks: [{ survivors: lost ? 0 : 3, staticDefence: 0, staticDefenceMax: 0, facilities: 0 }],
    attacks: [],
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
    expect(s.wonPercent).toBe(25);
    expect(s.causes[0]).toEqual({ cause: 'Starved', percent: 50 });
    expect(s.medianDay).toBe(30);
  });

  it('splits the base falls by attacker, and never for a standing base', () => {
    const hordeFell = summarize([
      {
        ...result(30, true, 'Consumed when the base fell'),
        attacks: [
          { turn: 116, kind: 'horde', strength: 200, wall: 0, fight: 0, defenders: 2, fell: true },
        ],
      },
      result(40, false, null),
    ]);
    expect(hordeFell.baseFalls).toEqual({ horde: 50, raid: 0, undefended: 0, never: 50 });

    const raidFell = summarize([
      {
        ...result(30, true, 'Killed when the base fell'),
        attacks: [
          { turn: 116, kind: 'raid', strength: 90, wall: 0, fight: 0, defenders: 0, fell: true },
        ],
      },
      result(40, false, null),
    ]);
    expect(raidFell.baseFalls).toEqual({ horde: 0, raid: 50, undefended: 50, never: 50 });
  });

  it('averages each week’s attack strength against the capacity that met it', () => {
    const s = summarize([
      {
        ...result(40, true, 'Consumed when the base fell'),
        attacks: [
          {
            turn: 30,
            kind: 'horde',
            strength: 100,
            wall: 20,
            fight: 30,
            defenders: 2,
            fell: false,
          },
          { turn: 40, kind: 'horde', strength: 140, wall: 10, fight: 20, defenders: 2, fell: true },
        ],
      },
      {
        ...result(40, false, null),
        attacks: [
          {
            turn: 30,
            kind: 'horde',
            strength: 120,
            wall: 30,
            fight: 50,
            defenders: 3,
            fell: false,
          },
        ],
      },
    ]);
    // Turn 30 is week 2 (28 turns a week), turn 40 week 2 as well.
    expect(s.defenceByWeek).toEqual([
      { week: 2, attacks: 3, avgStrength: 120, avgCapacity: (50 + 30 + 80) / 3 },
    ]);
    expect(formatSummary(s)).toContain('Week  Attacks  Strength  Capacity');
    expect(formatSummary(s)).toContain('Base fell to: horde 50.0%, raid 0.0%');
  });

  it('formats a readable report', () => {
    const text = formatSummary(summarize(results));
    expect(text).toContain('Bot "test", 4 runs');
    expect(text).toContain('Median day lost');
    expect(text).toContain('Won (alive at dawn on day 50): 25.0%');
  });
});
