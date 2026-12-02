import { ITEMS } from '@/content';
import { canFillNeed, fillNeed } from './fillNeed';
import { statMax, type Human, type InventoryStack } from './humans';
import { newGame } from './newGame';
import type { GameState } from './state';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;

/** h1 (at base) carrying `inventory`, with these stats; the base holds `base`. */
function setup(
  inventory: InventoryStack[],
  stats: Partial<Human['stats']>,
  base: InventoryStack[] = [],
): GameState {
  const game = newGame('FILL');
  return {
    ...game,
    baseInventory: base,
    humans: game.humans.map((h) =>
      h.id === 'h1' ? { ...h, inventory, stats: { ...h.stats, ...stats } } : h,
    ),
  };
}

describe('fillNeed', () => {
  it('eats the soonest-to-spoil food first and stops once full', () => {
    const max = statMax(h1(newGame('FILL')), 'hunger');
    const game = setup(
      [
        { item: 'bread', quantity: 5, expiresAtTurn: 50 },
        { item: 'bread', quantity: 5, expiresAtTurn: 10 },
        { item: 'cannedBeans', quantity: 5 },
      ],
      { hunger: max - 1 },
    );
    const after = fillNeed(game, 'h1', 'hunger');
    expect(h1(after).stats.hunger).toBe(max);
    // One bread was enough, taken from the stack that spoils at turn 10.
    expect(h1(after).inventory).toEqual([
      { item: 'bread', quantity: 5, expiresAtTurn: 50 },
      { item: 'bread', quantity: 4, expiresAtTurn: 10 },
      { item: 'cannedBeans', quantity: 5 },
    ]);
  });

  it('keeps eating until full, or until the food runs out', () => {
    const game = setup([{ item: 'cannedBeans', quantity: 50 }], { hunger: 0 });
    const after = fillNeed(game, 'h1', 'hunger');
    const max = statMax(h1(after), 'hunger');
    expect(h1(after).stats.hunger).toBe(max);
    const left = h1(after).inventory[0]?.quantity ?? 0;
    expect(left).toBeLessThan(50);

    const little = setup([{ item: 'cannedBeans', quantity: 1 }], { hunger: 0 });
    const ate = fillNeed(little, 'h1', 'hunger');
    expect(h1(ate).inventory).toEqual([]);
    expect(h1(ate).stats.hunger).toBeGreaterThan(0);
    expect(h1(ate).stats.hunger).toBeLessThan(max);
  });

  it('drinks for thirst, using base supplies at the base', () => {
    const game = setup([], { thirst: 0 }, [{ item: 'waterBottle', quantity: 20 }]);
    const after = fillNeed(game, 'h1', 'thirst');
    expect(h1(after).stats.thirst).toBe(statMax(h1(after), 'thirst'));
    expect(after.baseInventory[0]?.quantity ?? 0).toBeLessThan(20);
    expect(ITEMS.waterBottle.restores.thirst).toBeGreaterThan(0);
  });

  it('says why not when full, without food, or for an unknown survivor', () => {
    const max = statMax(h1(newGame('FILL')), 'hunger');
    const full = setup([{ item: 'cannedBeans', quantity: 1 }], { hunger: max });
    expect(canFillNeed(full, 'h1', 'hunger')).toMatch(/isn’t hungry/);
    expect(fillNeed(full, 'h1', 'hunger')).toBe(full);

    const empty = setup([], { hunger: 0, thirst: 0 });
    expect(canFillNeed(empty, 'h1', 'hunger')).toMatch(/nothing to eat/);
    expect(canFillNeed(empty, 'h1', 'thirst')).toMatch(/nothing to drink/);
    expect(canFillNeed(empty, 'nobody', 'hunger')).toBe('Unknown survivor.');
  });

  it('does not change the state it was given', () => {
    const game = setup([{ item: 'cannedBeans', quantity: 3 }], { hunger: 0 });
    const copy = structuredClone(game);
    fillNeed(game, 'h1', 'hunger');
    expect(game).toEqual(copy);
  });
});
