import { EVENT_RULES } from '@/content';
import { fightScore } from '../encounters';
import { addItem, countItem } from '../humans';
import { humansAtBase } from '../transfer';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { caravanStock, upcomingEvents } from './run';
import { attackStrengthRange, eventsBetween, type ScheduledEvent } from './schedule';
import { canTrade, trade } from './trade';

const PERIOD = EVENT_RULES.periodDays * TURNS_PER_DAY;
const SPACING = EVENT_RULES.spacingDays * TURNS_PER_DAY;
const SEEDS = Array.from({ length: 40 }, (_, i) => `EVENTS-${i}`);
/** A year of events for a seed. */
const year = (seed: string) => eventsBetween(seed, 0, 365 * TURNS_PER_DAY);
const first = (seed: string, kind: ScheduledEvent['kind']) => {
  const e = year(seed).find((x) => x.kind === kind);
  if (!e) throw new Error(`no ${kind}`);
  return e;
};

/** A new game just before `turn` (the next resolveTurn arrives at it), with these walls. */
function justBefore(seed: string, turn: number, fortification = 0): GameState {
  const game = newGame(seed);
  return { ...game, turnsElapsed: turn - 1, base: { ...game.base, fortification } };
}

describe('event schedule', () => {
  it('is the same for the same seed', () => {
    expect(year('SAME')).toEqual(year('SAME'));
  });

  it('has one caravan and one horde attack in every two-week period', () => {
    for (const seed of SEEDS) {
      for (let p = 0; p < 20; p++) {
        const inPeriod = eventsBetween(seed, p * PERIOD, (p + 1) * PERIOD - 1);
        expect(inPeriod.filter((e) => e.kind === 'caravan')).toHaveLength(1);
        expect(inPeriod.filter((e) => e.kind === 'horde')).toHaveLength(1);
      }
    }
  });

  it('keeps horde attacks and raids at least a day clear of a caravan’s stay and of each other', () => {
    for (const seed of SEEDS) {
      const events = year(seed);
      const caravans = events.filter((e) => e.kind === 'caravan');
      const hordes = events.filter((e) => e.kind === 'horde');
      for (const attack of events.filter((e) => e.kind !== 'caravan')) {
        for (const c of caravans) {
          const clear =
            attack.turn < c.turn - SPACING || attack.turn > (c.leavesAtTurn ?? c.turn) + SPACING;
          expect(clear).toBe(true);
        }
        if (attack.kind === 'raid') {
          for (const h of hordes) expect(Math.abs(attack.turn - h.turn)).toBeGreaterThan(SPACING);
        }
      }
    }
  });

  it('has no raids before day 15, then some on random days', () => {
    let raids = 0;
    for (const seed of SEEDS) {
      for (const r of year(seed).filter((e) => e.kind === 'raid')) {
        raids++;
        expect(Math.floor(r.turn / TURNS_PER_DAY) + 1).toBeGreaterThanOrEqual(
          EVENT_RULES.raid.startDay,
        );
      }
    }
    expect(raids).toBeGreaterThan(0);
  });

  it('rolls strengths within range, and never starts an event on turn 0', () => {
    for (const seed of SEEDS) {
      for (const e of year(seed)) {
        expect(e.turn).toBeGreaterThan(0);
        if (e.kind === 'caravan') continue;
        const { min, max } = attackStrengthRange(e.kind, e.turn);
        expect(e.strength).toBeGreaterThanOrEqual(min);
        expect(e.strength).toBeLessThanOrEqual(max);
      }
    }
  });
});

describe('caravans', () => {
  it('arrive with 5 to 10 different goods and leave after 3 days', () => {
    const c = first('CARAVAN', 'caravan');
    let game = resolveTurn(justBefore('CARAVAN', c.turn, 10_000));
    expect(game.caravan?.leavesAtTurn).toBe(c.turn + 3 * TURNS_PER_DAY);
    const stock = game.caravan?.stock ?? [];
    const kinds = new Set(stock.map((s) => s.item)).size;
    expect(kinds).toBeGreaterThanOrEqual(EVENT_RULES.caravan.stock.min);
    expect(kinds).toBeLessThanOrEqual(EVENT_RULES.caravan.stock.max);
    expect(game.log.some((e) => /caravan has arrived/.test(e.message))).toBe(true);
    for (let i = 0; i < 3 * TURNS_PER_DAY; i++) game = resolveTurn(game);
    expect(game.caravan).toBeNull();
  });
});

describe('horde attacks and raids', () => {
  /** Puts everyone but `home` on a visit (set directly), so only `home` defend the base. */
  const onlyHome = (game: GameState, home: string[]): GameState => ({
    ...game,
    missions: [
      {
        id: 'm-away',
        kind: 'visit' as const,
        locationId: game.locations[0]?.id ?? '',
        humanIds: game.humans.map((h) => h.id).filter((id) => !home.includes(id)),
        startedAtTurn: game.turnsElapsed,
      },
    ].filter((m) => m.humanIds.length > 0),
  });
  /** Gives `ids` a fresh crowbar each (equipped), and nothing else. */
  const crowbars = (game: GameState, ids: string[]): GameState => ({
    ...game,
    humans: game.humans.map((h) =>
      ids.includes(h.id)
        ? {
            ...h,
            inventory: [
              { item: 'crowbar' as const, quantity: 1, durability: 100, equipped: true as const },
            ],
          }
        : h,
    ),
  });
  const defence = (game: GameState) =>
    humansAtBase(game).reduce((sum, h) => sum + fightScore(h).result, 0);
  const durabilities = (game: GameState, ids: string[]) =>
    ids.map((id) => game.humans.find((h) => h.id === id)?.inventory[0]?.durability);

  it('hit the base’s own fortification first, and that loss stays', () => {
    const h = first('ATTACK', 'horde');
    const before = crowbars(justBefore('ATTACK', h.turn, 1000), ['h1', 'h2', 'h3']);
    const game = resolveTurn(before);
    expect(game.base.fortification).toBe(1000 - (h.strength ?? 0));
    expect(durabilities(game, ['h1', 'h2', 'h3'])).toEqual([100, 100, 100]);
  });

  it('then the defenders’ fight scores take the rest, without lasting harm', () => {
    const h = first('ATTACK', 'horde');
    // Walls just short of the attack: the defenders cover the last few points.
    const before = crowbars(justBefore('ATTACK', h.turn, (h.strength ?? 0) - 5), ['h1']);
    const game = resolveTurn(onlyHome(before, ['h1']));
    expect(game.base.fortification).toBe(0);
    expect(durabilities(game, ['h1'])).toEqual([100]);
    expect(game.humans).toHaveLength(3);
  });

  it('then wear the defenders’ weapons, spread evenly', () => {
    // Find a seed where two crowbar-armed defenders leave at least 6 to spare.
    for (let i = 0; i < 50; i++) {
      const seed = `WEAR-${i}`;
      const h = first(seed, 'horde');
      const base = onlyHome(crowbars(justBefore(seed, h.turn, 0), ['h1', 'h2']), ['h1', 'h2']);
      const spare = (h.strength ?? 0) - defence(base);
      if (spare < 6) continue;
      const game = resolveTurn({ ...base, base: { ...base.base, fortification: spare - 6 } });
      expect(game.base.fortification).toBe(0);
      expect(durabilities(game, ['h1', 'h2'])).toEqual([97, 97]); // 6 wear, 3 each
      return;
    }
    throw new Error('no suitable seed');
  });

  it('end the run when what gets through is more than the weapons can take', () => {
    const h = first('ATTACK', 'horde');
    const before = onlyHome(justBefore('ATTACK', h.turn, 0), []); // nobody home to defend
    const game = resolveTurn(before);
    expect(game.humans).toHaveLength(0);
    expect(game.fallen.filter((f) => f.cause === 'Consumed when the base fell')).toHaveLength(
      before.humans.length,
    );
    expect(game.log.some((e) => /The base has fallen/.test(e.message))).toBe(true);
  });
});

describe('watchtower warnings', () => {
  it('shows nothing coming without a watchtower', () => {
    const h = first('WATCH', 'horde');
    expect(upcomingEvents(justBefore('WATCH', h.turn - 3, 10_000))).toEqual([]);
  });

  it('warns 6 turns ahead with one', () => {
    const h = first('WATCH', 'horde');
    const game = justBefore('WATCH', h.turn - EVENT_RULES.warning.turnsAhead, 10_000);
    const watching = { ...game, base: { ...game.base, facilities: ['watchtower' as const] } };
    const next = resolveTurn(watching); // now exactly 6 turns before the attack
    expect(
      next.log.some((e) => /From the watchtower: horde attack in 36 hours/.test(e.message)),
    ).toBe(true);
    expect(upcomingEvents(next).some((e) => e.kind === 'horde' && e.turn === h.turn)).toBe(true);
  });
});

describe('trading', () => {
  /** A caravan at the base selling 2 pistols, and a base holding these items. */
  function market(base = addItem([], 'crowbar', 1)): GameState {
    const game = newGame('TRADE');
    return {
      ...game,
      baseInventory: base,
      caravan: {
        arrivedAtTurn: 0,
        leavesAtTurn: 12,
        stock: addItem([], 'pistol', 2),
      },
    };
  }

  it('goes through when what’s paid is worth at least what’s bought', () => {
    // A pistol is $250: 14 crowbars ($18 each, $252) cover it.
    const g = market(addItem([], 'crowbar', 14));
    const offer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: Array.from({ length: 14 }, (_, i) => ({ from: 'base' as const, index: i, quantity: 1 })),
    };
    expect(canTrade(g, offer)).toBeNull();
    const next = trade(g, offer);
    expect(countItem(next.baseInventory, 'pistol')).toBe(1);
    expect(countItem(next.baseInventory, 'crowbar')).toBe(0);
    expect(countItem(next.caravan?.stock ?? [], 'crowbar')).toBe(14);
    expect(countItem(next.caravan?.stock ?? [], 'pistol')).toBe(1);
  });

  it('refuses a trade worth less than what’s bought', () => {
    const g = market();
    const offer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [{ from: 'base', index: 0, quantity: 1 }],
    };
    expect(canTrade(g, offer)).toMatch(/Not enough/);
    expect(trade(g, offer)).toBe(g);
  });

  it('can be paid by survivors at the base, but not ones who are away', () => {
    const g = market([]);
    const rich = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1' ? { ...h, inventory: addItem([], 'firstAidKit', 20) } : h,
      ),
    };
    const offer = {
      buy: [{ index: 0, quantity: 1 }],
      pay: [{ from: 'h1', index: 0, quantity: 20 }],
    };
    expect(canTrade(rich, offer)).toBeNull();
    // h1 heads off on a visit (set directly: the test is about trading, not their load).
    const away: GameState = {
      ...rich,
      missions: [
        {
          id: 'm-away',
          kind: 'visit',
          locationId: rich.locations[0]?.id ?? '',
          humanIds: ['h1'],
          startedAtTurn: rich.turnsElapsed,
        },
      ],
    };
    expect(canTrade(away, offer)).toMatch(/only pay with what’s at the base/);
  });

  it('needs a caravan, and something to buy', () => {
    const g = market();
    expect(
      canTrade({ ...g, caravan: null }, { buy: [{ index: 0, quantity: 1 }], pay: [] }),
    ).toMatch(/no caravan/);
    expect(canTrade(g, { buy: [], pay: [] })).toMatch(/Choose something/);
  });

  it('rolls the same goods for the same caravan', () => {
    expect(caravanStock('GOODS', 20)).toEqual(caravanStock('GOODS', 20));
  });
});
