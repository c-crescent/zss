import { CONSTRUCTION_MATERIALS, FACILITIES, FACILITY_EFFECTS } from '@/content';
import { addItem, countItem, type InventoryStack } from '../humans';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  assignBuilder,
  canUpgrade,
  facilityLevel,
  facilitySlotsUsed,
  staticDefenceMax,
  startBuilding,
  startUpgrade,
} from './building';
import {
  canRepairDefence,
  repairablePoints,
  repairCost,
  repairStalledBy,
  startDefenceRepair,
} from './staticDefence';

const FX = FACILITY_EFFECTS.staticDefence;

/** `n` of every construction material. */
const materials = (n: number): InventoryStack[] =>
  CONSTRUCTION_MATERIALS.reduce<InventoryStack[]>((items, m) => addItem(items, m, n), []);

/**
 * A run with no events able to end it before `turnsElapsed` 0..a few days in,
 * a Static Defence at `level` with `points` left, and `stock` of each material
 * in base storage (nobody carries any).
 */
function built(level: number, points: number, stock = 200): GameState {
  const game = newGame('DEFENCE');
  return {
    ...game,
    humans: game.humans.map((h) => ({
      ...h,
      inventory: h.inventory.filter(
        (s) => !(CONSTRUCTION_MATERIALS as readonly string[]).includes(s.item),
      ),
    })),
    baseInventory: materials(stock),
    base: {
      ...game.base,
      facilities: ['staticDefence'],
      builtAtTurn: { staticDefence: 0 },
      levels: { staticDefence: level },
      staticDefence: points,
    },
  };
}

const total = (g: GameState, m: (typeof CONSTRUCTION_MATERIALS)[number]) =>
  countItem(g.baseInventory, m);

describe('Static Defence content', () => {
  it('has 10 levels of 100 points, repaired 100 a turn for 10 of each material, Wood a quarter less', () => {
    expect(FACILITIES.staticDefence.maxLevel).toBe(10);
    expect(FX.pointsPerLevel).toBe(100);
    expect(FX.repairPerTurn).toBe(100);
    expect(FX.repairPerTurn / FX.repairPointsPerMaterial).toBe(10);
    expect(FX.repairMaterialFactor).toEqual({ wood: 0.75 });
  });
});

describe('building and upgrading', () => {
  it('starts at 0, and each level built adds 100 at full strength', () => {
    let g = newGame('DEFENCE');
    g = { ...g, baseInventory: materials(100), base: { ...g.base } };
    expect(staticDefenceMax(g)).toBe(0);
    g = assignBuilder(startBuilding(g, 'staticDefence'), 'staticDefence', 'h1');
    for (let i = 0; i < 20 && g.base.construction.length > 0; i++) g = resolveTurn(g);
    expect(facilityLevel(g, 'staticDefence')).toBe(1);
    expect(g.base.staticDefence).toBe(100);
    g = assignBuilder(startUpgrade(g, 'staticDefence'), 'staticDefence', 'h1');
    for (let i = 0; i < 20 && g.base.construction.length > 0; i++) g = resolveTurn(g);
    expect(facilityLevel(g, 'staticDefence')).toBe(2);
    expect(g.base.staticDefence).toBe(200);
    expect(staticDefenceMax(g)).toBe(200);
  });

  it('can’t be upgraded while damaged: repair it first', () => {
    expect(canUpgrade(built(1, 100), 'staticDefence')).toBeNull();
    expect(canUpgrade(built(1, 60), 'staticDefence')).toBe('Repair the Static Defence first.');
    expect(canUpgrade(built(10, 1000), 'staticDefence')).toMatch(/highest level/);
  });
});

describe('canRepairDefence', () => {
  it('needs it built, damaged, not already busy, and at least 1 of each material', () => {
    expect(canRepairDefence(newGame('DEFENCE'))).toMatch(/isn't built/);
    expect(canRepairDefence(built(1, 100))).toMatch(/isn't damaged/);
    expect(canRepairDefence(built(1, 50))).toBeNull();
    expect(canRepairDefence(built(1, 50, 0))).toMatch(/^Needs 1 Wood/);
    const repairing = startDefenceRepair(built(1, 50));
    expect(canRepairDefence(repairing)).toMatch(/already being repaired/);
    expect(canUpgrade(repairing, 'staticDefence')).toMatch(/already being repaired/);
  });

  it('adds a repair job with no builder that takes no facility slot', () => {
    const g = startDefenceRepair(built(1, 50));
    expect(g.base.construction).toEqual([
      {
        facility: 'staticDefence',
        toLevel: 1,
        builderId: null,
        workDone: 0,
        spent: {},
        repair: true,
      },
    ]);
    expect(facilitySlotsUsed(g)).toBe(1);
    expect(deserialize(serialize(g))).toEqual(g);
  });
});

describe('repairing', () => {
  it('costs 1 of each material per 10 points, Wood a quarter less, rounded up', () => {
    expect(repairCost(100)).toEqual({
      wood: 8, // 7.5
      components: 10,
      machineParts: 10,
      electronicParts: 10,
    });
    expect(repairCost(40).wood).toBe(3);
    expect(repairCost(25)).toMatchObject({ wood: 2, components: 3 }); // 1.875 and 2.5
    expect(repairCost(1).wood).toBe(1);
  });

  it('goes further on the same Wood: 3 Wood pays for 40 points', () => {
    const start = built(2, 0);
    const g: GameState = {
      ...start,
      // Stacks hold up to 99, so drop every Wood stack and add exactly 3.
      baseInventory: addItem(
        start.baseInventory.filter((s) => s.item !== 'wood'),
        'wood',
        3,
      ),
    };
    expect(repairablePoints(g)).toBe(40);
    const next = resolveTurn(assignBuilder(startDefenceRepair(g), 'staticDefence', 'h1'));
    expect(next.base.staticDefence).toBe(40);
    expect(total(next, 'wood')).toBe(0);
    expect(total(next, 'components')).toBe(196);
  });

  it('restores 100 a turn with a builder at the base, using materials, then ends', () => {
    let g = assignBuilder(startDefenceRepair(built(3, 50)), 'staticDefence', 'h1');
    g = resolveTurn(g);
    expect(g.base.staticDefence).toBe(150);
    expect(total(g, 'wood')).toBe(192); // 8 for 100 points
    expect(total(g, 'components')).toBe(190);
    g = resolveTurn(resolveTurn(g));
    expect(g.base.staticDefence).toBe(300);
    expect(total(g, 'electronicParts')).toBe(175); // 10 + 10 + 5
    expect(g.base.construction).toEqual([]);
    expect(g.log.some((e) => /finished repairing the Static Defence \(300\)/.test(e.message))).toBe(
      true,
    );
  });

  it('does nothing without a builder', () => {
    const g = resolveTurn(startDefenceRepair(built(1, 50)));
    expect(g.base.staticDefence).toBe(50);
    expect(total(g, 'wood')).toBe(200);
  });

  it('goes only as far as the materials allow, then waits', () => {
    let g = assignBuilder(startDefenceRepair(built(2, 0, 3)), 'staticDefence', 'h1');
    expect(repairablePoints(g)).toBe(30);
    g = resolveTurn(g);
    expect(g.base.staticDefence).toBe(30);
    expect(total(g, 'wood')).toBe(0);
    g = resolveTurn(g);
    expect(g.base.staticDefence).toBe(30);
    expect(g.base.construction).toHaveLength(1); // still waiting for materials
    expect(repairStalledBy(g)).toMatch(/^Needs 1 Wood, 1 Components, .* more at the base\.$/);
  });

  it('isn’t stalled while it has a set of materials, or once at full strength', () => {
    expect(repairStalledBy(built(2, 50))).toBeNull();
    expect(repairStalledBy(built(2, 200, 0))).toBeNull();
  });

  it('carries on with any builder, using what anyone at the base carries', () => {
    // Base storage has no Electronic Parts; only the first builder carries some.
    const start = built(2, 0);
    let g: GameState = {
      ...start,
      baseInventory: start.baseInventory.filter((s) => s.item !== 'electronicParts'),
      humans: start.humans.map((h, i) =>
        i === 0 ? { ...h, inventory: addItem(h.inventory, 'electronicParts', 20) } : h,
      ),
    };
    g = resolveTurn(assignBuilder(startDefenceRepair(g), 'staticDefence', 'h1'));
    expect(g.base.staticDefence).toBe(100);
    // Swap builders: the first one is still at the base, so the repair goes on.
    g = assignBuilder(assignBuilder(g, 'staticDefence', null), 'staticDefence', 'h2');
    expect(repairStalledBy(g)).toBeNull();
    g = resolveTurn(g);
    expect(g.base.staticDefence).toBe(200);
  });
});
