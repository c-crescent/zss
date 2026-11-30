import { BASE_STARTING_SUPPLIES, FACILITIES, FACILITY_IDS, SKILL_IDS } from '@/content';
import { addItem, countItem, statMax, type Human } from '../humans';
import { canAssign } from '../missions';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  assignBuilder,
  buildTime,
  canAssignBuilder,
  canBuild,
  cancelConstruction,
  constructionTurnsLeft,
  facilitySlotsUsed,
  materialBreakdown,
  materialsAtBase,
  startBuilding,
} from './building';

const MATERIALS = ['wood', 'components', 'machineParts', 'electronicParts'];

/** A game with exactly these materials in the base, survivors carrying nothing, Engineering 1. */
function withMaterials(materials: Record<string, number>): GameState {
  const game = newGame('BUILD');
  let baseInventory = game.baseInventory.filter((s) => !MATERIALS.includes(s.item));
  for (const [m, n] of Object.entries(materials)) {
    baseInventory = addItem(baseInventory, m as 'wood', n);
  }
  const humans = game.humans.map((h) => withEngineering({ ...h, inventory: [] }, 1));
  return { ...game, baseInventory, humans };
}

/** A survivor whose Engineering skill is exactly `value` (Intelligence + trained ranks). */
function withEngineering(h: Human, value: number): Human {
  const intelligence = Math.min(10, value);
  const trained = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
  const changed: Human = {
    ...h,
    attributes: { ...h.attributes, intelligence },
    trainedSkills: { ...trained, engineering: value - intelligence },
  };
  // Fewer skills can lower max stamina: keep their stamina within it.
  const stamina = Math.min(h.stats.stamina, statMax(changed, 'stamina'));
  return { ...changed, stats: { ...changed.stats, stamina } };
}

const latrine = (game: GameState) => game.base.construction.find((c) => c.facility === 'latrine');

describe('a new base', () => {
  it('starts named Base, with 10 survivor slots, no Static Defence and no facilities', () => {
    expect(newGame('BUILD').base).toEqual({
      name: 'Base',
      survivorSlots: 10,
      staticDefence: 0,
      facilities: [],
      builtAtTurn: {},
      levels: {},
      construction: [],
      cooking: null,
      traineeId: null,
      generator: { on: true, fuelTurns: 0 },
    });
  });

  it('starts with construction materials', () => {
    const have = materialsAtBase(newGame('BUILD'));
    const { minEach } = BASE_STARTING_SUPPLIES.materials;
    expect(have.wood).toBeGreaterThanOrEqual(minEach);
    expect(have.components).toBeGreaterThanOrEqual(minEach);
  });
});

describe('starting a build', () => {
  it('needs the materials at the base, and says what is missing', () => {
    const game = withMaterials({ wood: 5 }); // latrine needs 6 wood, 2 components
    expect(canBuild(game, 'latrine')).toBe('Needs 1 Wood, 2 Components more at the base.');
    expect(canBuild(withMaterials({ wood: 6, components: 2 }), 'latrine')).toBeNull();
  });

  it('uses up the materials, and starts with no builder', () => {
    const game = startBuilding(withMaterials({ wood: 10, components: 3 }), 'latrine');
    expect(countItem(game.baseInventory, 'wood')).toBe(4);
    expect(countItem(game.baseInventory, 'components')).toBe(1);
    expect(latrine(game)).toEqual({
      facility: 'latrine',
      toLevel: 1,
      builderId: null,
      workDone: 0,
      spent: { wood: 6, components: 2 },
    });
  });

  it('leaves out materials carried by survivors who are away', () => {
    const game = withMaterials({ wood: 4 });
    const carrying = {
      ...game,
      humans: game.humans.map((h, i) =>
        i === 0 ? { ...h, inventory: addItem([], 'wood', 5) } : h,
      ),
    };
    const away = resolveTurn(carrying, [
      { kind: 'visit', locationId: carrying.locations[0]?.id ?? '', humanIds: ['h1'] },
    ]);
    expect(materialBreakdown(away).wood).toMatchObject({ stored: 4, carried: 0 });
  });

  it('counts materials carried by survivors at the base, using the base first', () => {
    const game = withMaterials({ wood: 4, components: 2 });
    const [first, ...rest] = game.humans;
    if (!first) throw new Error('no survivor');
    const carrying = {
      ...game,
      humans: [{ ...first, inventory: addItem([], 'wood', 5) }, ...rest],
    };
    expect(materialsAtBase(carrying).wood).toBe(9);
    expect(materialBreakdown(carrying).wood).toEqual({ stored: 4, carried: 5, total: 9 });

    const next = startBuilding(carrying, 'latrine'); // 6 wood: 4 from base, 2 from survivor
    expect(countItem(next.baseInventory, 'wood')).toBe(0);
    expect(countItem(next.humans[0]?.inventory ?? [], 'wood')).toBe(3);
  });

  it('builds each facility only once, into 10 slots for 12 facilities', () => {
    let game = withMaterials({ wood: 999, components: 999, machineParts: 99, electronicParts: 99 });
    game = startBuilding(game, 'latrine');
    expect(canBuild(game, 'latrine')).toMatch(/already being built/);
    for (const id of FACILITY_IDS.filter((f) => f !== 'latrine').slice(0, 9)) {
      game = startBuilding(game, id);
    }
    expect(facilitySlotsUsed(game)).toBe(10);
    const eleventh = FACILITY_IDS.find(
      (id) => !game.base.construction.some((c) => c.facility === id),
    );
    if (!eleventh) throw new Error('need 12 facilities');
    expect(canBuild(game, eleventh)).toMatch(/All 10 facility slots/);
  });
});

describe('builders', () => {
  it('makes no progress without a builder', () => {
    let game = startBuilding(withMaterials({ wood: 6, components: 2 }), 'latrine');
    for (let i = 0; i < 10; i++) game = resolveTurn(game);
    expect(latrine(game)?.workDone).toBe(0);
    const c = latrine(game);
    if (!c) throw new Error('construction missing');
    expect(constructionTurnsLeft(game, c)).toBeNull();
    expect(game.base.facilities).toEqual([]);
  });

  it('progresses one turn of work per turn with a builder, then finishes', () => {
    let game = startBuilding(withMaterials({ wood: 6, components: 2 }), 'latrine');
    game = assignBuilder(game, 'latrine', 'h1');
    const needed = FACILITIES.latrine.buildTurns; // Engineering 1: no reduction
    for (let i = 1; i < needed; i++) {
      game = resolveTurn(game);
      const c = latrine(game);
      if (!c) throw new Error('finished too early');
      expect(constructionTurnsLeft(game, c)).toBe(needed - i);
    }
    game = resolveTurn(game);
    expect(game.base.construction).toEqual([]);
    expect(game.base.facilities).toEqual(['latrine']);
    expect(canBuild(game, 'latrine')).toMatch(/already built/);
  });

  it('takes 1 turn off for every 5 Engineering, rounded down, to a minimum of 1', () => {
    const h = newGame('BUILD').humans[0];
    if (!h) throw new Error('no survivor');
    const turnsFor = (eng: number) => buildTime('clinic', withEngineering(h, eng)).result;
    const base = FACILITIES.clinic.buildTurns; // 12
    expect(turnsFor(4)).toBe(base);
    expect(turnsFor(5)).toBe(base - 1);
    expect(turnsFor(12)).toBe(base - 2); // ⌊12 ÷ 5⌋ = 2
    expect(turnsFor(20)).toBe(base - 4);
    expect(buildTime('latrine', withEngineering(h, 20)).result).toBe(1); // 4 − 4 = 0 → 1
    expect(buildTime('clinic', withEngineering(h, 12)).working).toBe('12 − ⌊12 ÷ 5⌋');
  });

  it('finishes sooner with a skilled builder', () => {
    let game = startBuilding(withMaterials({ wood: 6, components: 2 }), 'latrine');
    const [first, ...rest] = game.humans;
    if (!first) throw new Error('no survivor');
    game = { ...game, humans: [withEngineering(first, 10), ...rest] };
    game = assignBuilder(game, 'latrine', 'h1'); // 4 − 2 = 2 turns
    game = resolveTurn(resolveTurn(game));
    expect(game.base.facilities).toEqual(['latrine']);
  });

  it('allows only one builder per construction, and one construction per builder', () => {
    let game = withMaterials({ wood: 20, components: 10 });
    game = startBuilding(startBuilding(game, 'latrine'), 'garden');
    game = assignBuilder(game, 'latrine', 'h1');
    game = assignBuilder(game, 'latrine', 'h2'); // replaces h1
    expect(latrine(game)?.builderId).toBe('h2');
    expect(canAssignBuilder(game, 'garden', 'h2')).toMatch(/already building the Latrine/);
    expect(canAssignBuilder(game, 'garden', 'h1')).toBeNull();
  });

  it('keeps builders at the base: no missions while building', () => {
    let game = startBuilding(withMaterials({ wood: 6, components: 2 }), 'latrine');
    game = assignBuilder(game, 'latrine', 'h1');
    const locationId = game.locations[0]?.id ?? '';
    expect(canAssign(game, 'h1', locationId, 'scout')).toMatch(/building the Latrine/);
    expect(resolveTurn(game, [{ kind: 'scout', locationId, humanIds: ['h1'] }]).missions).toEqual(
      [],
    );
  });

  it('will not take a survivor who is away as builder', () => {
    let game = startBuilding(withMaterials({ wood: 6, components: 2 }), 'latrine');
    const locationId = game.locations[0]?.id ?? '';
    game = {
      ...game,
      locations: game.locations.map((l, i) => (i === 0 ? { ...l, distance: 3 } : l)),
    };
    game = resolveTurn(game, [{ kind: 'scout', locationId, humanIds: ['h1'] }]);
    expect(canAssignBuilder(game, 'latrine', 'h1')).toMatch(/away/);
  });
});

describe('cancelling', () => {
  it('gives every material back to the base and frees the slot', () => {
    const start = withMaterials({ wood: 10, components: 3 });
    let game = startBuilding(start, 'latrine');
    game = assignBuilder(game, 'latrine', 'h1');
    game = resolveTurn(game); // some work done
    game = cancelConstruction(game, 'latrine');
    expect(game.base.construction).toEqual([]);
    expect(countItem(game.baseInventory, 'wood')).toBe(10);
    expect(countItem(game.baseInventory, 'components')).toBe(3);
    expect(facilitySlotsUsed(game)).toBe(0);
    expect(canBuild(game, 'latrine')).toBeNull();
  });

  it('returns materials taken from survivors to the base', () => {
    const game = withMaterials({ components: 2 });
    const [first, ...rest] = game.humans;
    if (!first) throw new Error('no survivor');
    let g: GameState = {
      ...game,
      humans: [{ ...first, inventory: addItem([], 'wood', 6) }, ...rest],
    };
    g = cancelConstruction(startBuilding(g, 'latrine'), 'latrine');
    expect(countItem(g.baseInventory, 'wood')).toBe(6);
    expect(countItem(g.humans[0]?.inventory ?? [], 'wood')).toBe(0);
  });
});

describe('saves', () => {
  it('saves and loads construction with its builder', () => {
    let game = startBuilding(withMaterials({ wood: 6, components: 2 }), 'latrine');
    game = resolveTurn(assignBuilder(game, 'latrine', 'h1'));
    expect(deserialize(serialize(game))).toEqual(game);
  });
});
