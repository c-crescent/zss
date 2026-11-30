import { BASE, CONSTRUCTION_MATERIALS, ITEMS } from '@/content';
import { startingBaseInventory } from './base';
import {
  addItem,
  carriedWeight,
  countItem,
  encumbranceCapacity,
  generateSurvivors,
  InventorySchema,
  maxReceivable,
  vehicleCount,
} from './humans';
import { newGame } from './newGame';
import type { GameState } from './state';
import {
  canDrop,
  canTakeFromBase,
  canTransfer,
  humansAtBase,
  itemDestination,
  takeFromBase,
  transferStack,
} from './transfer';
import { resolveTurn } from './turn';

/** A game where survivor h1 carries 2 bread (found at turn 0) and a crowbar. */
function setup(): GameState {
  const game = newGame('TRANSFER');
  const [first, ...rest] = game.humans;
  if (!first) throw new Error('no survivor');
  const inventory = addItem(addItem([], 'bread', 2, 0), 'crowbar');
  return { ...game, humans: [{ ...first, inventory }, ...rest] };
}

/** Sends h1 to scout the first location, made 3 turns away (5-turn trip). */
function sendScout(game: GameState): GameState {
  const [first, ...rest] = game.locations;
  if (!first) throw new Error('no location');
  const far = { ...game, locations: [{ ...first, distance: 3 }, ...rest] };
  return resolveTurn(far, [{ kind: 'scout', locationId: first.id, humanIds: ['h1'] }]);
}

describe('base inventory', () => {
  it('starts every run with random supplies, the same for the same seed', () => {
    const a = startingBaseInventory('BASE-A');
    expect(a).toEqual(startingBaseInventory('BASE-A'));
    expect(a).not.toEqual(startingBaseInventory('BASE-B'));
    expect(InventorySchema.safeParse(a).success).toBe(true);
  });

  it('has the configured number of different items, and never vehicles', () => {
    const { stacks, quantity } = BASE.startingItems;
    for (let i = 0; i < 100; i++) {
      // Construction materials are added on top; see the building tests.
      const inv = startingBaseInventory(`BASE-${i}`).filter(
        (s) => !(CONSTRUCTION_MATERIALS as readonly string[]).includes(s.item),
      );
      // Weapons never stack, so one weapon item can be several entries.
      const items = [...new Set(inv.map((s) => s.item))];
      expect(items.length).toBeGreaterThanOrEqual(stacks.min);
      expect(items.length).toBeLessThanOrEqual(stacks.max);
      for (const item of items) {
        expect(ITEMS[item].category).not.toBe('vehicle');
        expect(countItem(inv, item)).toBeGreaterThanOrEqual(quantity.min);
        expect(countItem(inv, item)).toBeLessThanOrEqual(quantity.max);
      }
    }
  });

  it('is the base inventory of a new game; survivors keep their own items', () => {
    const game = newGame('BASE-A');
    expect(game.baseInventory).toEqual(startingBaseInventory('BASE-A'));
  });

  it('starts every survivor with their kit', () => {
    const rolled = generateSurvivors('BASE-A');
    newGame('BASE-A').humans.forEach((h, i) => expect(h.inventory).toEqual(rolled[i]?.inventory));
  });
});

describe('transferring items', () => {
  it('moves a whole stack to the base when the survivor is home', () => {
    const game = setup();
    const before = countItem(game.baseInventory, 'crowbar');
    const next = transferStack(game, 'h1', 1, 1); // the crowbar
    expect(countItem(next.humans[0]?.inventory ?? [], 'crowbar')).toBe(0);
    expect(countItem(next.baseInventory, 'crowbar')).toBe(before + 1);
  });

  it('keeps food’s expiry turn when it moves', () => {
    const next = transferStack(setup(), 'h1', 0, 2); // the bread
    const bread = next.baseInventory.find((s) => s.item === 'bread');
    expect(bread).toMatchObject({ quantity: 2, expiresAtTurn: ITEMS.bread.expiresInTurns });
  });

  it('does not change the state passed in', () => {
    const game = setup();
    const snapshot = structuredClone(game);
    transferStack(game, 'h1', 0, 1);
    expect(game).toEqual(snapshot);
  });

  it('is not allowed while travelling', () => {
    const game = sendScout(setup()); // now travelling there
    expect(itemDestination(game, 'h1')).toBeNull();
    expect(canTransfer(game, 'h1')).toMatch(/travelling/);
    expect(transferStack(game, 'h1', 0, 1)).toBe(game);
  });

  it('drops items at the location while visiting it', () => {
    const [first, ...rest] = setup().locations;
    if (!first) throw new Error('no location');
    let game: GameState = { ...setup(), locations: [{ ...first, distance: 1 }, ...rest] };
    game = resolveTurn(game, [{ kind: 'visit', locationId: first.id, humanIds: ['h1'] }]);
    expect(itemDestination(game, 'h1')).toMatchObject({ type: 'location' });

    const next = transferStack(game, 'h1', 1, 1);
    const location = next.locations.find((l) => l.id === first.id);
    expect(countItem(location?.hidden.items ?? [], 'crowbar')).toBeGreaterThanOrEqual(1);
    expect(countItem(next.humans[0]?.inventory ?? [], 'crowbar')).toBe(0);
  });

  it('does not let a scout leave items at the location', () => {
    let game = sendScout(setup());
    game = resolveTurn(game); // arrived: scouting (on site)
    expect(itemDestination(game, 'h1')).toBeNull();
    expect(canTransfer(game, 'h1')).toMatch(/Scouts can't leave items behind/);
    expect(canDrop(game, 'h1', 1, 1)).toMatch(/Scouts can't leave items behind/);
    expect(transferStack(game, 'h1', 1, 1)).toBe(game);

    // And on the way back, travelling: not allowed either.
    expect(canTransfer(resolveTurn(game), 'h1')).toMatch(/travelling/);
  });
});

describe('moving part of a stack', () => {
  it('moves only the chosen amount, leaving the rest', () => {
    const next = transferStack(setup(), 'h1', 0, 1); // 1 of 2 bread
    expect(countItem(next.humans[0]?.inventory ?? [], 'bread')).toBe(1);
    expect(countItem(next.baseInventory, 'bread')).toBeGreaterThanOrEqual(1);
  });

  it('rejects amounts outside 1 to the stack size', () => {
    const game = setup();
    expect(canDrop(game, 'h1', 0, 0)).toMatch(/between 1 and 2/);
    expect(canDrop(game, 'h1', 0, 3)).toMatch(/between 1 and 2/);
    expect(transferStack(game, 'h1', 0, 3)).toBe(game);
  });

  it('starts a new base stack rather than going over 99', () => {
    const game = {
      ...setup(),
      baseInventory: [
        { item: 'bread' as const, quantity: 99, expiresAtTurn: ITEMS.bread.expiresInTurns },
      ],
    };
    expect(canDrop(game, 'h1', 0, 1)).toBeNull(); // h1's bread has the same expiry
    const next = transferStack(game, 'h1', 0, 1);
    expect(next.baseInventory.filter((s) => s.item === 'bread').map((s) => s.quantity)).toEqual([
      99, 1,
    ]);
  });
});

describe('taking items from the base', () => {
  /** A game with a known base: 10 gas cans (5 kg each), 2 cars and 3 bandages. */
  function baseSetup(): GameState {
    const game = setup();
    const baseInventory = addItem(
      addItem(addItem([], 'gasCan', 10), 'familySedan', 2),
      'bandages',
      3,
    );
    return { ...game, baseInventory };
  }
  const index = (game: GameState, item: string) =>
    game.baseInventory.findIndex((s) => s.item === item);

  it('gives the chosen amount to a survivor at the base', () => {
    const game = baseSetup();
    const next = takeFromBase(game, index(game, 'bandages'), 'h1', 2);
    expect(countItem(next.humans[0]?.inventory ?? [], 'bandages')).toBe(2);
    expect(countItem(next.baseInventory, 'bandages')).toBe(1);
  });

  it('refuses to over-encumber a survivor', () => {
    const game = baseSetup();
    const h1 = game.humans[0];
    if (!h1) throw new Error('no survivor');
    const fits = maxReceivable(
      h1,
      game.baseInventory[index(game, 'gasCan')] ?? { item: 'gasCan', quantity: 0 },
    );
    expect(fits).toBeLessThan(10);
    expect(canTakeFromBase(game, index(game, 'gasCan'), 'h1', fits + 1)).toMatch(/Too heavy/);
    expect(canTakeFromBase(game, index(game, 'gasCan'), 'h1', fits)).toBeNull();
    const heavy = carriedWeight(
      takeFromBase(game, index(game, 'gasCan'), 'h1', fits).humans[0] ?? h1,
    );
    expect(heavy).toBeLessThanOrEqual(encumbranceCapacity(h1));
  });

  it('refuses a second vehicle', () => {
    let game = baseSetup();
    game = takeFromBase(game, index(game, 'familySedan'), 'h1', 1);
    expect(vehicleCount(game.humans[0]?.inventory ?? [])).toBe(1);
    expect(canTakeFromBase(game, index(game, 'familySedan'), 'h1', 1)).toMatch(/1 vehicle/);
  });

  it('only gives items to survivors who are at the base', () => {
    const game = sendScout(baseSetup());
    expect(humansAtBase(game).map((h) => h.id)).not.toContain('h1');
    expect(canTakeFromBase(game, index(game, 'bandages'), 'h1', 1)).toMatch(/isn't at the base/);
  });
});
