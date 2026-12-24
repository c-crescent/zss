import { produce } from 'immer';
import { BASE_RULES, FACILITIES, FACILITY_EFFECTS, ITEMS, STARTING_PACKAGE_IDS } from '@/content';
import { drawWater, growGarden } from './base';
import { addItem, countItem, type InventoryStack } from './humans';
import { newGame } from './newGame';
import { createRng } from './rng';
import type { GameState } from './state';
import { storageCapacity, storageRoom, storageWeight, storedWeight } from './storage';
import { canDrop, canStoreAll, canStoreItems, transferStack } from './transfer';
import { canTrade } from './events';

/** A new game whose base storage holds exactly `items`, with a Storage Area at `level` (0: none). */
function store(items: InventoryStack[], level = 0): GameState {
  const game = newGame('STORAGE');
  return {
    ...game,
    baseInventory: items,
    base: {
      ...game.base,
      facilities: level > 0 ? ['logistics'] : [],
      levels: level > 0 ? { logistics: level } : {},
      builtAtTurn: level > 0 ? { logistics: 0 } : {},
    },
  };
}
/** `kg` of wood (2 kg each). */
const wood = (kg: number) => addItem([], 'wood', kg / ITEMS.wood.weight);
const heavy = (kg: number): InventoryStack[] => {
  let items: InventoryStack[] = [];
  for (let left = kg; left > 0; left -= 198) items = [...items, ...wood(Math.min(198, left))];
  return items;
};
const give = (g: GameState, id: string, inventory: InventoryStack[]): GameState => ({
  ...g,
  humans: g.humans.map((h) => (h.id === id ? { ...h, inventory } : h)),
});

describe('storage capacity', () => {
  it('is 150 kg, plus 50 per Storage Area level up to level 5', () => {
    expect(BASE_RULES.storageCapacityKg).toBe(150);
    expect(FACILITY_EFFECTS.logistics.storageKgPerLevel).toBe(50);
    expect(FACILITIES.logistics.name).toBe('Storage Area');
    expect(FACILITIES.logistics.maxLevel).toBe(5);
    expect([0, 1, 2, 5].map((l) => storageCapacity(store([], l)))).toEqual([150, 200, 250, 400]);
  });

  it('weighs everything stored but vehicles', () => {
    const items = addItem(addItem(wood(10), 'familySedan', 1), 'cookbook', 2);
    expect(storageWeight(items)).toBe(10 + 2 * ITEMS.cookbook.weight);
    expect(storedWeight(store(items))).toBe(storageWeight(items));
  });

  it('holds what every starting package brings', () => {
    const over = STARTING_PACKAGE_IDS.flatMap((id) =>
      Array.from({ length: 20 }, (_, i) => newGame(`STORAGE-${i}`, undefined, id))
        .filter((g) => storedWeight(g) > storageCapacity(g))
        .map(() => id),
    );
    expect(over).toEqual([]);
  });
});

describe('moving items in', () => {
  it('refuses a drop that doesn’t fit, and allows one that does', () => {
    let g = give(store(heavy(140)), 'h1', wood(20));
    expect(storageRoom(g)).toBe(10);
    expect(canDrop(g, 'h1', 0, 5)).toBeNull(); // 10 kg
    expect(canDrop(g, 'h1', 0, 6)).toMatch(/Base storage is full: room for 10 kg more/);
    g = transferStack(g, 'h1', 0, 5);
    expect(storageRoom(g)).toBe(0);
  });

  it('always lets a vehicle in: it parks, it isn’t stored', () => {
    const g = give(store(heavy(150)), 'h1', addItem([], 'familySedan', 1));
    expect(canDrop(g, 'h1', 0, 1)).toBeNull();
  });

  it('refuses storing materials that don’t all fit', () => {
    const g = give(store(heavy(145)), 'h1', wood(10));
    expect(canStoreItems(g, 'h1', 'material')).toMatch(/Base storage is full/);
    expect(canStoreAll(g, 'material')).toMatch(/Base storage is full/);
    expect(canStoreItems(give(store(heavy(140)), 'h1', wood(10)), 'h1', 'material')).toBeNull();
  });
});

describe('caravan purchases', () => {
  const market = (stored: InventoryStack[], stock: InventoryStack[]): GameState => ({
    ...store(stored),
    caravan: { arrivedAtTurn: 0, leavesAtTurn: 12, stock },
  });

  it('refuses goods that don’t fit, counting stored payment as freed', () => {
    // Full storage; 5 wood (10 kg) for 5 wood: paid from storage it fits, carried it doesn't.
    const g = market(heavy(150), wood(20));
    const buy = [{ index: 0, quantity: 5 }];
    expect(canTrade(g, { buy, pay: [{ from: 'base', index: 0, quantity: 5 }] })).toBeNull();
    const carried = give(g, 'h1', wood(10));
    expect(canTrade(carried, { buy, pay: [{ from: 'h1', index: 0, quantity: 5 }] })).toMatch(
      /Base storage is full/,
    );
  });
});

describe('production', () => {
  it('stops the Well and Garden adding anything while storage is full', () => {
    const full = store(heavy(150));
    const g: GameState = {
      ...full,
      turnsElapsed: 104, // a turn the level 1 garden gives a vegetable
      base: {
        ...full.base,
        facilities: ['well', 'garden'],
        builtAtTurn: { well: 0, garden: 0 },
        levels: { well: 1, garden: 1 },
      },
    };
    const next = produce(g, (d) => {
      drawWater(d);
      growGarden(d, createRng(1));
    });
    expect(next.baseInventory).toEqual(g.baseInventory);
    const roomy = produce({ ...g, baseInventory: [] }, (d) => drawWater(d));
    expect(countItem(roomy.baseInventory, 'waterBottle')).toBe(1);
  });
});
