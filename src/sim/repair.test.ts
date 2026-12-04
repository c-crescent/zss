import { ensureEquipped, type Human, type InventoryStack } from './humans';
import { newGame } from './newGame';
import { canRepair, repairTarget, repairWeapon } from './repair';
import type { GameState } from './state';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;
const withInventory = (inventory: InventoryStack[]): GameState => {
  const game = newGame('REPAIR');
  return {
    ...game,
    humans: game.humans.map((h) => (h.id === 'h1' ? { ...h, inventory } : h)),
  };
};
const at = (g: GameState, item: string) => h1(g).inventory.findIndex((s) => s.item === item);
const durabilityOf = (g: GameState, item: string) =>
  h1(g).inventory.find((s) => s.item === item)?.durability;

describe('repairing weapons', () => {
  it('repairs the equipped weapon, using one item from the stack', () => {
    const g = withInventory(
      ensureEquipped([
        { item: 'crowbar', quantity: 1, durability: 40 },
        { item: 'whetstone', quantity: 3 },
      ]),
    );
    const next = repairWeapon(g, 'h1', at(g, 'whetstone'));
    expect(durabilityOf(next, 'crowbar')).toBe(90); // +50
    expect(h1(next).inventory.find((s) => s.item === 'whetstone')?.quantity).toBe(2);
    expect(next.log.at(-1)?.message).toMatch(/repaired their Crowbar with Whetstone/);
  });

  it('never goes above full durability', () => {
    const g = withInventory(
      ensureEquipped([
        { item: 'crowbar', quantity: 1, durability: 90 },
        { item: 'whetstone', quantity: 1 },
      ]),
    );
    const next = repairWeapon(g, 'h1', at(g, 'whetstone'));
    expect(durabilityOf(next, 'crowbar')).toBe(100);
    expect(at(next, 'whetstone')).toBe(-1); // the last one was used up
  });

  it('goes to the first weapon of its type (weapon order) when the equipped one is full or the wrong type', () => {
    const g = withInventory(
      ensureEquipped([
        { item: 'pistol', quantity: 1, durability: 80 }, // equipped (firearms first), full
        { item: 'kitchenKnife', quantity: 1, durability: 10 },
        { item: 'crowbar', quantity: 1, durability: 50 },
        { item: 'whetstone', quantity: 1 },
      ]),
    );
    // Crowbar (15 damage) comes before the Kitchen Knife (8) in weapon order.
    expect(repairTarget(h1(g), at(g, 'whetstone'))).toBe(at(g, 'crowbar'));
    const next = repairWeapon(g, 'h1', at(g, 'whetstone'));
    expect(durabilityOf(next, 'crowbar')).toBe(100); // 50 + 50, capped at its max
    expect(durabilityOf(next, 'kitchenKnife')).toBe(10);
  });

  it('can fix a broken weapon, which is equipped again if nothing else is', () => {
    const g = withInventory(
      ensureEquipped([
        { item: 'pistol', quantity: 1, durability: 0 },
        { item: 'ammo', quantity: 1 },
      ]),
    );
    expect(h1(g).inventory.some((s) => s.equipped)).toBe(false);
    const next = repairWeapon(g, 'h1', at(g, 'ammo'));
    expect(durabilityOf(next, 'pistol')).toBe(50);
    expect(h1(next).inventory.find((s) => s.item === 'pistol')?.equipped).toBe(true);
  });

  it('does nothing, and uses nothing, with no weapon of its type to repair', () => {
    const g = withInventory(
      ensureEquipped([
        { item: 'crowbar', quantity: 1, durability: 100 }, // full
        { item: 'pistol', quantity: 1, durability: 10 }, // wrong type for a whetstone
        { item: 'whetstone', quantity: 2 },
      ]),
    );
    expect(canRepair(g, 'h1', at(g, 'whetstone'))).toMatch(/No melee weapon here needs repairing/);
    expect(repairWeapon(g, 'h1', at(g, 'whetstone'))).toBe(g);
  });

  it('refuses things that don’t repair', () => {
    const g = withInventory([{ item: 'cookbook', quantity: 1 }]);
    expect(canRepair(g, 'h1', 0)).toMatch(/doesn’t repair/);
  });
});

describe('refuelling vehicles with gas cans', () => {
  it('adds 50 durability to the survivor’s vehicle, using one gas can', () => {
    const g = withInventory([
      { item: 'familySedan', quantity: 1, durability: 50 },
      { item: 'gasCan', quantity: 2 },
    ]);
    expect(repairTarget(h1(g), at(g, 'gasCan'))).toBe(at(g, 'familySedan'));
    const next = repairWeapon(g, 'h1', at(g, 'gasCan'));
    expect(durabilityOf(next, 'familySedan')).toBe(100);
    expect(h1(next).inventory.find((s) => s.item === 'gasCan')?.quantity).toBe(1);
    expect(next.log.at(-1)?.message).toMatch(
      /refuelled their Hondai Accolade \(family sedan\) with Gas Can \(\+50 durability\)/,
    );
  });

  it('gets a vehicle at 0 durability going again, but never above full', () => {
    const empty = withInventory([
      { item: 'hatchback', quantity: 1, durability: 0 },
      { item: 'gasCan', quantity: 1 },
    ]);
    expect(durabilityOf(repairWeapon(empty, 'h1', at(empty, 'gasCan')), 'hatchback')).toBe(50);
    const nearlyFull = withInventory([
      { item: 'hatchback', quantity: 1, durability: 90 },
      { item: 'gasCan', quantity: 1 },
    ]);
    const next = repairWeapon(nearlyFull, 'h1', at(nearlyFull, 'gasCan'));
    expect(durabilityOf(next, 'hatchback')).toBe(100);
    expect(next.log.at(-1)?.message).toMatch(/\(\+10 durability\)/);
  });

  it('does nothing, and uses nothing, with no vehicle or a full one', () => {
    const none = withInventory([
      { item: 'crowbar', quantity: 1, durability: 10 },
      { item: 'gasCan', quantity: 1 },
    ]);
    expect(canRepair(none, 'h1', at(none, 'gasCan'))).toBe('No vehicle here needs refuelling.');
    expect(repairWeapon(none, 'h1', at(none, 'gasCan'))).toBe(none);
    const full = withInventory([
      { item: 'jeep', quantity: 1 }, // no durability stored: full
      { item: 'gasCan', quantity: 1 },
    ]);
    expect(canRepair(full, 'h1', at(full, 'gasCan'))).toBe('No vehicle here needs refuelling.');
  });
});
