import { ITEMS } from '@/content';
import { addItem, countItem, type InventoryStack } from './humans';
import { newGame } from './newGame';
import { isRefrigerated, spoilFood } from './spoilage';
import type { GameState } from './state';
import { resolveTurn } from './turn';

const BEANS = ITEMS.cannedBeans.expiresInTurns;

/** A game with nothing anywhere, then these inventories. */
function game(turnsElapsed: number, items: InventoryStack[]): GameState {
  const g = newGame('SPOIL');
  return {
    ...g,
    turnsElapsed,
    baseInventory: items,
    humans: g.humans.map((h) => ({ ...h, inventory: items })),
    locations: g.locations.map((l) => ({
      ...l,
      hidden: {
        ...l.hidden,
        items,
        npc: l.hidden.npc
          ? { ...l.hidden.npc, human: { ...l.hidden.npc.human, inventory: items } }
          : null,
      },
    })),
  };
}

/** Every inventory spoilFood looks at. */
function allInventories(g: GameState): InventoryStack[][] {
  return [
    g.baseInventory,
    ...g.humans.map((h) => h.inventory),
    ...g.locations.map((l) => l.hidden.items),
    ...g.locations.flatMap((l) => (l.hidden.npc ? [l.hidden.npc.human.inventory] : [])),
  ];
}

const run = (g: GameState) => {
  spoilFood(g);
  return g;
};

describe('spoilFood', () => {
  it('keeps food until its expiry turn, then throws it away everywhere', () => {
    // Found on turn 0: expires at BEANS.
    const items = addItem(addItem([], 'cannedBeans', 3, 0), 'crowbar', 1);
    const before = run(structuredClone(game(BEANS - 1, items)));
    for (const inv of allInventories(before)) expect(countItem(inv, 'cannedBeans')).toBe(3);

    const at = run(structuredClone(game(BEANS, items)));
    for (const inv of allInventories(at)) {
      expect(countItem(inv, 'cannedBeans')).toBe(0);
      expect(countItem(inv, 'crowbar')).toBe(1); // non-food is untouched
    }
  });

  it('covers NPCs waiting at locations (at least one location in the test seed has one)', () => {
    const items = addItem([], 'cannedBeans', 1, 0);
    const g = run(structuredClone(game(BEANS + 10, items)));
    const npcs = g.locations.flatMap((l) => (l.hidden.npc ? [l.hidden.npc.human] : []));
    for (const npc of npcs) expect(npc.inventory).toEqual([]);
  });

  it('only throws away the stacks that have spoiled, keeping fresher ones of the same food', () => {
    const items = addItem(addItem([], 'cannedBeans', 2, 0), 'cannedBeans', 5, 10);
    const g = run(structuredClone(game(BEANS, items)));
    expect(g.baseInventory).toEqual([
      { item: 'cannedBeans', quantity: 5, expiresAtTurn: BEANS + 10 },
    ]);
  });

  it('never touches items without an expiry', () => {
    const items = addItem(addItem([], 'wood', 50), 'firstAidKit', 2);
    const g = run(structuredClone(game(100_000, items)));
    for (const inv of allInventories(g)) expect(inv).toEqual(items);
  });

  it('over many turns, no food past its expiry is ever left in the base', () => {
    const start = newGame('SPOIL-MANY');
    const juice = ITEMS.fruitJuice.expiresInTurns;
    let g: GameState = {
      ...start,
      base: { ...start.base, staticDefence: 100_000 },
      // Store some juice that spoils mid-test.
      baseInventory: addItem(start.baseInventory, 'fruitJuice', 5, -juice + 20),
    };
    for (let i = 0; i < 60; i++) {
      g = resolveTurn(g);
      for (const s of g.baseInventory) {
        if (s.expiresAtTurn !== undefined) expect(s.expiresAtTurn).toBeGreaterThan(g.turnsElapsed);
      }
    }
    expect(g.baseInventory.some((s) => s.item === 'fruitJuice' && s.expiresAtTurn === 20)).toBe(
      false,
    );
  });

  it('never spoils Water Bottles, however long they are kept', () => {
    const g = structuredClone(game(100_000, addItem([], 'waterBottle', 5, 0)));
    spoilFood(g);
    for (const inv of allInventories(g)) expect(countItem(inv, 'waterBottle')).toBe(5);
  });
});

describe('refrigeration (a Kitchen with the power on)', () => {
  /** A safe run with base-stored food spoiling at `expires`, a Kitchen at `kitchen` and a Generator with `fuel` turns. */
  function fridge(kitchen: number, fuel: number, on = true): GameState {
    const g = newGame('FRIDGE');
    return {
      ...g,
      baseInventory: [{ item: 'carrots', quantity: 3, expiresAtTurn: 2 }],
      humans: g.humans.map((h) => ({ ...h, inventory: [] })),
      base: {
        ...g.base,
        staticDefence: 100_000,
        facilities: ['kitchen', 'generator'],
        builtAtTurn: { kitchen: 0, generator: 0 },
        levels: { kitchen, generator: 1 },
        generator: { on, fuelTurns: fuel },
      },
    };
  }
  const carrots = (g: GameState) => countItem(g.baseInventory, 'carrots');

  it('says when base storage is refrigerated', () => {
    expect(isRefrigerated(fridge(1, 10))).toBe(true);
    expect(isRefrigerated(fridge(2, 10))).toBe(true);
    expect(
      isRefrigerated({
        ...fridge(1, 10),
        base: { ...fridge(1, 10).base, facilities: ['generator'] },
      }),
    ).toBe(false); // no Kitchen, no fridge
    expect(isRefrigerated(fridge(2, 0))).toBe(false); // out of fuel
    expect(isRefrigerated(fridge(2, 10, false))).toBe(false); // switched off
  });

  it('keeps base food from spoiling while the power is on, over many turns', () => {
    // (8 turns: few enough that nobody gets thirsty and eats the carrots.)
    let g = fridge(2, 100);
    for (let i = 0; i < 8; i++) g = resolveTurn(g);
    expect(carrots(g)).toBe(3);
    expect(g.baseInventory[0]?.expiresAtTurn).toBe(g.turnsElapsed + 2); // time left unchanged
  });

  it('lets the clock run on once the power goes, and food spoils as usual without it', () => {
    let g = fridge(2, 4); // power for 4 turns
    for (let i = 0; i < 4; i++) g = resolveTurn(g);
    expect(carrots(g)).toBe(3);
    g = resolveTurn(resolveTurn(g));
    expect(carrots(g)).toBe(0);
    let unpowered = fridge(1, 0); // no fuel
    for (let i = 0; i < 2; i++) unpowered = resolveTurn(unpowered);
    expect(carrots(unpowered)).toBe(0);
  });

  it('only protects base storage, not what survivors carry', () => {
    const base = fridge(2, 100);
    const g = {
      ...base,
      humans: base.humans.map((h) =>
        h.id === 'h1'
          ? { ...h, inventory: [{ item: 'carrots' as const, quantity: 1, expiresAtTurn: 2 }] }
          : h,
      ),
    };
    const next = resolveTurn(resolveTurn(g));
    expect(countItem(next.humans.find((h) => h.id === 'h1')?.inventory ?? [], 'carrots')).toBe(0);
    expect(carrots(next)).toBe(3);
  });
});
