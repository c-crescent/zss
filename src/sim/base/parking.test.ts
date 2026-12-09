import { produce } from 'immer';
import { BASE_RULES, FACILITY_EFFECTS, ITEMS } from '@/content';
import { addItem, type InventoryStack } from '../humans';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import { parkingCapacity, parkReturningVehicles, vehiclesAtBase } from './parking';

const sedans = (n: number, durability?: number): InventoryStack[] => {
  let items: InventoryStack[] = [];
  for (let i = 0; i < n; i++) items = addItem(items, 'familySedan', 1);
  return durability === undefined ? items : items.map((s) => ({ ...s, durability }));
};

/** A new game with no vehicles anywhere, then `base` sedans in storage. */
function lot(base = 0): GameState {
  const game = newGame('PARKING');
  const noVehicles = (items: InventoryStack[]) =>
    items.filter((s) => ITEMS[s.item].category !== 'vehicle');
  return {
    ...game,
    base: { ...game.base, staticDefence: 100000 },
    baseInventory: [...noVehicles(game.baseInventory), ...sedans(base)],
    humans: game.humans.map((h) => ({ ...h, inventory: noVehicles(h.inventory) })),
  };
}
const withLevel = (g: GameState, level: number): GameState => ({
  ...g,
  base: {
    ...g.base,
    facilities: level > 0 ? [...g.base.facilities, 'logistics'] : g.base.facilities,
    levels: { ...g.base.levels, ...(level > 0 ? { logistics: level } : {}) },
  },
});
const give = (g: GameState, id: string, items: InventoryStack[]): GameState => ({
  ...g,
  humans: g.humans.map((h) => (h.id === id ? { ...h, inventory: [...h.inventory, ...items] } : h)),
});
const carsOf = (g: GameState, id: string) =>
  g.humans.find((h) => h.id === id)?.inventory.filter((s) => s.item === 'familySedan') ?? [];

describe('parking capacity', () => {
  it('starts at 3 and grows by 2 a Storage Area level, up to level 5', () => {
    expect(BASE_RULES.startingParkingSpaces).toBe(3);
    expect(FACILITY_EFFECTS.logistics.parkingSpacesPerLevel).toBe(2);
    expect(parkingCapacity(lot())).toBe(3);
    expect([1, 2, 3, 4, 5].map((l) => parkingCapacity(withLevel(lot(), l)))).toEqual([
      5, 7, 9, 11, 13,
    ]);
  });
});

describe('vehiclesAtBase', () => {
  it('counts vehicles in storage and carried by survivors at the base, not those away', () => {
    let g = give(lot(2), 'h1', sedans(1));
    expect(vehiclesAtBase(g)).toBe(3);
    const locationId = g.locations[0]?.id ?? '';
    g = { ...g, locations: g.locations.map((l) => ({ ...l, distance: 3 })) };
    g = resolveTurn(g, [{ kind: 'visit', locationId, humanIds: ['h1'] }]);
    expect(vehiclesAtBase(g)).toBe(2);
  });
});

describe('parkReturningVehicles', () => {
  it('leaves behind what won’t fit, worst first, and logs each', () => {
    let g = lot(2); // one space left
    g = give(give(g, 'h1', sedans(1, 5)), 'h2', sedans(1, 20));
    const next = produce(g, (d) => parkReturningVehicles(d, ['h1', 'h2']));
    expect(carsOf(next, 'h2')).toHaveLength(1); // the better one is kept
    expect(carsOf(next, 'h1')).toHaveLength(0);
    expect(vehiclesAtBase(next)).toBe(3);
    const logs = next.log.slice(g.log.length);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.message).toBe(
      `No parking space at Base: ${next.humans.find((h) => h.id === 'h1')?.info.firstName} had to leave the ${ITEMS.familySedan.name} behind.`,
    );
    expect(logs[0]?.tone).toBe('warn');
  });

  it('keeps everything when there’s room, and does nothing for nobody', () => {
    const g = give(lot(0), 'h1', sedans(1));
    expect(produce(g, (d) => parkReturningVehicles(d, ['h1']))).toEqual(g);
    const full = give(lot(3), 'h1', sedans(1));
    expect(produce(full, (d) => parkReturningVehicles(d, []))).toEqual(full);
  });

  it('happens when a group comes home', () => {
    let g = give(lot(3), 'h1', sedans(1));
    g = { ...g, locations: g.locations.map((l, i) => (i === 0 ? { ...l, distance: 1 } : l)) };
    const locationId = g.locations[0]?.id ?? '';
    g = resolveTurn(g, [{ kind: 'scout', locationId, humanIds: ['h1'] }]);
    for (let i = 0; i < 20 && g.missions.length > 0; i++) g = resolveTurn(g);
    expect(g.missions).toHaveLength(0);
    expect(carsOf(g, 'h1')).toHaveLength(0);
    expect(vehiclesAtBase(g)).toBe(3);
    expect(g.log.some((e) => /No parking space/.test(e.message))).toBe(true);
  });
});
