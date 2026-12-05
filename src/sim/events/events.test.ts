import { EVENT_RULES, ITEMS, RAIDER_TYPES, type ItemId, type RaiderTypeId } from '@/content';
import { fightScore } from '../encounters';
import { addItem, countItem, weaponTier } from '../humans';
import { humansAtBase } from '../transfer';
import { newGame } from '../newGame';
import { sharedGame } from '../testing';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { caravanStock, upcomingEvents } from './run';
import { attackStrengthRange, eventsBetween, type ScheduledEvent } from './schedule';
import { yearOf } from './testing';
import { canTrade, trade } from './trade';

const PERIOD = EVENT_RULES.periodDays * TURNS_PER_DAY;
const SPACING = EVENT_RULES.spacingDays * TURNS_PER_DAY;
const SEEDS = Array.from({ length: 40 }, (_, i) => `EVENTS-${i}`);
const first = (seed: string, kind: ScheduledEvent['kind']) => {
  const e = yearOf(seed).find((x) => x.kind === kind);
  if (!e) throw new Error(`no ${kind}`);
  return e;
};

/** A new game just before `turn` (the next resolveTurn arrives at it), with this Static Defence. */
function justBefore(seed: string, turn: number, staticDefence = 0): GameState {
  const game = sharedGame(seed);
  return { ...game, turnsElapsed: turn - 1, base: { ...game.base, staticDefence } };
}

describe('event schedule', () => {
  it('is the same for the same seed', () => {
    expect(eventsBetween('SAME', 0, 365 * TURNS_PER_DAY)).toEqual(
      eventsBetween('SAME', 0, 365 * TURNS_PER_DAY),
    );
  });

  it('has one caravan in every two-week period, and one horde attack in every two weeks from day 8', () => {
    const hordeStart = (EVENT_RULES.horde.startDay - 1) * TURNS_PER_DAY;
    for (const seed of SEEDS) {
      for (let p = 0; p < 20; p++) {
        const inPeriod = eventsBetween(seed, p * PERIOD, (p + 1) * PERIOD - 1);
        expect(inPeriod.filter((e) => e.kind === 'caravan')).toHaveLength(1);
        const hordes = eventsBetween(
          seed,
          hordeStart + p * PERIOD,
          hordeStart + (p + 1) * PERIOD - 1,
        );
        expect(
          hordes.filter((e) => e.kind === 'horde' && (e.wave?.number ?? 1) === 1),
        ).toHaveLength(1);
      }
      expect(eventsBetween(seed, 0, hordeStart - 1).some((e) => e.kind === 'horde')).toBe(false);
    }
  });

  it('keeps horde attacks and raids at least a day clear of a caravan’s stay and of each other', () => {
    for (const seed of SEEDS) {
      const events = yearOf(seed);
      const caravans = events.filter((e) => e.kind === 'caravan');
      const hordes = events.filter((e) => e.kind === 'horde');
      // A siege's later waves follow its first; only the first is placed clear of a caravan.
      for (const attack of events.filter(
        (e) => e.kind !== 'caravan' && (e.wave?.number ?? 1) === 1,
      )) {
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
      for (const r of yearOf(seed).filter((e) => e.kind === 'raid')) {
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
      for (const e of yearOf(seed)) {
        expect(e.turn).toBeGreaterThan(0);
        if (e.kind === 'caravan') continue;
        if (e.wave) continue; // a siege's waves split a stronger total
        const range = attackStrengthRange(e.kind, e.turn);
        // A raid's strength is the baseline times its raiders' multiplier.
        const k = e.raiders ? RAIDER_TYPES[e.raiders].strength : 1;
        expect(e.strength).toBeGreaterThanOrEqual(Math.round(range.min * k));
        expect(e.strength).toBeLessThanOrEqual(Math.round(range.max * k));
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
  /** The defenders' total fight score at the attack, which arrives on the next turn. */
  const defence = (game: GameState) =>
    humansAtBase(game).reduce((sum, h) => sum + fightScore(h, game.turnsElapsed + 1).result, 0);
  const durabilities = (game: GameState, ids: string[]) =>
    ids.map((id) => game.humans.find((h) => h.id === id)?.inventory[0]?.durability);

  it('hit the Static Defence first, and that loss stays', () => {
    const h = first('ATTACK', 'horde');
    const before = crowbars(justBefore('ATTACK', h.turn, 1000), ['h1', 'h2', 'h3']);
    const game = resolveTurn(before);
    expect(game.base.staticDefence).toBe(1000 - (h.strength ?? 0));
    expect(durabilities(game, ['h1', 'h2', 'h3'])).toEqual([100, 100, 100]);
  });

  it('then the defenders’ fight scores take the rest, without lasting harm', () => {
    const h = first('ATTACK', 'horde');
    // Walls just short of the attack: the defenders cover the last few points.
    const before = crowbars(justBefore('ATTACK', h.turn, (h.strength ?? 0) - 5), ['h1']);
    const game = resolveTurn(onlyHome(before, ['h1']));
    expect(game.base.staticDefence).toBe(0);
    expect(durabilities(game, ['h1'])).toEqual([100]);
    expect(game.humans).toHaveLength(3);
  });

  it('restore 10 health to a defender fighting with Red Rain', () => {
    const h = first('ATTACK', 'horde');
    const start = onlyHome(justBefore('ATTACK', h.turn, 0), ['h1']);
    const rain = {
      ...start,
      humans: start.humans.map((x) =>
        x.id === 'h1'
          ? {
              ...x,
              inventory: [
                { item: 'redRain' as const, quantity: 1, durability: 85, equipped: true as const },
              ],
              stats: { ...x.stats, health: 30 },
            }
          : x,
      ),
    };
    const game = resolveTurn(rain);
    expect(
      game.log.some((e) => /Red Rain \(Flamethrower\) restored 10 health/.test(e.message)),
    ).toBe(true);
  });

  it('then wear the defenders’ weapons, spread evenly', () => {
    // Find a seed where two crowbar-armed defenders leave at least 6 to spare.
    for (let i = 0; i < 50; i++) {
      const seed = `WEAR-${i}`;
      const h = first(seed, 'horde');
      const base = onlyHome(crowbars(justBefore(seed, h.turn, 0), ['h1', 'h2']), ['h1', 'h2']);
      const spare = (h.strength ?? 0) - defence(base);
      if (spare < 6) continue;
      const game = resolveTurn({ ...base, base: { ...base.base, staticDefence: spare - 6 } });
      expect(game.base.staticDefence).toBe(0);
      expect(durabilities(game, ['h1', 'h2'])).toEqual([97, 97]); // 6 wear, 3 each
      return;
    }
    throw new Error('no suitable seed');
  });

  /** Takes `ids`' items away (so they fight bare-handed), and sets their health. */
  const unarmedWith = (game: GameState, ids: string[], health: number): GameState => ({
    ...game,
    humans: game.humans.map((x) =>
      ids.includes(x.id) ? { ...x, inventory: [], stats: { ...x.stats, health } } : x,
    ),
  });
  const healthOf = (game: GameState, id: string) =>
    game.humans.find((x) => x.id === id)?.stats.health;

  it('take what’s left out of an unarmed defender’s health instead of a weapon', () => {
    // Static Defence set so that exactly 50 is left after it and the Unarmed + Strength defence.
    const seed = 'ATTACK';
    const h = first(seed, 'horde');
    const bare = onlyHome(unarmedWith(justBefore(seed, h.turn, 0), ['h1'], 100), ['h1']);
    const wall = (h.strength ?? 0) - defence(bare) - 50;
    const start = { ...bare, base: { ...bare.base, staticDefence: wall } };
    const spare = 50;
    const traumaBefore = start.humans.find((x) => x.id === 'h1')?.stats.trauma ?? 0;
    const game = resolveTurn(start);
    expect(game.fallen).toEqual([]);
    expect(healthOf(game, 'h1')).toBeLessThanOrEqual(100 - spare); // (needs may take more)
    expect(game.humans.find((x) => x.id === 'h1')?.stats.trauma).toBe(traumaBefore + 1);
    expect(game.log.some((e) => new RegExp(`the unarmed ${spare} health`).test(e.message))).toBe(
      true,
    );
  });

  it('spread what’s left evenly over weapons and unarmed defenders’ health', () => {
    for (let i = 0; i < 50; i++) {
      const seed = `MIXED-${i}`;
      const h = first(seed, 'horde');
      const start = onlyHome(
        unarmedWith(crowbars(justBefore(seed, h.turn, 0), ['h1']), ['h2'], 100),
        ['h1', 'h2'],
      );
      const spare = (h.strength ?? 0) - defence(start);
      if (spare < 6) continue;
      const game = resolveTurn({ ...start, base: { ...start.base, staticDefence: spare - 6 } });
      expect(durabilities(game, ['h1'])).toEqual([97]);
      expect(game.log.some((e) => /weapons 3 wear and the unarmed 3 health/.test(e.message))).toBe(
        true,
      );
      return;
    }
    throw new Error('no suitable seed');
  });

  it('never take an unarmed defender below 1 health: the rest goes elsewhere', () => {
    for (let i = 0; i < 50; i++) {
      const seed = `MIXED-${i}`;
      const h = first(seed, 'horde');
      const bare = { ...justBefore(seed, h.turn, 0), baseInventory: [] };
      const start = onlyHome(unarmedWith(crowbars(bare, ['h1']), ['h2'], 5), ['h1', 'h2']);
      const spare = (h.strength ?? 0) - defence(start);
      if (spare < 10 || spare > 100) continue;
      const game = resolveTurn(start);
      expect(healthOf(game, 'h2')).toBe(1); // gave 4, kept 1
      expect(durabilities(game, ['h1'])).toEqual([100 - (spare - 4)]);
      expect(game.fallen).toEqual([]);
      return;
    }
    throw new Error('no suitable seed');
  });

  it('let the base fall when unarmed defenders can only give down to 1 health', () => {
    const h = first('ATTACK', 'horde');
    const bare = { ...justBefore('ATTACK', h.turn, 0), baseInventory: [] };
    const before = onlyHome(unarmedWith(bare, ['h1'], 10), ['h1']);
    const spare = (h.strength ?? 0) - defence(before);
    expect(spare).toBeGreaterThan(9); // more than their 9 to give
    const game = resolveTurn(before);
    expect(game.humans).toHaveLength(0);
    expect(game.log.some((e) => /The base has fallen/.test(e.message))).toBe(true);
  });

  it('let an unarmed defender already at 1 health die holding the base, which stands', () => {
    for (let i = 0; i < 50; i++) {
      const seed = `MIXED-${i}`;
      const h = first(seed, 'horde');
      // h1's crowbar can take it all; h2 (bare hands, 1 health) dies on their first point.
      // (No medicine at the base, so h2 can't patch themselves up first.)
      const bare = { ...justBefore(seed, h.turn, 0), baseInventory: [] };
      const start = onlyHome(unarmedWith(crowbars(bare, ['h1']), ['h2'], 1), ['h1', 'h2']);
      const spare = (h.strength ?? 0) - defence(start);
      if (spare < 2 || spare > 100) continue;
      const game = resolveTurn(start);
      expect(game.humans.map((x) => x.id)).not.toContain('h2');
      expect(game.fallen.map((f) => f.cause)).toEqual(['Died of their wounds']);
      expect(game.humans.map((x) => x.id)).toContain('h1');
      return;
    }
    throw new Error('no suitable seed');
  });

  it('end the run when what gets through is more than the weapons and health can take', () => {
    const h = first('ATTACK', 'horde');
    // One unarmed defender with 1 health (no medicine to hand), no Static Defence: the horde gets through.
    const bare = { ...justBefore('ATTACK', h.turn, 0), baseInventory: [] };
    const before = onlyHome(unarmedWith(bare, ['h1'], 1), ['h1']);
    expect(defence(before) + 1).toBeLessThan(h.strength ?? 0);
    const game = resolveTurn(before);
    expect(game.humans).toHaveLength(0);
    expect(game.fallen.filter((f) => f.cause === 'Consumed when the base fell')).toHaveLength(
      before.humans.length,
    );
    expect(game.log.some((e) => /The base has fallen/.test(e.message))).toBe(true);
  });

  it('a horde finding nobody home wears the Static Defence and moves on, harming nobody', () => {
    const h = first('ATTACK', 'horde');
    for (const walls of [0, 30]) {
      const before = onlyHome(justBefore('ATTACK', h.turn, walls), []);
      const game = resolveTurn(before);
      expect(game.humans).toHaveLength(before.humans.length);
      expect(game.fallen).toEqual([]);
      expect(game.base.staticDefence).toBe(Math.max(0, walls - (h.strength ?? 0)));
      expect(game.log.some((e) => /hit the empty base.*moved on/.test(e.message))).toBe(true);
    }
  });

  it('raiders finding nobody home take the base, whatever the Static Defence', () => {
    const r = first('ATTACK', 'raid');
    const before = onlyHome(justBefore('ATTACK', r.turn, 100_000), []);
    const game = resolveTurn(before);
    expect(game.humans).toHaveLength(0);
    expect(game.fallen.filter((f) => f.cause === 'Killed when the base fell')).toHaveLength(
      before.humans.length,
    );
    expect(game.log.some((e) => /found the base undefended/.test(e.message))).toBe(true);
  });

  it('raiders are held off like a horde when someone is home', () => {
    const r = raidOf('bandits');
    const before = onlyHome(justBefore(r.seed, r.turn, 100_000), ['h1']);
    const game = resolveTurn(before);
    expect(game.humans).toHaveLength(before.humans.length);
    expect(game.base.staticDefence).toBe(100_000 - (r.strength ?? 0));
  });
});

/** The first raid of this type in any of a few seeds' years. */
function raidOf(type: RaiderTypeId): ScheduledEvent & { seed: string } {
  for (let i = 0; i < 200; i++) {
    const seed = `RAIDERS-${i}`;
    const e = yearOf(seed).find((x) => x.kind === 'raid' && x.raiders === type);
    if (e) return { ...e, seed };
  }
  throw new Error(`no ${type} raid`);
}

describe('raider types', () => {
  const home = (type: RaiderTypeId, staticDefence = 100_000) => {
    const r = raidOf(type);
    const game = justBefore(r.seed, r.turn, staticDefence);
    return { r, before: { ...game, humans: game.humans.filter((x) => x.id === 'h1') } };
  };

  it('every type turns up, and each raid has one', () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      for (const e of yearOf(seed).filter((x) => x.kind === 'raid')) {
        expect(e.raiders).toBeDefined();
        seen.add(e.raiders ?? '');
      }
    }
    for (const id of Object.keys(RAIDER_TYPES)) expect(seen.has(id)).toBe(true);
  });

  it('arsonists burn through twice the Static Defence', () => {
    const { r, before } = home('arsonists');
    const game = resolveTurn(before);
    expect(game.base.staticDefence).toBe(100_000 - 2 * (r.strength ?? 0));
  });

  it('snipers fire over the wall: only 60% of the attack is taken by it, and the defender is shaken', () => {
    const { r, before } = home('snipers');
    const trauma = before.humans[0]?.stats.trauma ?? 0;
    const game = resolveTurn(before);
    expect(game.base.staticDefence).toBe(100_000 - Math.floor((r.strength ?? 0) * 0.6));
    expect(game.humans.find((x) => x.id === 'h1')?.stats.trauma).toBe(trauma + 1);
  });

  it('looters carry off a weapon, a stack of medicine and two stacks of food if the base holds', () => {
    const { before } = home('looters');
    const stocked = {
      ...before,
      baseInventory: [
        ...addItem([], 'crowbar', 1, 0),
        ...addItem([], 'machete', 1, 0),
        { item: 'bandages' as const, quantity: 6 },
        { item: 'painkillers' as const, quantity: 4 },
        { item: 'cannedBeans' as const, quantity: 10 },
        { item: 'bread' as const, quantity: 3 },
        { item: 'wood' as const, quantity: 5 },
      ],
    };
    const game = resolveTurn(stocked);
    const count = (g: GameState, category: string) =>
      g.baseInventory.filter((s) => ITEMS[s.item].category === category).length;
    expect(count(game, 'weapon')).toBe(count(stocked, 'weapon') - 1);
    expect(count(game, 'medicine')).toBe(count(stocked, 'medicine') - 1);
    expect(count(game, 'food')).toBe(count(stocked, 'food') - 2);
    expect(count(game, 'material')).toBe(count(stocked, 'material'));
    expect(game.log.some((e) => /made off with/.test(e.message))).toBe(true);
  });

  it('ambushers are never shown by the watchtower', () => {
    const r = raidOf('ambushers');
    const game = justBefore(r.seed, r.turn - 3, 10_000);
    const watching = { ...game, base: { ...game.base, facilities: ['watchtower' as const] } };
    expect(upcomingEvents(watching).some((e) => e.turn === r.turn)).toBe(false);
    const other = raidOf('bandits');
    const g2 = justBefore(other.seed, other.turn - 3, 10_000);
    const w2 = { ...g2, base: { ...g2.base, facilities: ['watchtower' as const] } };
    expect(upcomingEvents(w2).some((e) => e.turn === other.turn)).toBe(true);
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
    expect(next.caravan).toBeNull(); // one deal, then it moves on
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

describe('rare caravan stock', () => {
  const rare = EVENT_RULES.caravan.rare;
  const isRare = (item: string) =>
    item === 'serum' ||
    (ITEMS[item as ItemId].category === 'weapon' &&
      (ITEMS[item as ItemId] as { tier: number }).tier >= rare.minWeaponTier);

  it('adds one rare item per perPoints of Barter, up to max, without changing the usual goods', () => {
    for (let i = 0; i < 40; i++) {
      const plain = caravanStock(`RARE-${i}`, 20);
      for (const [barter, extra] of [
        [rare.perPoints - 1, 0],
        [rare.perPoints, 1],
        [rare.perPoints * 2, 2],
        [1000, rare.max],
      ] as const) {
        const stock = caravanStock(`RARE-${i}`, 20, barter);
        expect(stock.slice(0, plain.length)).toEqual(plain);
        const added = stock.slice(plain.length);
        expect(added.length).toBeLessThanOrEqual(extra);
        for (const s of added) expect(isRare(s.item)).toBe(true);
        expect(new Set(stock.map((s) => s.item)).size).toBe(stock.length);
      }
    }
  });

  it('only brings a Serum from serumBarter points', () => {
    let low = 0;
    let high = 0;
    for (let i = 0; i < 300; i++) {
      const plain = caravanStock(`RARE-${i}`, 20).length;
      const at = (b: number) => caravanStock(`RARE-${i}`, 20, b).slice(plain);
      low += at(rare.serumBarter - 1).filter((s) => s.item === 'serum').length;
      high += at(rare.max * rare.perPoints).filter((s) => s.item === 'serum').length;
    }
    expect(low).toBe(0);
    expect(high).toBeGreaterThan(0);
  });

  it('brings the extras in most caravans', () => {
    const counts = Array.from({ length: 40 }, (_, i) => {
      const plain = caravanStock(`RARE-${i}`, 20).length;
      return caravanStock(`RARE-${i}`, 20, rare.perPoints * 2).length - plain;
    });
    expect(counts.filter((n) => n === 2).length).toBeGreaterThan(30);
  });
});

describe('caravan stock', () => {
  const stocks = Array.from({ length: 400 }, (_, i) => caravanStock(`CARAVAN-${i}`, 20));

  it('brings 10–20 different items, each 1–5 (weapons and vehicles 1, materials 10–30)', () => {
    for (const stock of stocks) {
      expect(stock.length).toBeGreaterThanOrEqual(10);
      expect(stock.length).toBeLessThanOrEqual(20);
      expect(new Set(stock.map((s) => s.item)).size).toBe(stock.length);
      for (const s of stock) {
        const { category } = ITEMS[s.item];
        const [min, max] =
          category === 'material'
            ? [10, 30]
            : ['weapon', 'vehicle'].includes(category)
              ? [1, 1]
              : [1, 5];
        expect(s.quantity).toBeGreaterThanOrEqual(min);
        expect(s.quantity).toBeLessThanOrEqual(max);
      }
    }
  });

  it('follows the category weights, and weights items as location loot does', () => {
    const lines = (test: (id: ItemId) => boolean) =>
      stocks.flat().filter((s) => test(s.item)).length;
    const of = (c: string) => lines((id) => ITEMS[id].category === c);
    // Weapons 4 against food 3 and vehicles 1.
    expect(of('weapon')).toBeGreaterThan(of('food'));
    expect(of('food')).toBeGreaterThan(2 * of('vehicle'));
    // Materials: Wood (5) turns up more than Electronic Parts (1).
    expect(lines((id) => id === 'wood')).toBeGreaterThan(lines((id) => id === 'electronicParts'));
    // Weapons mostly Tier 1, Tier 4 rarest.
    const tier = (t: number) => lines((id) => weaponTier(id) === t);
    expect(tier(1)).toBeGreaterThan(tier(2));
    expect(tier(2)).toBeGreaterThan(tier(4));
  });
});
