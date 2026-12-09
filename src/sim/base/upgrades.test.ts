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
 * These tests give the Kitchen (wood 6, components 6, machine parts 2; 8
 * turns; really max level 2) a max level of 3 for the duration of each test,
 * to try more than one upgrade.
 */
const kitchenDef = FACILITIES.kitchen as { maxLevel?: number };
const realKitchenMax = FACILITIES.kitchen.maxLevel;
beforeEach(() => {
  kitchenDef.maxLevel = 3;
});
afterEach(() => {
  kitchenDef.maxLevel = realKitchenMax;
});

/** A game with a built Kitchen (level 1) and the Generator its upgrades need, plenty of materials, and nothing under way. */
function withKitchen(): GameState {
  const game = newGame('UPGRADES');
  return {
    ...game,
    base: {
      ...game.base,
      staticDefence: 100000,
      facilities: ['kitchen', 'generator'],
      builtAtTurn: { kitchen: 0, generator: 0 },
      levels: { kitchen: 1, generator: 1 },
    },
    baseInventory: addItem(addItem(addItem([], 'wood', 40), 'components', 40), 'machineParts', 20),
  };
}

describe('facility levels', () => {
  it('defaults every facility to one level', () => {
    kitchenDef.maxLevel = realKitchenMax;
    for (const id of Object.keys(FACILITIES) as FacilityId[])
      expect(maxLevel(id)).toBe(
        (
          {
            clinic: 2,
            staticDefence: 10,
            logistics: 5,
            kitchen: 2,
            watchtower: 2,
            sleepingArea: 2,
            trainingArea: 2,
            garden: 3,
            well: 2,
            latrine: 2,
            workshop: 2,
            diningArea: 2,
            generator: 2,
          } as Partial<Record<FacilityId, number>>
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
    g = assignBuilder(startBuilding(g, 'garden'), 'garden', 'h1');
    while (!g.base.facilities.includes('garden')) g = resolveTurn(g);
    expect(g.base.levels.garden).toBe(1);
    expect(newGame('PKG', undefined, 'chef').base.levels).toEqual({ kitchen: 1, diningArea: 1 });
  });
});

describe('upgrading', () => {
  it('costs half the materials and takes half the time, rounded up', () => {
    expect(BASE_RULES.upgradeDivisor).toBe(2);
    expect(constructionCost('kitchen')).toEqual({ wood: 6, components: 6, machineParts: 2 });
    expect(constructionCost('kitchen', 2)).toEqual({ wood: 3, components: 3, machineParts: 1 });
    // Odd amounts round up: the Storage Area (8 wood, 6 components, 4 electronic parts) needs 4, 3 and 2; the Watchtower (12 wood, 4 components) 6 and 2.
    expect(constructionCost('logistics', 2)).toEqual({
      wood: 4,
      components: 3,
      electronicParts: 2,
    });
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
    expect(g.base.facilities).toEqual(['kitchen', 'generator']); // not added twice
    expect(g.base.builtAtTurn.kitchen).toBe(0); // still when it was first built
    expect(deserialize(serialize(g))).toEqual(g);
  });

  it('stops at the max level', () => {
    const g = { ...withKitchen(), base: { ...withKitchen().base, levels: { kitchen: 3 } } };
    expect(canUpgrade(g, 'kitchen')).toMatch(/highest level/);
    expect(startUpgrade(g, 'kitchen')).toBe(g);
  });

  it('refuses facilities that aren’t built, only have one level, or lack materials', () => {
    expect(canUpgrade(withKitchen(), 'diningArea')).toMatch(/isn't built/);
    kitchenDef.maxLevel = 1; // every real facility has an upgrade now
    expect(canUpgrade(withKitchen(), 'kitchen')).toMatch(/highest level/);
    kitchenDef.maxLevel = 3;
    const poor = { ...withKitchen(), baseInventory: [] };
    expect(canUpgrade(poor, 'kitchen')).toMatch(
      /^Needs 3 Wood, 3 Components, 1 Machine Parts more/,
    );
  });

  it('doesn’t take a facility slot, and gives the materials back if cancelled', () => {
    const g = startUpgrade(withKitchen(), 'kitchen');
    expect(facilitySlotsUsed(g)).toBe(2); // the Kitchen and the Generator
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
          { facility: 'garden' as const, toLevel: 2, builderId: null, workDone: 0, spent: {} },
        ],
      },
    };
    expect(() => deserialize(serialize(notBuilt))).toThrow();
    const tooHigh = { ...g, base: { ...g.base, levels: { kitchen: 4 } } };
    expect(() => deserialize(serialize(tooHigh))).toThrow();
  });
});

describe('upgrade requirements', () => {
  it('lets the Kitchen go up to level 2 only once a Generator is built', () => {
    kitchenDef.maxLevel = realKitchenMax;
    expect(maxLevel('kitchen')).toBe(2);
    const g = withKitchen();
    expect(canUpgrade(g, 'kitchen')).toBeNull();
    const noPower = {
      ...g,
      base: { ...g.base, facilities: ['kitchen' as const], levels: { kitchen: 1 } },
    };
    expect(canUpgrade(noPower, 'kitchen')).toBe('Upgrading the Kitchen needs a Generator first.');
    expect(startUpgrade(noPower, 'kitchen')).toBe(noPower);
  });
});
