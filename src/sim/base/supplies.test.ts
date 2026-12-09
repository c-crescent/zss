import {
  BASE_STARTING_SUPPLIES,
  CONSTRUCTION_MATERIALS,
  COOKING_RULES,
  FACILITY_EFFECTS,
  FINDABLE_ITEM_IDS,
  ITEMS,
  STARTING_PACKAGE_IDS,
  itemDef,
  type ItemId,
  type StartingPackageId,
} from '@/content';
import { countItem, fullName, recruitCandidates, type InventoryStack } from '../humans';
import { newGame } from '../newGame';
import { deserialize, serialize } from '../save';
import { resolveTurn } from '../turn';
import { rollStartingPackage, startingBaseInventory, startingPackageOffer } from './supplies';

const SEEDS = Array.from({ length: 200 }, (_, i) => `SUPPLIES-${i}`);
const isMaterial = (id: ItemId) => (CONSTRUCTION_MATERIALS as readonly ItemId[]).includes(id);
const MEALS = Object.values(COOKING_RULES.meals) as ItemId[];

/** The items (not materials) in an inventory, by category. */
function byCategory(inv: readonly InventoryStack[]) {
  const items = inv.filter((s) => !isMaterial(s.item)).map((s) => s.item);
  const of = (c: string) => items.filter((i) => ITEMS[i].category === c);
  const food = of('food').map((i) => itemDef(i));
  return {
    items,
    weapons: of('weapon'),
    medicines: of('medicine'),
    food: of('food'),
    hungerFoods: food.filter(
      (d) => d.category === 'food' && (d.restores.hunger ?? 0) >= (d.restores.thirst ?? 0),
    ),
    thirstFoods: food.filter(
      (d) => d.category === 'food' && (d.restores.thirst ?? 0) > (d.restores.hunger ?? 0),
    ),
  };
}

describe('startingBaseInventory', () => {
  it('is the same for the same seed, differs between seeds, and is what a run starts with', () => {
    expect(startingBaseInventory('SAME')).toEqual(startingBaseInventory('SAME'));
    expect(newGame('SAME').baseInventory).toEqual(startingBaseInventory('SAME'));
    const distinct = new Set(
      SEEDS.slice(0, 20).map((s) => JSON.stringify(startingBaseInventory(s))),
    );
    expect(distinct.size).toBe(20);
  });

  it('has 3 different weapons, 3 medicines, 3 hunger foods and 3 thirst foods, 1 each', () => {
    for (const seed of SEEDS) {
      const inv = startingBaseInventory(seed);
      const c = byCategory(inv);
      expect(c.items).toHaveLength(12);
      expect(new Set(c.items).size).toBe(12); // all different
      expect(c.weapons).toHaveLength(BASE_STARTING_SUPPLIES.weapons);
      expect(c.medicines).toHaveLength(BASE_STARTING_SUPPLIES.medicines);
      expect(c.hungerFoods).toHaveLength(BASE_STARTING_SUPPLIES.hungerFoods);
      expect(c.thirstFoods).toHaveLength(BASE_STARTING_SUPPLIES.thirstFoods);
      for (const s of inv.filter((x) => !isMaterial(x.item))) {
        expect(s.quantity).toBe(1);
        expect(MEALS).not.toContain(s.item);
      }
    }
  });

  it('has 60 materials, at least 10 of each, spread differently between seeds', () => {
    const spreads = new Set<string>();
    for (const seed of SEEDS) {
      const inv = startingBaseInventory(seed);
      const amounts = CONSTRUCTION_MATERIALS.map((m) => countItem(inv, m));
      for (const n of amounts) expect(n).toBeGreaterThanOrEqual(10);
      expect(amounts.reduce((a, b) => a + b, 0)).toBe(60);
      spreads.add(amounts.join());
    }
    expect(spreads.size).toBeGreaterThan(20);
  });

  it('spreads the materials beyond the 10 of each by find weight: most Wood, least Parts', () => {
    const extra = (m: (typeof CONSTRUCTION_MATERIALS)[number]) =>
      SEEDS.reduce((sum, seed) => sum + countItem(startingBaseInventory(seed), m) - 10, 0);
    const [wood = 0, components = 0, machine = 0, electronic = 0] =
      CONSTRUCTION_MATERIALS.map(extra);
    const all = SEEDS.length * 20; // 60 − 4 × 10 spread at random in each run
    // Expected shares 5/10, 3/10, 1/10, 1/10 of the spread, with some slack.
    expect(wood / all).toBeCloseTo(0.5, 1);
    expect(components / all).toBeCloseTo(0.3, 1);
    expect(machine / all).toBeCloseTo(0.1, 1);
    expect(electronic / all).toBeCloseTo(0.1, 1);
  });

  it('uses every weapon, medicine and food over many runs', () => {
    const seen = new Set(SEEDS.flatMap((s) => startingBaseInventory(s).map((x) => x.item)));
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      const { category } = ITEMS[id];
      if (['weapon', 'medicine', 'food'].includes(category) && FINDABLE_ITEM_IDS.includes(id)) {
        expect(seen).toContain(id);
      }
    }
  });

  it('dates food from turn 0 (water never spoils) and gives weapons full durability', () => {
    for (const s of startingBaseInventory('DATES')) {
      const def = ITEMS[s.item];
      if (def.category === 'food') {
        expect(s.expiresAtTurn).toBe('expiresInTurns' in def ? def.expiresInTurns : undefined);
      }
      if (def.category === 'weapon') expect(s.durability).toBe(def.durability);
    }
  });
});

describe('startingPackageOffer', () => {
  it('offers 3 different packages, the same for the same seed', () => {
    for (const seed of SEEDS) {
      const offer = startingPackageOffer(seed);
      expect(offer).toHaveLength(3);
      expect(new Set(offer).size).toBe(3);
      expect(startingPackageOffer(seed)).toEqual(offer);
    }
  });

  it('offers every package in some runs and leaves each out in others', () => {
    const counts = new Map<StartingPackageId, number>();
    for (const seed of SEEDS) {
      for (const id of startingPackageOffer(seed)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const id of STARTING_PACKAGE_IDS) {
      expect(counts.get(id) ?? 0).toBeGreaterThan(0);
      expect(counts.get(id) ?? 0).toBeLessThan(SEEDS.length);
    }
  });
});

describe('starting packages', () => {
  const play = (seed: string, pkg: StartingPackageId) => newGame(seed, undefined, pkg);
  const extraItems = (seed: string, pkg: StartingPackageId) => {
    const base = startingBaseInventory(seed);
    return play(seed, pkg).baseInventory.flatMap((s) => {
      const had = countItem(base, s.item);
      return had === 0 || itemDef(s.item).category === 'weapon' ? [s] : [];
    });
  };

  it('scout: two vehicles, 3 gas cans, 4 different foods and a weapon', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const { items } = rollStartingPackage(
        seed,
        'scout',
        startingBaseInventory(seed).map((s) => s.item),
      );
      const of = (c: string) => items.filter((s) => ITEMS[s.item].category === c);
      expect(of('vehicle')).toHaveLength(2);
      expect(countItem(items, 'gasCan')).toBe(3);
      expect(new Set(of('food').map((s) => s.item)).size).toBe(4);
      expect(of('weapon')).toHaveLength(1);
    }
    expect(extraItems('SCOUT', 'scout').some((s) => ITEMS[s.item].category === 'vehicle')).toBe(
      true,
    );
  });

  it('builder: 35 more materials and a finished Watchtower', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const game = play(seed, 'builder');
      const total = CONSTRUCTION_MATERIALS.reduce(
        (n, m) => n + countItem(game.baseInventory, m),
        0,
      );
      expect(total).toBe(95);
      expect(game.base.facilities).toEqual(['watchtower']);
    }
  });

  it('wilderness: 6 different weapons, medicines and foods, avoiding what the base has', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const baseItems = startingBaseInventory(seed).map((s) => s.item);
      const { items } = rollStartingPackage(seed, 'wilderness', baseItems);
      for (const c of ['weapon', 'medicine', 'food']) {
        const ofC = items.filter((s) => ITEMS[s.item].category === c).map((s) => s.item);
        expect(new Set(ofC).size).toBe(6);
        for (const item of ofC) expect(baseItems).not.toContain(item);
      }
    }
  });

  it('wilderness also brings repair supplies and three field guides', () => {
    const { items } = rollStartingPackage('WILD', 'wilderness');
    for (const item of ['whetstone', 'projectiles', 'ammo'] as const) {
      expect(countItem(items, item)).toBe(2);
    }
    for (const item of ['firstAidManual', 'fieldGuide', 'stalkingGuide'] as const) {
      expect(countItem(items, item)).toBe(1);
    }
  });

  it('helping hand: a fourth random survivor with a new name and relationships', () => {
    const picks = recruitCandidates('HAND')
      .map((r) => r[0])
      .filter((h) => h !== undefined);
    const game = newGame('HAND', picks, 'helpingHand');
    expect(game.humans.map((h) => h.id)).toEqual(['h1', 'h2', 'h3', 'h4']);
    expect(new Set(game.humans.map(fullName)).size).toBe(4);
    const h4 = game.humans[3];
    expect(Object.keys(h4?.info.relationships ?? {}).sort()).toEqual(['h1', 'h2', 'h3']);
    expect(game.humans[0]?.info.relationships.h4).toBeDefined();
  });

  it('chef: a Kitchen and Dining Area, 3 Simple, 2 Fine and 1 Excellent Meal, and 5 different foods', () => {
    const game = play('CHEF', 'chef');
    expect(game.base.facilities).toEqual(['kitchen', 'diningArea']);
    expect(countItem(game.baseInventory, 'simpleMeal')).toBe(3);
    expect(countItem(game.baseInventory, 'fineMeal')).toBe(2);
    expect(countItem(game.baseInventory, 'excellentMeal')).toBe(1);
    const { items } = rollStartingPackage('CHEF', 'chef');
    const ingredients = items.filter(
      (s) => ITEMS[s.item].category === 'food' && !MEALS.includes(s.item),
    );
    expect(new Set(ingredients.map((s) => s.item)).size).toBe(5);
  });

  it('fortress: Static Defence level 1 at full strength, 5 weapons, 2 each of Ammo, Projectiles and Whetstone', () => {
    const game = play('FORT', 'fortress');
    expect(game.base.facilities).toEqual(['staticDefence']);
    expect(game.base.levels.staticDefence).toBe(1);
    expect(game.base.staticDefence).toBe(100);
    const { items } = rollStartingPackage('FORT', 'fortress');
    expect(items.filter((s) => ITEMS[s.item].category === 'weapon')).toHaveLength(5);
    for (const item of ['ammo', 'projectiles', 'whetstone'] as const) {
      expect(countItem(items, item)).toBe(2);
    }
  });

  it('green thumb: a level 2 Garden, a Latrine and 3 different vegetables', () => {
    const { items, facilities, levels } = rollStartingPackage('GREEN', 'greenThumb');
    expect(facilities).toEqual(['garden', 'latrine']);
    expect(levels).toEqual({ garden: 2, latrine: 1 });
    const vegetables = items.filter((s) => ITEMS[s.item].category === 'food');
    expect(vegetables).toHaveLength(3);
    expect(new Set(vegetables.map((s) => s.item)).size).toBe(3);
    for (const s of vegetables) expect(FACILITY_EFFECTS.garden.crops).toContain(s.item);
  });

  it('salt of the earth: a level 2 Well and 15 Water Bottles', () => {
    const game = play('SALT', 'saltOfTheEarth');
    expect(game.base.facilities).toEqual(['well']);
    expect(game.base.levels.well).toBe(2);
    expect(countItem(rollStartingPackage('SALT', 'saltOfTheEarth').items, 'waterBottle')).toBe(15);
  });

  it('lab site: a Generator, a Workshop and 5 Gas Cans', () => {
    const { items, facilities } = rollStartingPackage('LAB', 'labSite');
    expect(facilities).toEqual(['generator', 'workshop']);
    expect(countItem(items, 'gasCan')).toBe(5);
  });

  it('warehouse: Storage Area, Parking Area and 40 extra materials', () => {
    const { items, facilities } = rollStartingPackage('WARE', 'warehouse');
    expect(facilities).toEqual(['logistics', 'parkingArea']);
    const total = CONSTRUCTION_MATERIALS.reduce((n, m) => n + countItem(items, m), 0);
    expect(total).toBe(40);
  });

  it('is the same for the same seed, saves, and plays on', () => {
    for (const pkg of STARTING_PACKAGE_IDS) {
      const game = play('PKG', pkg);
      expect(play('PKG', pkg)).toEqual(game);
      expect(deserialize(serialize(game))).toEqual(game);
      let g = game;
      for (let t = 0; t < 10; t++) g = resolveTurn(g);
      expect(g.turnsElapsed).toBe(10);
    }
  });

  it('leaves a run without a package with only the base’s own supplies', () => {
    const game = newGame('NONE');
    expect(game.base.facilities).toEqual([]);
    expect(game.humans).toHaveLength(3);
    expect(game.baseInventory).toEqual(startingBaseInventory('NONE'));
  });
});
