import { ITEMS } from '@/content';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  addItem,
  addStack,
  canCarry,
  countItem,
  removeItem,
  spaceFor,
  takeFromStack,
  totalItems,
  vehicleCount,
  withoutSpoiled,
} from './inventory';
import { HumanSchema, InventorySchema } from './schema';

describe('inventory', () => {
  it('adds a new stack', () => {
    expect(addItem([], 'bandages', 2)).toEqual([{ item: 'bandages', quantity: 2 }]);
  });

  it('joins an existing stack instead of creating a second one', () => {
    const inv = addItem(addItem([], 'bandages'), 'bandages', 3);
    expect(inv).toEqual([{ item: 'bandages', quantity: 4 }]);
  });

  it('never goes above 99 in a stack: the rest overflows into new stacks', () => {
    expect(addItem([{ item: 'cookbook', quantity: 98 }], 'cookbook', 5)).toEqual([
      { item: 'cookbook', quantity: 99 },
      { item: 'cookbook', quantity: 4 },
    ]);
    const big = addItem([], 'cookbook', 250);
    expect(big.map((s) => s.quantity)).toEqual([99, 99, 52]);
    expect(countItem(big, 'cookbook')).toBe(250);
  });

  it('tops up the stack that isn’t full before starting another', () => {
    const inv = [
      { item: 'cookbook' as const, quantity: 99 },
      { item: 'cookbook' as const, quantity: 10 },
    ];
    expect(addItem(inv, 'cookbook', 5).map((s) => s.quantity)).toEqual([99, 15]);
  });

  it('saves overflowing stacks, but not two partial ones of the same item', () => {
    expect(InventorySchema.safeParse(addItem([], 'cookbook', 120)).success).toBe(true);
    expect(
      InventorySchema.safeParse([
        { item: 'cookbook', quantity: 10 },
        { item: 'cookbook', quantity: 10 },
      ]).success,
    ).toBe(false);
  });

  it('removes a stack when it reaches 0', () => {
    const inv = [{ item: 'cookbook' as const, quantity: 2 }];
    expect(removeItem(inv, 'cookbook', 1)).toEqual([{ item: 'cookbook', quantity: 1 }]);
    expect(removeItem(inv, 'cookbook', 2)).toEqual([]);
  });

  it('does not modify the inventory passed in', () => {
    const inv = [{ item: 'cookbook' as const, quantity: 2 }];
    addItem(inv, 'cookbook', 3);
    removeItem(inv, 'cookbook', 1);
    expect(inv).toEqual([{ item: 'cookbook', quantity: 2 }]);
  });

  it('counts items across stacks', () => {
    expect(totalItems(addItem(addItem([], 'cookbook', 2), 'etiquetteGuide', 3))).toBe(5);
  });
});

describe('food expiry', () => {
  it('stamps food with the turn it spoils', () => {
    expect(addItem([], 'bread', 1, 10)).toEqual([
      { item: 'bread', quantity: 1, expiresAtTurn: 10 + ITEMS.bread.expiresInTurns },
    ]);
  });

  it('keeps food found on different turns in separate stacks', () => {
    const inv = addItem(addItem(addItem([], 'bread', 1, 0), 'bread', 2, 5), 'bread', 1, 0);
    expect(inv).toHaveLength(2);
    expect(countItem(inv, 'bread')).toBe(4);
  });

  it('gives Water Bottles no expiry, so bottles from any turn share one stack', () => {
    const inv = addItem(
      addItem(addItem([], 'waterBottle', 3, 0), 'waterBottle', 2, 50),
      'waterBottle',
      1,
      900,
    );
    expect(inv).toEqual([{ item: 'waterBottle', quantity: 6 }]);
    // Never thrown away, however long it's kept.
    expect(withoutSpoiled(inv, 100_000)).toEqual(inv);
  });

  it('uses up the food that spoils soonest first', () => {
    const inv = addItem(addItem([], 'bread', 2, 5), 'bread', 2, 0);
    const left = removeItem(inv, 'bread', 3);
    expect(left).toEqual([
      { item: 'bread', quantity: 1, expiresAtTurn: 5 + ITEMS.bread.expiresInTurns },
    ]);
  });

  it('throws away food once its expiry turn comes', () => {
    const inv = addItem(addItem([], 'bread', 1, 0), 'cookbook');
    const expiry = ITEMS.bread.expiresInTurns;
    expect(withoutSpoiled(inv, expiry - 1)).toHaveLength(2);
    expect(withoutSpoiled(inv, expiry)).toEqual([{ item: 'cookbook', quantity: 1 }]);
  });

  it('spoils food in survivors’ inventories as turns pass', () => {
    let game = newGame('SPOIL');
    const h = game.humans[0];
    if (!h) throw new Error('no survivor');
    const breadOnly = { ...h, inventory: addItem([], 'bread', 1, 0) };
    game = { ...game, humans: [breadOnly, ...game.humans.slice(1)] };
    // Keep everyone fed and watered, so the survival system doesn't kill them first.
    const turn = (g: GameState) =>
      resolveTurn({
        ...g,
        humans: g.humans.map((x) => ({ ...x, stats: { ...x.stats, hunger: 80, thirst: 90 } })),
      });
    for (let i = 0; i < ITEMS.bread.expiresInTurns - 1; i++) game = turn(game);
    expect(countItem(game.humans[0]?.inventory ?? [], 'bread')).toBe(1);
    game = turn(game);
    expect(countItem(game.humans[0]?.inventory ?? [], 'bread')).toBe(0);
  });
});

describe('vehicles', () => {
  it('lets a survivor have one vehicle, but not two', () => {
    expect(canCarry([], 'hatchback')).toBeNull();
    expect(canCarry([], 'familySedan', 2)).toMatch(/only have 1 vehicle/);
    const withBike = addItem([], 'hatchback');
    expect(vehicleCount(withBike)).toBe(1);
    expect(canCarry(withBike, 'familySedan')).toMatch(/only have 1 vehicle/);
    expect(canCarry(withBike, 'cookbook')).toBeNull();
  });

  it('rejects a saved survivor with two vehicles', () => {
    const h = newGame('VEHICLES').humans[0];
    if (!h) throw new Error('no survivor');
    expect(
      HumanSchema.safeParse({
        ...h,
        inventory: [{ item: 'familySedan', quantity: 1, durability: ITEMS.familySedan.durability }],
      }).success,
    ).toBe(true);
    const twoVehicles = { ...h, inventory: addItem(addItem([], 'familySedan'), 'hatchback') };
    expect(HumanSchema.safeParse(twoVehicles).success).toBe(false);
  });

  it('rejects food without an expiry, and expiry on non-food', () => {
    const h = newGame('VEHICLES').humans[0];
    if (!h) throw new Error('no survivor');
    const noExpiry = { ...h, inventory: [{ item: 'bread', quantity: 1 }] };
    const rope = { ...h, inventory: [{ item: 'cookbook', quantity: 1, expiresAtTurn: 5 }] };
    expect(HumanSchema.safeParse(noExpiry).success).toBe(false);
    expect(HumanSchema.safeParse(rope).success).toBe(false);
  });

  it('wants no expiry on water, which never spoils', () => {
    const h = newGame('VEHICLES').humans[0];
    if (!h) throw new Error('no survivor');
    const water = (extra: object) => ({
      ...h,
      inventory: [{ item: 'waterBottle', quantity: 1, ...extra }],
    });
    expect(HumanSchema.safeParse(water({})).success).toBe(true);
    expect(HumanSchema.safeParse(water({ expiresAtTurn: 5 })).success).toBe(false);
  });
});

describe('durability and stacking', () => {
  it('gives new weapons and vehicles full durability', () => {
    expect(addItem([], 'crowbar')).toEqual([
      { item: 'crowbar', quantity: 1, durability: ITEMS.crowbar.durability },
    ]);
    expect(addItem([], 'familySedan')[0]?.durability).toBe(ITEMS.familySedan.durability);
  });

  it('never stacks weapons: each one is its own entry with its own durability', () => {
    const worn = { item: 'crowbar' as const, quantity: 1, durability: 40 };
    const inv = addStack(addItem([], 'crowbar', 2), worn);
    expect(inv).toEqual([
      { item: 'crowbar', quantity: 1, durability: ITEMS.crowbar.durability },
      { item: 'crowbar', quantity: 1, durability: ITEMS.crowbar.durability },
      worn,
    ]);
    expect(addStack(inv, { ...worn })).toHaveLength(4); // even identical ones
  });

  it('never stacks vehicles: each one is its own entry of 1', () => {
    const inv = addItem(addItem([], 'hatchback', 2), 'hatchback');
    expect(inv).toHaveLength(3);
    expect(inv.every((s) => s.quantity === 1)).toBe(true);
    expect(vehicleCount(inv)).toBe(3);
  });

  it('keeps durability when a weapon moves', () => {
    const inv = addStack([], { item: 'baseballBat', quantity: 1, durability: 20 });
    const { taken, rest } = takeFromStack(inv, 0, 1);
    expect(taken).toEqual({ item: 'baseballBat', quantity: 1, durability: 20 });
    expect(rest).toEqual([]);
  });

  it('keeps part of a normal stack behind when some are taken', () => {
    const { taken, rest } = takeFromStack(addItem([], 'cookbook', 3), 0, 2);
    expect(taken).toEqual({ item: 'cookbook', quantity: 2 });
    expect(rest).toEqual([{ item: 'cookbook', quantity: 1 }]);
  });

  it('knows how much room a stack has left', () => {
    const inv = addItem([], 'cookbook', 95);
    expect(spaceFor(inv, { item: 'cookbook', quantity: 1 })).toBe(4);
    expect(spaceFor(inv, { item: 'familySedan', quantity: 1, durability: 120 })).toBe(Infinity);
  });

  it('rejects saved stacks that break the stacking rules', () => {
    const ok = InventorySchema.safeParse([{ item: 'familySedan', quantity: 1, durability: 120 }]);
    expect(ok.success).toBe(true);
    const bad = [
      [{ item: 'familySedan', quantity: 2, durability: 120 }], // vehicles never stack
      [{ item: 'crowbar', quantity: 2, durability: 100 }], // weapons never stack
      [{ item: 'crowbar', quantity: 1 }], // weapon without durability
      [{ item: 'cookbook', quantity: 1, durability: 5 }], // durability on a non-weapon
      [{ item: 'crowbar', quantity: 1, durability: 999 }], // over the maximum
      [
        { item: 'cookbook', quantity: 1 },
        { item: 'cookbook', quantity: 2 },
      ], // should have been one stack
    ];
    for (const inventory of bad) expect(InventorySchema.safeParse(inventory).success).toBe(false);
  });
});
