import { countItem } from '../humans';
import { TURNS_PER_DAY } from '../time';
import {
  balancedBot,
  conservativeBot,
  formatSummary,
  playRun,
  playStyle,
  recruiterBot,
  riskyBot,
  startOf,
  STYLE_IDS,
  STYLES,
  summarize,
  traderBot,
  type Bot,
  type RunResult,
  type StyleId,
} from '.';
import { newTally } from './telemetry';

const DAYS = 25;
/** Plays one run from scratch (the determinism test calls this, so it really runs twice). */
const runFresh = (seed: string, bot: Bot) => playRun(seed, bot, { maxTurns: DAYS * TURNS_PER_DAY });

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
    for (const bot of [balancedBot, riskyBot, conservativeBot, traderBot, recruiterBot]) {
      expect(runFresh('HARNESS-1', bot), bot.name).toEqual(run('HARNESS-1', bot));
    }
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
  it('is the floor of the band: loses at least as many runs as the balanced bot on the same seeds', () => {
    // Different play makes different worlds, so no single seed is guaranteed
    // to order the two; over a set of seeds the riskier style loses more.
    const seeds = Array.from({ length: 12 }, (_, i) => `HARNESS-${i}`);
    const losses = (bot: Bot) => seeds.filter((s) => run(s, bot).lost).length;
    expect(losses(riskyBot)).toBeGreaterThanOrEqual(losses(balancedBot));
  });
});

describe('conservativeBot', () => {
  it('survives week 1, never dies of thirst, and builds more than the basics', () => {
    const runs = Array.from({ length: 6 }, (_, i) => run(`HARNESS-${i}`, conservativeBot));
    expect(runs.filter((r) => r.lost && r.day <= 7).length).toBeLessThanOrEqual(1);
    for (const r of runs) expect(r.causes).not.toContain('Died of thirst');
    expect(Math.max(...runs.map((r) => r.weeks[0]?.facilities ?? 0))).toBeGreaterThan(1);
  });
});

describe('play styles', () => {
  // Each style is told apart by what it does with the systems, over the same seeds.
  const totals = (id: StyleId) => {
    const runs = Array.from({ length: 3 }, (_, i) =>
      playStyle(`HARNESS-${i}`, STYLES[id], { maxTurns: DAYS * TURNS_PER_DAY }),
    );
    const sum = (f: (r: RunResult) => number | undefined) =>
      runs.reduce((n, r) => n + (f(r) ?? 0), 0);
    return {
      away: sum((r) => r.systems.awayTurns) / sum((r) => r.systems.awayTurns + r.systems.homeTurns),
      trades: sum((r) => r.uses?.trade),
      crafts: sum((r) => r.uses?.craft),
      cars: sum((r) => r.uses?.cars),
      scouts: sum((r) => r.uses?.scout),
    };
  };

  it('play differently: each does what it is built around, and leaves out what it isn’t', () => {
    const by = Object.fromEntries(STYLE_IDS.map((id) => [id, totals(id)])) as Record<
      StyleId,
      ReturnType<typeof totals>
    >;
    // Raiders are out more than homebodies, and only homebodies walk everywhere on purpose.
    expect(by.risky.away).toBeGreaterThan(by.conservative.away);
    expect(by.conservative.cars).toBe(0);
    expect(by.risky.cars).toBeGreaterThan(0);
    // Only traders trade and craft.
    expect(by.trader.trades).toBeGreaterThan(0);
    expect(by.trader.crafts).toBeGreaterThan(0);
    for (const id of ['risky', 'balanced', 'conservative', 'recruiter'] as const) {
      expect(by[id].trades + by[id].crafts, id).toBe(0);
    }
    // Those who look before they go.
    expect(by.recruiter.scouts).toBeGreaterThan(0);
    expect(by.conservative.scouts).toBeGreaterThan(0);
    expect(by.risky.scouts + by.trader.scouts + by.balanced.scouts).toBe(0);
  }, 20_000); // whole runs of every style: slow on a CI machine

  it('counts what a run did with each system', () => {
    const { systems, uses, weeks } = playStyle('HARNESS-1', STYLES.trader, { maxTurns: 40 });
    expect(systems.homeTurns).toBeGreaterThan(systems.awayTurns);
    expect(systems.visits).toBeGreaterThan(0);
    expect(systems.drivenVisits).toBeLessThanOrEqual(systems.visits);
    expect(systems.bitesBeaten).toBeLessThanOrEqual(systems.bites);
    expect(systems.facilities.well?.level).toBe(1);
    expect(systems.startingTraits.length).toBeGreaterThan(0);
    expect(uses?.topUp).toBeGreaterThan(0);
    expect(weeks).toHaveLength(1);
  });

  it('can start a run with facilities already standing', () => {
    const { base } = startOf('HARNESS-1', { give: { clinic: 1, staticDefence: 2 } });
    expect(base.facilities).toEqual(expect.arrayContaining(['clinic', 'staticDefence']));
    expect(base.levels.staticDefence).toBe(2);
    expect(base.staticDefence).toBe(200);
  });

  it('can start a run with items in storage', () => {
    const fuel = (game: ReturnType<typeof startOf>) => countItem(game.baseInventory, 'gasCan');
    expect(fuel(startOf('HARNESS-1', { supply: { gasCan: 15 } }))).toBe(
      fuel(startOf('HARNESS-1')) + 15,
    );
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
    systems: newTally(startOf('HARNESS-1')),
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
