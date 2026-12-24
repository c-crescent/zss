import { BASE } from '@/content';
import { causeOfDeath, removeDead, turnsSurvived } from './deaths';
import { addItem, countItem, maxStress, maxTrauma, type Human } from './humans';
import type { Mission } from './missions';
import { newGame } from './newGame';
import type { GameState } from './state';
import { resolveTurn } from './turn';

function start(): GameState {
  const g = newGame('DEATHS');
  return { ...g, base: { ...g.base, staticDefence: 100_000 } };
}

const byId = (g: GameState, id: string) => g.humans.find((h) => h.id === id);
const h1Of = (g: GameState): Human => {
  const h = byId(g, 'h1');
  if (!h) throw new Error('no h1');
  return h;
};
const withStats = (h: Human, stats: Partial<Human['stats']>): Human => ({
  ...h,
  stats: { ...h.stats, ...stats },
});
const fullName = (h: Human) => `${h.info.firstName} ${h.info.lastName}`;

/** Runs the phase on a copy, like resolveTurn's draft. */
function afterRemoveDead(g: GameState): GameState {
  const draft = structuredClone(g);
  removeDead(draft);
  return draft;
}

/** g with h1 changed. */
const editH1 = (g: GameState, f: (h: Human) => Human): GameState => ({
  ...g,
  humans: g.humans.map((h) => (h.id === 'h1' ? f(h) : h)),
});

/** A visit that's on site at the first location now. */
function onVisit(g: GameState, humanIds: string[]): { game: GameState; mission: Mission } {
  const location = g.locations[0];
  if (!location) throw new Error('no location');
  const mission: Mission = {
    id: 'm1',
    kind: 'visit',
    locationId: location.id,
    humanIds,
    startedAtTurn: g.turnsElapsed - location.distance,
  };
  return { game: { ...g, missions: [mission] }, mission };
}

describe('causeOfDeath', () => {
  const h = h1Of(start());

  it('is null for a healthy survivor', () => {
    expect(causeOfDeath(h)).toBeNull();
  });

  it.each([
    [{ health: 0 }, 'Died of their wounds'],
    [{ health: -5 }, 'Died of their wounds'],
    [{ hunger: 0 }, 'Starved'],
    [{ thirst: 0 }, 'Died of thirst'],
  ] as const)('%o → %s', (stats, cause) => {
    expect(causeOfDeath(withStats(h, stats))).toBe(cause);
  });

  it('kills at max stress and max trauma, but not one below', () => {
    expect(causeOfDeath(withStats(h, { stress: maxStress(h) - 1 }))).toBeNull();
    expect(causeOfDeath(withStats(h, { stress: maxStress(h) }))).toBe('Broke under the stress');
    expect(causeOfDeath(withStats(h, { trauma: maxTrauma(h) - 1 }))).toBeNull();
    expect(causeOfDeath(withStats(h, { trauma: maxTrauma(h) }))).toBe('Overcome by trauma');
  });

  it('does not kill at 1 health, hunger or thirst', () => {
    expect(causeOfDeath(withStats(h, { health: 1, hunger: 1, thirst: 1 }))).toBeNull();
  });

  it('reports health first when several needs are fatal at once', () => {
    const all = withStats(h, {
      health: 0,
      hunger: 0,
      thirst: 0,
      stress: maxStress(h),
      trauma: maxTrauma(h),
    });
    expect(causeOfDeath(all)).toBe('Died of their wounds');
    expect(causeOfDeath(withStats(h, { hunger: 0, thirst: 0 }))).toBe('Starved');
  });
});

describe('removeDead', () => {
  it('leaves everyone alive alone', () => {
    const g = start();
    expect(afterRemoveDead(g)).toEqual(g);
  });

  it('removes the dead, records them in fallen and logs it', () => {
    const g = { ...editH1(start(), (h) => withStats(h, { thirst: 0 })), turnsElapsed: 7 };
    const name = fullName(h1Of(g));
    const next = afterRemoveDead(g);

    expect(byId(next, 'h1')).toBeUndefined();
    expect(next.humans).toHaveLength(g.humans.length - 1);
    expect(next.fallen).toEqual([
      { name, turn: 7, cause: 'Died of thirst', place: BASE.name, survivedTurns: 7 },
    ]);
    const last = next.log.at(-1);
    expect(last).toMatchObject({ turn: 7, tone: 'danger' });
    expect(last?.message).toBe(`${name} has died at ${BASE.name}. Died of thirst.`);
    expect(last).not.toHaveProperty('locationId');
  });

  it('leaves the items of someone who dies at the base in the base inventory, unequipped', () => {
    let g = editH1(start(), (h) => withStats(h, { health: 0 }));
    g = { ...g, baseInventory: [] };
    const carried = h1Of(g).inventory;
    expect(carried.some((s) => s.equipped)).toBe(true);
    const next = afterRemoveDead(g);
    for (const s of carried) {
      expect(countItem(next.baseInventory, s.item)).toBe(
        carried.filter((c) => c.item === s.item).reduce((n, c) => n + c.quantity, 0),
      );
    }
    expect(next.baseInventory.some((s) => s.equipped)).toBe(false);
  });

  it('merges their items into existing base stacks', () => {
    let g = editH1(start(), (h) => ({
      ...withStats(h, { hunger: 0 }),
      inventory: addItem([], 'wood', 4),
    }));
    g = { ...g, baseInventory: addItem([], 'wood', 10) };
    const next = afterRemoveDead(g);
    expect(next.baseInventory.filter((s) => s.item === 'wood')).toEqual([
      { item: 'wood', quantity: 14 },
    ]);
  });

  it('leaves the items of someone who dies on a mission at that location, and logs the place', () => {
    const base = editH1(start(), (h) => ({
      ...withStats(h, { trauma: maxTrauma(h) }),
      inventory: addItem([], 'cookbook', 3),
    }));
    const { game, mission } = onVisit(base, ['h1', 'h2']);
    const location = game.locations[0];
    if (!location) throw new Error('no location');
    const ropeThere = countItem(location.hidden.items, 'cookbook');
    const next = afterRemoveDead(game);

    const there = next.locations.find((l) => l.id === location.id);
    expect(countItem(there?.hidden.items ?? [], 'cookbook')).toBe(ropeThere + 3);
    expect(countItem(next.baseInventory, 'cookbook')).toBe(
      countItem(game.baseInventory, 'cookbook'),
    );
    expect(next.fallen[0]).toMatchObject({ place: location.name, cause: 'Overcome by trauma' });
    expect(next.log.at(-1)?.locationId).toBe(location.id);
    // The rest of the group carries on.
    expect(next.missions).toEqual([{ ...mission, humanIds: ['h2'] }]);
  });

  it('drops a mission once everyone on it has died', () => {
    const base = editH1(start(), (h) => withStats(h, { health: 0 }));
    const { game } = onVisit(base, ['h1']);
    expect(afterRemoveDead(game).missions).toEqual([]);
  });

  it('takes them off construction and out of everyone’s relationships', () => {
    let g = editH1(start(), (h) => withStats(h, { stress: maxStress(h) }));
    g = {
      ...g,
      base: {
        ...g.base,
        construction: [
          { facility: 'watchtower', toLevel: 1, builderId: 'h1', workDone: 1, spent: {} },
        ],
      },
    };
    expect(g.humans.some((h) => h.id !== 'h1' && 'h1' in h.info.relationships)).toBe(true);
    const next = afterRemoveDead(g);
    expect(next.base.construction[0]?.builderId).toBeNull();
    expect(next.base.construction[0]?.workDone).toBe(1);
    for (const h of next.humans) expect(h.info.relationships).not.toHaveProperty('h1');
  });

  it('removes several survivors in one turn, in roster order', () => {
    const g = {
      ...start(),
      humans: start().humans.map((h) => withStats(h, { health: 0 })),
    };
    const next = afterRemoveDead(g);
    expect(next.humans).toEqual([]);
    expect(next.fallen.map((f) => f.name)).toEqual(g.humans.map(fullName));
    expect(next.log.slice(-g.humans.length).every((e) => e.tone === 'danger')).toBe(true);
  });

  it('over many turns without food or water, everyone ends up in fallen exactly once', () => {
    const s = start();
    let g: GameState = {
      ...s,
      baseInventory: [],
      humans: s.humans.map((h) => ({ ...h, inventory: [] })),
    };
    const total = g.humans.length;
    for (let i = 0; i < 80; i++) {
      g = resolveTurn(g);
      expect(g.humans.length + g.fallen.length).toBe(total);
      for (const h of g.humans) expect(causeOfDeath(h)).toBeNull();
      const alive = new Set(g.humans.map((h) => h.id));
      for (const m of g.missions) for (const id of m.humanIds) expect(alive.has(id)).toBe(true);
    }
    expect(g.humans).toEqual([]);
    expect(new Set(g.fallen.map((f) => f.name)).size).toBe(total);
  });
});

describe('time survived', () => {
  it('counts from joining the group to dying, and starts at 0 for the starting group', () => {
    const game = newGame('SURVIVED');
    expect(game.humans.every((h) => h.joinedAtTurn === 0)).toBe(true);
    expect(turnsSurvived({ joinedAtTurn: 4 }, 10)).toBe(6);
    expect(turnsSurvived({ joinedAtTurn: 12 }, 10)).toBe(0);
  });

  it('is recorded when a survivor dies, from the turn they joined', () => {
    const game = newGame('SURVIVED-DEATH');
    const [first, ...rest] = game.humans;
    if (!first) throw new Error('no survivor');
    const dying: Human = {
      ...first,
      joinedAtTurn: 5,
      stats: { ...first.stats, health: 0 },
    };
    const next: GameState = { ...game, turnsElapsed: 14, humans: [dying, ...rest] };
    removeDead(next);
    expect(next.fallen).toHaveLength(1);
    expect(next.fallen[0]?.survivedTurns).toBe(9);
  });
});

describe('a Clinic and stress', () => {
  /** h1 at their stress limit, with a Clinic at `level` and `medicine` in storage. */
  const breaking = (level: number, medicine: number, stats: Partial<Human['stats']> = {}) => {
    const g = editH1(start(), (h) => ({
      ...withStats(h, { stress: maxStress(h), ...stats }),
      inventory: [],
    }));
    return {
      ...g,
      baseInventory: addItem([], 'bandages', medicine),
      base: { ...g.base, facilities: ['clinic' as const], levels: { clinic: level } },
    };
  };

  it('uses a medicine to calm someone at the base who would break, 3 stress a level', () => {
    for (const level of [1, 2]) {
      const g = breaking(level, 2);
      const next = afterRemoveDead(g);
      const limit = maxStress(h1Of(g));
      expect(byId(next, 'h1')?.stats.stress).toBe(Math.max(0, limit - 3 * level));
      expect(countItem(next.baseInventory, 'bandages')).toBe(1);
      expect(next.log.at(-1)?.message).toMatch(/calmed at the Clinic/);
    }
  });

  it('can’t help without medicine, away from the base, or when something else kills them', () => {
    expect(byId(afterRemoveDead(breaking(1, 0)), 'h1')).toBeUndefined();
    const away = afterRemoveDead(onVisit(breaking(1, 2), ['h1']).game);
    expect(byId(away, 'h1')).toBeUndefined();
    const starved = afterRemoveDead(breaking(1, 2, { hunger: 0 }));
    expect(byId(starved, 'h1')).toBeUndefined();
    expect(countItem(starved.baseInventory, 'bandages')).toBe(2); // not wasted
  });
});
