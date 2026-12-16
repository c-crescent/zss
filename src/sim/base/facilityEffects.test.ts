import { FACILITY_EFFECTS, ITEMS, SURVIVAL_RULES, type FacilityId } from '@/content';
import { addItem, countItem, type Human } from '../humans';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { assignBuilder, startBuilding } from './building';
import {
  foodRestores,
  gardenCropsPerDay,
  restExtraStressRelief,
  gardenCropsThisTurn,
  gardenFirstHarvestTurn,
  restRecovery,
  restStamina,
} from './facilityEffects';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;

/** A new game with these facilities already built (at turn 0), and h1's stats changed. */
function withFacilities(facilities: FacilityId[], stats: Partial<Human['stats']> = {}): GameState {
  const game = newGame('FACILITIES');
  return {
    ...game,
    // A huge Static Defence so no attack interrupts the many-turn tests.
    base: {
      ...game.base,
      staticDefence: 100000,
      facilities,
      builtAtTurn: Object.fromEntries(facilities.map((f) => [f, 0])),
    },
    humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, stats: { ...h.stats, ...stats } } : h)),
  };
}

describe('Sleeping Area', () => {
  it('doubles the stamina survivors regain resting at the base', () => {
    const gain = (facilities: FacilityId[]) => {
      const g = withFacilities(facilities, { stamina: 0 });
      return h1(resolveTurn(g, [], {}, ['h1'])).stats.stamina;
    };
    expect(gain([])).toBe(15);
    expect(gain(['sleepingArea'])).toBe(30);
    expect(FACILITY_EFFECTS.sleepingArea.restStaminaMultiplier).toBe(2);
  });

  it('only helps at the base', () => {
    const g = withFacilities(['sleepingArea']);
    expect(restStamina(g, true, 15)).toBe(30);
    expect(restStamina(g, false, 15)).toBe(15);
    expect(restStamina(withFacilities([]), true, 15)).toBe(15);
  });

  /** withFacilities with a level 2 Sleeping Area. */
  const level2 = (stats: Partial<Human['stats']> = {}): GameState => {
    const g = withFacilities(['sleepingArea'], stats);
    return { ...g, base: { ...g.base, levels: { sleepingArea: 2 } } };
  };

  it('at level 2, restores 20% more than level 1 and eases 1 stress (resting alone eases none)', () => {
    expect(FACILITY_EFFECTS.sleepingArea.level2).toEqual({
      staminaMultiplier: 1.2,
      extraStressRelief: 1,
    });
    expect(restStamina(level2(), true, 15)).toBe(36); // 30 × 1.2
    expect(restStamina(level2(), false, 15)).toBe(15);
    expect(restExtraStressRelief(level2(), true)).toBe(1);
    expect(restExtraStressRelief(level2(), false)).toBe(0);
    expect(restExtraStressRelief(withFacilities(['sleepingArea']), true)).toBe(0); // level 1: none
    // Through a turn: stamina 0 → 36; stress 3 → 2 (just the Sleeping Area's 1).
    const next = h1(resolveTurn(level2({ stamina: 0, stress: 3 }), [], {}, ['h1']));
    expect(next.stats.stamina).toBe(36);
    expect(next.stats.stress).toBe(2);
  });

  it('eases nothing extra for survivors left idle, even at level 2', () => {
    const next = h1(resolveTurn(level2({ stamina: 50, stress: 3 })));
    expect(next.stats.stress).toBe(3);
  });
});

describe('Clinic', () => {
  /** withFacilities with a Clinic at `level`, h1 hurt and traumatised. */
  const clinic = (level: number): GameState => {
    const g = withFacilities(['clinic'], { health: 20, trauma: 3 });
    return { ...g, base: { ...g.base, levels: { clinic: level } } };
  };
  const rest = (g: GameState) => h1(resolveTurn(g, [], {}, ['h1'])).stats;

  it('heals 3 health on a rest at the base, and eases 1 trauma from level 2', () => {
    expect(FACILITY_EFFECTS.clinic.restHealth).toBe(3);
    expect(rest(withFacilities([], { health: 20, trauma: 3 }))).toMatchObject({
      health: 20,
      trauma: 3,
    });
    expect(rest(clinic(1))).toMatchObject({ health: 23, trauma: 3 });
    expect(rest(clinic(2))).toMatchObject({ health: 23, trauma: 2 });
  });

  it('does nothing for someone who is not resting', () => {
    const g = clinic(2);
    expect(h1(resolveTurn(g)).stats).toMatchObject({ health: 20, trauma: 3 });
  });

  it('never heals past the maximum or below no trauma', () => {
    const g = withFacilities(['clinic'], { trauma: 0 });
    const full = h1(g).stats.health;
    expect(h1(resolveTurn(g, [], {}, ['h1'])).stats.health).toBe(full);
    expect(
      h1(resolveTurn({ ...g, base: { ...g.base, levels: { clinic: 2 } } }, [], {}, ['h1'])).stats
        .trauma,
    ).toBe(0);
  });

  it('gives nothing away from the base or while feverish or critical', () => {
    const g = withFacilities(['clinic']);
    expect(restRecovery(g, false, false)).toEqual({ health: 0, trauma: 0 });
    expect(restRecovery(g, true, true)).toEqual({ health: 0, trauma: 0 });
    expect(restRecovery(g, true, false)).toEqual({ health: 3, trauma: 0 });
  });
});

describe('Dining Area', () => {
  /** h1 hungry at the base with only one tin of beans (25 hunger) to eat. */
  const hungry = (facilities: FacilityId[]): GameState => {
    const g = withFacilities(facilities, { hunger: 20 });
    return {
      ...g,
      humans: g.humans.map((h) => (h.id === 'h1' ? { ...h, inventory: [] } : h)),
      baseInventory: addItem([], 'cannedBeans', 1),
    };
  };

  it('makes food eaten at the base restore 20% more', () => {
    const without = h1(resolveTurn(hungry([]))).stats.hunger;
    const withDining = h1(resolveTurn(hungry(['diningArea']))).stats.hunger;
    expect(withDining - without).toBe(5); // 25 → 30
  });

  it('rounds, and only applies at the base', () => {
    const g = withFacilities(['diningArea']);
    expect(foodRestores(g, true, { hunger: 25 })).toEqual({ hunger: 30, thirst: 0 });
    expect(foodRestores(g, true, { hunger: 8, thirst: 10 })).toEqual({ hunger: 10, thirst: 12 });
    expect(foodRestores(g, false, { hunger: 25 })).toEqual({ hunger: 25, thirst: 0 });
    expect(foodRestores(withFacilities([]), true, { thirst: 30 })).toEqual({
      hunger: 0,
      thirst: 30,
    });
  });
});

describe('Garden', () => {
  const vegetables = (g: GameState) =>
    FACILITY_EFFECTS.garden.crops.reduce((n, crop) => n + countItem(g.baseInventory, crop), 0);

  /** A garden, an empty base, and survivors with plenty of their own food (so nobody eats from storage). */
  const gardenGame = (): GameState => {
    const g = withFacilities(['garden']);
    return {
      ...g,
      baseInventory: [],
      humans: g.humans.map((h) => ({
        ...h,
        inventory: addItem(addItem([], 'militaryRation', 30), 'waterJug', 30),
      })),
    };
  };

  it('gives nothing for 5 days, then about 0.8 vegetables a day at level 1', () => {
    let g = gardenGame();
    const first = 5 * TURNS_PER_DAY;
    expect(gardenFirstHarvestTurn(g)).toBe(first);
    const before = vegetables(g);
    for (let t = 0; t < first; t++) g = resolveTurn(g);
    expect(vegetables(g)).toBe(before);
    g = resolveTurn(g);
    expect(g.log.some((l) => /garden is ready to harvest/.test(l.message))).toBe(true);
    for (let t = 0; t < 19; t++) g = resolveTurn(g);
    // 20 turns from the first harvest (well inside a vegetable's 28-turn shelf life): 4 at level 1.
    expect(vegetables(g)).toBe(before + 4);
    // Logged once, not every turn.
    expect(g.log.filter((l) => /garden/.test(l.message))).toHaveLength(1);
  });

  it('feeds 2, 5 and 8 survivors at levels 1, 2 and 3', () => {
    // Each vegetable restores 10 hunger; a survivor loses 1 hunger a turn.
    const hungerPerVegetable = ITEMS.carrots.restores.hunger;
    const hungerPerSurvivorTurn = SURVIVAL_RULES.hungerPerTurn;
    for (const [level, survivors] of [
      [1, 2],
      [2, 5],
      [3, 8],
    ] as const) {
      let vegetablesMade = 0;
      for (let t = 0; t < 1000; t++) vegetablesMade += gardenCropsThisTurn(level, t);
      const fed = (vegetablesMade * hungerPerVegetable) / 1000 / hungerPerSurvivorTurn;
      expect(fed).toBeCloseTo(survivors, 5);
    }
    expect([1, 2, 3].map(gardenCropsPerDay)).toEqual([0.8, 2, 3.2]);
  });

  it('spreads whole vegetables evenly, never more than one a turn', () => {
    for (const level of [1, 2, 3]) {
      for (let t = 0; t < 200; t++) {
        expect(gardenCropsThisTurn(level, t)).toBeLessThanOrEqual(1);
      }
    }
    // Level 3 never goes two turns running without one.
    for (let t = 0; t < 200; t++) {
      expect(gardenCropsThisTurn(3, t) + gardenCropsThisTurn(3, t + 1)).toBeGreaterThanOrEqual(1);
    }
  });

  it('gives more at a higher level', () => {
    const made = (level: number) => {
      const g0 = gardenGame();
      let g: GameState = { ...g0, base: { ...g0.base, levels: { garden: level } } };
      const before = vegetables(g);
      for (let t = 0; t < 5 * TURNS_PER_DAY + 20; t++) g = resolveTurn(g);
      return vegetables(g) - before;
    };
    // 20 turns of harvest: 4, 10 and 16 vegetables.
    expect([made(1), made(2), made(3)]).toEqual([4, 10, 16]);
  });

  it('picks different vegetables over time', () => {
    let g = gardenGame();
    for (let t = 0; t < 5 * TURNS_PER_DAY + 40; t++) g = resolveTurn(g);
    const grown = FACILITY_EFFECTS.garden.crops.filter((c) => countItem(g.baseInventory, c) > 0);
    expect(grown.length).toBeGreaterThan(3);
  });

  it('counts the days from when it was finished being built', () => {
    let g = withFacilities([]);
    g = {
      ...g,
      baseInventory: addItem(addItem([], 'wood', 20), 'components', 20),
    };
    g = assignBuilder(startBuilding(g, 'garden'), 'garden', 'h1');
    while (!g.base.facilities.includes('garden')) g = resolveTurn(g);
    const builtAt = g.base.builtAtTurn.garden;
    expect(builtAt).toBe(g.turnsElapsed - 1); // finished during the last turn
    expect(gardenFirstHarvestTurn(g)).toBe((builtAt ?? 0) + 5 * TURNS_PER_DAY);
  });

  it('has no harvest without a garden, and saves when facilities were built', () => {
    expect(gardenFirstHarvestTurn(withFacilities([]))).toBeNull();
    const g = withFacilities(['garden', 'sleepingArea']);
    expect(deserialize(serialize(g))).toEqual(g);
  });
});

describe('Well', () => {
  it('adds a Water Bottle (40 thirst) to base storage three turns in four once built', () => {
    const start = (facilities: FacilityId[]): GameState => {
      const g = withFacilities(facilities);
      return {
        ...g,
        baseInventory: [],
        // Plenty of their own food and drink, so nobody takes from storage.
        humans: g.humans.map((h) => ({
          ...h,
          inventory: addItem(addItem([], 'militaryRation', 30), 'waterJug', 30),
        })),
      };
    };
    let g = start(['well']);
    for (let t = 0; t < 6; t++) g = resolveTurn(g);
    expect(countItem(g.baseInventory, 'waterBottle')).toBe(5); // all but turn 3
    expect(ITEMS.waterBottle.restores).toEqual({ thirst: 40 });
    // Bottles never spoil, so each turn's draw joins the same stack.
    expect(g.baseInventory.filter((s) => s.item === 'waterBottle')).toEqual([
      { item: 'waterBottle', quantity: 5 },
    ]);

    let two = start(['well']);
    two = { ...two, base: { ...two.base, levels: { well: 2 } } };
    for (let t = 0; t < 6; t++) two = resolveTurn(two);
    expect(countItem(two.baseInventory, 'waterBottle')).toBe(10);

    let none = start([]);
    for (let t = 0; t < 6; t++) none = resolveTurn(none);
    expect(countItem(none.baseInventory, 'waterBottle')).toBe(0);
  });
});

describe('starting packages', () => {
  it('record their facilities as built at turn 0', () => {
    const g = newGame('PKG-BUILT', undefined, 'chef');
    expect(g.base.builtAtTurn).toEqual({ kitchen: 0, diningArea: 0 });
  });

  it('start a facility at level 1, and Static Defence at full strength for its level', () => {
    expect(newGame('PKG-LV', undefined, 'chef').base.levels).toEqual({ kitchen: 1, diningArea: 1 });
    expect(newGame('PKG-LV', undefined, 'greenThumb').base.levels).toEqual({ garden: 2 });
    const fort = newGame('PKG-LV', undefined, 'fortress');
    expect(fort.base.levels).toEqual({ staticDefence: 1 });
    expect(fort.base.staticDefence).toBe(100);
  });
});
