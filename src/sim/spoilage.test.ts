import { ITEMS } from '@/content';
import { addItem, countItem, type InventoryStack } from './humans';
import { newGame } from './newGame';
import { spoilFood } from './spoilage';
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
    const water = ITEMS.waterBottle.expiresInTurns;
    let g: GameState = {
      ...start,
      base: { ...start.base, staticDefence: 100_000 },
      // Water spoils fastest of the starting food; store some that spoils mid-test.
      baseInventory: addItem(start.baseInventory, 'waterBottle', 5, -water + 20),
    };
    for (let i = 0; i < 60; i++) {
      g = resolveTurn(g);
      for (const s of g.baseInventory) {
        if (s.expiresAtTurn !== undefined) expect(s.expiresAtTurn).toBeGreaterThan(g.turnsElapsed);
      }
    }
    expect(g.baseInventory.some((s) => s.item === 'waterBottle' && s.expiresAtTurn === 20)).toBe(
      false,
    );
  });
});
