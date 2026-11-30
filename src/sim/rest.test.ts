import { addItem } from './humans';
import { assignBuilder, startBuilding } from './base';
import { newGame } from './newGame';
import { canRest, idleThisTurn, setRestOrder, withAutoRest, withRest } from './rest';
import { activitiesNow } from './needs';
import type { GameState } from './state';
import { resolveTurn } from './turn';

/** A new game whose first location is next door, and h1 arrived there on a visit. */
function visiting(hidden: Partial<GameState['locations'][number]['hidden']>): GameState {
  const start = newGame('REST');
  const game: GameState = {
    ...start,
    base: { ...start.base, staticDefence: 100000 },
    locations: start.locations.map((l, i) =>
      i === 0 ? { ...l, distance: 1, hidden: { ...l.hidden, ...hidden } } : l,
    ),
  };
  const locationId = game.locations[0]?.id ?? '';
  return resolveTurn(game, [{ kind: 'visit', locationId, humanIds: ['h1'] }]);
}

describe('canRest', () => {
  it('lets an idle survivor at the base rest', () => {
    expect(canRest(newGame('REST'), 'h1')).toBeNull();
  });

  it('refuses survivors busy at the base', () => {
    let g = newGame('REST');
    g = { ...g, baseInventory: addItem(addItem(g.baseInventory, 'wood', 20), 'components', 10) };
    expect(canRest(assignBuilder(startBuilding(g, 'latrine'), 'latrine', 'h1'), 'h1')).toMatch(
      /building/,
    );
    const cooking: GameState = {
      ...g,
      base: { ...g.base, cooking: { cookId: 'h1', ingredients: ['cannedBeans'] } },
    };
    expect(canRest(cooking, 'h1')).toMatch(/cooking/);
  });

  it('refuses survivors travelling', () => {
    const g = newGame('REST');
    const far = { ...g, locations: g.locations.map((l) => ({ ...l, distance: 3 })) };
    const next = resolveTurn(far, [
      { kind: 'visit', locationId: far.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(canRest(next, 'h1')).toMatch(/travelling/);
  });

  it('lets a visiting survivor rest only where no zombies or hostile survivor are left', () => {
    expect(canRest(visiting({ zombies: 'none', npc: null }), 'h1')).toBeNull();
    expect(canRest(visiting({ zombies: 'few', npc: null }), 'h1')).toMatch(/zombies/);
    const npc = newGame('REST').humans[1];
    if (!npc) throw new Error('no human');
    const hostile = visiting({ zombies: 'none', npc: { human: npc, attitude: 'hostile' } });
    expect(canRest(hostile, 'h1')).toMatch(/hostile/);
    const friendly = visiting({ zombies: 'none', npc: { human: npc, attitude: 'friendly' } });
    expect(canRest(friendly, 'h1')).toBeNull();
  });

  it('refuses once a horde is alerted', () => {
    const g = visiting({ zombies: 'none', npc: null });
    const alerted = { ...g, missions: g.missions.map((m) => ({ ...m, encounter: { threat: 1 } })) };
    expect(canRest(alerted, 'h1')).toMatch(/fighting/);
  });
});

describe('rest orders', () => {
  it('adds and removes a survivor without duplicates', () => {
    expect(setRestOrder(setRestOrder([], 'h1', true), 'h1', true)).toEqual(['h1']);
    expect(setRestOrder(['h1', 'h2'], 'h1', false)).toEqual(['h2']);
  });

  it('turns idle into resting only for those ordered who can rest', () => {
    const g = newGame('REST');
    const rested = withRest(g, activitiesNow(g), ['h1', 'nobody']);
    expect(rested.h1).toBe('resting');
    expect(rested.h2).toBe('idle');
  });

  it('keeps a rested survivor recovering over many turns, and an idle one flat', () => {
    let rested = newGame('REST');
    rested = {
      ...rested,
      base: { ...rested.base, staticDefence: 100000 },
      humans: rested.humans.map((h) => ({ ...h, stats: { ...h.stats, stamina: 0 } })),
    };
    let idle = rested;
    for (let i = 0; i < 4; i++) {
      rested = resolveTurn(rested, [], {}, ['h1']);
      idle = resolveTurn(idle);
    }
    expect(rested.humans.find((h) => h.id === 'h1')?.stats.stamina).toBeGreaterThan(0);
    expect(idle.humans.every((h) => h.stats.stamina === 0)).toBe(true);
  });
});

describe('idleThisTurn', () => {
  it('lists everyone with nothing to do, and nobody once all are ordered or busy', () => {
    let g = newGame('REST');
    const ids = g.humans.map((h) => h.id);
    expect(idleThisTurn(g, [], [])).toEqual(ids);
    const [first, second, ...others] = ids;
    if (!first || !second) throw new Error('need two survivors');
    const locationId = g.locations[0]?.id ?? '';
    g = { ...g, base: { ...g.base, cooking: { cookId: second, ingredients: ['cannedBeans'] } } };
    const orders = [{ kind: 'visit' as const, locationId, humanIds: [first] }];
    expect(idleThisTurn(g, orders, others)).toEqual([]);
    expect(idleThisTurn(g, orders, [])).toEqual(others);
  });

  it('counts a rest order that no longer holds as idle', () => {
    const g = visiting({ zombies: 'few', npc: null });
    expect(idleThisTurn(g, [], ['h1'])).toContain('h1');
  });
});

describe('withAutoRest', () => {
  it('adds everyone idle who can rest, keeping existing orders', () => {
    const g = newGame('REST');
    const ids = g.humans.map((h) => h.id);
    const [first] = ids;
    if (!first) throw new Error('no survivor');
    const auto = withAutoRest(g, [], [first]);
    expect(auto).toEqual(ids);
    expect(idleThisTurn(g, [], auto)).toEqual([]);
  });

  it('leaves out survivors on mission orders and those somewhere unsafe', () => {
    const unsafe = visiting({ zombies: 'few', npc: null });
    expect(withAutoRest(unsafe, [], [])).not.toContain('h1');
    const g = newGame('REST');
    const orders = [
      { kind: 'visit' as const, locationId: g.locations[0]?.id ?? '', humanIds: ['h1'] },
    ];
    expect(withAutoRest(g, orders, [])).not.toContain('h1');
  });
});
