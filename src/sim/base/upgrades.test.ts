import { BASE_RULES, FACILITIES, type FacilityId } from '@/content';
import { addItem, countItem } from '../humans';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  assignBuilder,
  baseBuildTurns,
  buildTime,
  canBuild,
  canUpgrade,
  cancelConstruction,
  constructionCost,
  facilitySlotsUsed,
  facilityLevel,
  maxLevel,
  startBuilding,
  startUpgrade,
} from './building';

/**
 * No facility has more than one level yet, so these tests give the Kitchen
 * (wood 6, components 6, machine parts 2; 8 turns) a max level of 3 for the
 * duration of each test.
 */
const kitchenDef = FACILITIES.kitchen as { maxLevel?: number };
beforeEach(() => {
  kitchenDef.maxLevel = 3;
});
afterEach(() => {
  delete kitchenDef.maxLevel;
});

/** A game with a built Kitchen (level 1), plenty of materials, and nothing under way. */
function withKitchen(): GameState {
  const game = newGame('UPGRADES');
  return {
    ...game,
    base: {
      ...game.base,
      staticDefence: 100000,
      facilities: ['kitchen'],
      builtAtTurn: { kitchen: 0 },
      levels: { kitchen: 1 },
    },
    baseInventory: addItem(addItem(addItem([], 'wood', 40), 'components', 40), 'machineParts', 20),
  };
}

describe('facility levels', () => {
  it('defaults every facility to one level', () => {
    delete kitchenDef.maxLevel;
    for (const id of Object.keys(FACILITIES) as FacilityId[])
      expect(maxLevel(id)).toBe(
        (
          { clinic: 2, parkingArea: 3, staticDefence: 10, logistics: 5 } as Partial<
            Record<FacilityId, number>
          >
        )[id] ?? 1,
      );
  });

  it('is 0 before a facility is built, 1 once built', () => {
    const game = newGame('UPGRADES');
    expect(facilityLevel(game, 'kitchen')).toBe(0);
    expect(facilityLevel(withKitchen(), 'kitchen')).toBe(1);
  });

  it('sets level 1 when a facility is finished, and for starting packages', () => {
    let g: GameState = {
      ...withKitchen(),
      base: { ...withKitchen().base, facilities: [], levels: {} },
    };
    g = assignBuilder(startBuilding(g, 'latrine'), 'latrine', 'h1');
    while (!g.base.facilities.includes('latrine')) g = resolveTurn(g);
    expect(g.base.levels.latrine).toBe(1);
    expect(newGame('PKG', undefined, 'chef').base.levels).toEqual({ kitchen: 1 });
  });
});

describe('upgrading', () => {
  it('costs half the materials and takes half the time, rounded up', () => {
    expect(BASE_RULES.upgradeDivisor).toBe(2);
    expect(constructionCost('kitchen')).toEqual({ wood: 6, components: 6, machineParts: 2 });
    expect(constructionCost('kitchen', 2)).toEqual({ wood: 3, components: 3, machineParts: 1 });
    // Odd amounts round up: the Watchtower (15 wood, 4 components) would need 8 and 2.
    expect(constructionCost('watchtower', 2)).toEqual({ wood: 8, components: 2 });
    expect(baseBuildTurns('kitchen')).toBe(8);
    expect(baseBuildTurns('kitchen', 2)).toBe(4);
    expect(baseBuildTurns('sleepingArea', 2)).toBe(3); // 6 → 3
    expect(baseBuildTurns('watchtower', 2)).toBe(Math.ceil(FACILITIES.watchtower.buildTurns / 2));
    expect(buildTime('kitchen', null, 2).result).toBe(4);
  });

  it('uses the upgrade materials, needs a builder, and raises the level when done', () => {
    const g0 = withKitchen();
    expect(canUpgrade(g0, 'kitchen')).toBeNull();
    let g = startUpgrade(g0, 'kitchen');
    expect(countItem(g.baseInventory, 'wood')).toBe(37);
    expect(g.base.construction).toEqual([
      {
        facility: 'kitchen',
        toLevel: 2,
        builderId: null,
        workDone: 0,
        spent: { wood: 3, components: 3, machineParts: 1 },
      },
    ]);
    expect(canUpgrade(g, 'kitchen')).toMatch(/already being upgraded/);
    // The Kitchen still works (stays built) while it's upgraded.
    expect(facilityLevel(g, 'kitchen')).toBe(1);

    g = assignBuilder(g, 'kitchen', 'h1');
    let turns = 0;
    while (g.base.construction.length > 0) {
      g = resolveTurn(g);
      turns += 1;
    }
    expect(turns).toBeLessThanOrEqual(4);
    expect(facilityLevel(g, 'kitchen')).toBe(2);
    expect(g.base.facilities).toEqual(['kitchen']); // not added twice
    expect(g.base.builtAtTurn.kitchen).toBe(0); // still when it was first built
    expect(deserialize(serialize(g))).toEqual(g);
  });

  it('stops at the max level', () => {
    const g = { ...withKitchen(), base: { ...withKitchen().base, levels: { kitchen: 3 } } };
    expect(canUpgrade(g, 'kitchen')).toMatch(/highest level/);
    expect(startUpgrade(g, 'kitchen')).toBe(g);
  });

  it('refuses facilities that aren’t built, only have one level, or lack materials', () => {
    expect(canUpgrade(withKitchen(), 'latrine')).toMatch(/isn't built/);
    const withLatrine = {
      ...withKitchen(),
      base: { ...withKitchen().base, facilities: ['latrine' as const], levels: { latrine: 1 } },
    };
    expect(canUpgrade(withLatrine, 'latrine')).toMatch(/highest level/);
    const poor = { ...withKitchen(), baseInventory: [] };
    expect(canUpgrade(poor, 'kitchen')).toMatch(
      /^Needs 3 Wood, 3 Components, 1 Machine Parts more/,
    );
  });

  it('doesn’t take a facility slot, and gives the materials back if cancelled', () => {
    const g = startUpgrade(withKitchen(), 'kitchen');
    expect(facilitySlotsUsed(g)).toBe(1);
    expect(canBuild(g, 'kitchen')).toMatch(/already built/);
    const cancelled = cancelConstruction(g, 'kitchen');
    expect(cancelled.base.construction).toEqual([]);
    expect(countItem(cancelled.baseInventory, 'wood')).toBe(40);
    expect(facilityLevel(cancelled, 'kitchen')).toBe(1);
  });

  it('saves an upgrade in progress, and rejects impossible ones', () => {
    const g = startUpgrade(withKitchen(), 'kitchen');
    expect(deserialize(serialize(g))).toEqual(g);
    const notBuilt = {
      ...g,
      base: {
        ...g.base,
        construction: [
          { facility: 'latrine' as const, toLevel: 2, builderId: null, workDone: 0, spent: {} },
        ],
      },
    };
    expect(() => deserialize(serialize(notBuilt))).toThrow();
    const tooHigh = { ...g, base: { ...g.base, levels: { kitchen: 4 } } };
    expect(() => deserialize(serialize(tooHigh))).toThrow();
  });
});
