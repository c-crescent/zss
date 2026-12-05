import { ITEMS } from '@/content';
import { canFillNeed, canRestoreAll, fillNeed, restoreAll } from './fillNeed';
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
    // Full, or short by less than half a can (the next one would mostly go to waste).
    expect(max - h1(after).stats.hunger).toBeLessThan(ITEMS.cannedBeans.restores.hunger / 2);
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
    const short = statMax(h1(after), 'thirst') - h1(after).stats.thirst;
    expect(short).toBeLessThan(ITEMS.waterBottle.restores.thirst / 2);
    expect(after.baseInventory[0]?.quantity ?? 0).toBeLessThan(20);
    expect(ITEMS.waterBottle.restores.thirst).toBeGreaterThan(0);
  });

  it('drinks before eating salad for thirst, and skips a drink mostly lost to the cap', () => {
    const max = statMax(h1(newGame('FILL')), 'thirst');
    const game = setup(
      [
        { item: 'lettuce', quantity: 1, expiresAtTurn: 28 },
        { item: 'rainwater', quantity: 1, expiresAtTurn: 56 },
      ],
      { thirst: max - 42 },
    );
    const after = fillNeed(game, 'h1', 'thirst');
    // Rainwater (40) first; the lettuce (10) would be 8 over: left alone.
    expect(h1(after).stats.thirst).toBe(max - 2);
    expect(h1(after).inventory).toEqual([{ item: 'lettuce', quantity: 1, expiresAtTurn: 28 }]);
  });

  it('does not open a second water bottle for the last few points', () => {
    const max = statMax(h1(newGame('FILL')), 'thirst');
    const game = setup([{ item: 'waterBottle', quantity: 5 }], { thirst: max - 56 });
    const after = fillNeed(game, 'h1', 'thirst');
    expect(h1(after).stats.thirst).toBe(max - 16);
    expect(h1(after).inventory[0]?.quantity).toBe(4);
  });

  it('prefers drinks that fit what is missing, then stops short', () => {
    const max = statMax(h1(newGame('FILL')), 'thirst');
    const game = setup(
      [
        { item: 'icedTea', quantity: 1, expiresAtTurn: 224 },
        { item: 'sparklingWater', quantity: 1, expiresAtTurn: 448 },
        { item: 'waterBottle', quantity: 1 },
      ],
      { thirst: max - 43 },
    );
    const after = fillNeed(game, 'h1', 'thirst');
    // Tea (18) and sparkling water (20) fit, soonest-to-spoil first; the
    // water bottle (40) would lose 35 of 40 for the last 5 points: left alone.
    expect(h1(after).stats.thirst).toBe(max - 5);
    expect(h1(after).inventory).toEqual([{ item: 'waterBottle', quantity: 1 }]);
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

describe('fillNeed for health', () => {
  const max = statMax(h1(newGame('FILL')), 'health');

  it('is refused when unhurt or with no medicine', () => {
    expect(canFillNeed(setup([{ item: 'bandages', quantity: 1 }], {}), 'h1', 'health')).toMatch(
      /isn’t hurt/,
    );
    expect(canFillNeed(setup([], { health: 10 }), 'h1', 'health')).toMatch(/no medicine/);
    // Antibiotics treat an infection; they don't heal.
    expect(
      canFillNeed(setup([{ item: 'antibiotics', quantity: 1 }], { health: 10 }), 'h1', 'health'),
    ).toMatch(/no medicine/);
  });

  it('uses the small medicine that fits and saves the big ones for later', () => {
    const game = setup(
      [
        { item: 'firstAidKit', quantity: 1 },
        { item: 'sutureKit', quantity: 1 },
        { item: 'bandages', quantity: 3 },
      ],
      { health: max - 20 },
    );
    const after = fillNeed(game, 'h1', 'health');
    expect(h1(after).stats.health).toBeGreaterThan(max - 20);
    expect(h1(after).stats.health).toBeLessThanOrEqual(max);
    expect(h1(after).inventory.find((s) => s.item === 'firstAidKit')?.quantity).toBe(1);
    expect(h1(after).inventory.find((s) => s.item === 'sutureKit')?.quantity).toBe(1);
  });

  it('keeps going until full, then into the base store, never past the maximum', () => {
    const game = setup([{ item: 'bandages', quantity: 1 }], { health: 1 }, [
      { item: 'firstAidKit', quantity: 10 },
    ]);
    const after = fillNeed(game, 'h1', 'health');
    expect(h1(after).stats.health).toBeLessThanOrEqual(max);
    expect(h1(after).stats.health).toBeGreaterThan(h1(game).stats.health + 15);
    expect(h1(after).inventory.find((s) => s.item === 'bandages')).toBeUndefined();
  });
});

describe('restoreAll', () => {
  it('does what each need’s own click does, in turn, and skips what cannot be done', () => {
    const inventory = [
      { item: 'cannedBeans' as const, quantity: 20 },
      { item: 'bandages' as const, quantity: 20 },
    ];
    const game = setup(inventory, { health: 10, hunger: 0 }); // thirst full, no drink anyway
    const manual = fillNeed(fillNeed(game, 'h1', 'health'), 'h1', 'hunger');
    expect(restoreAll(game, 'h1')).toEqual(manual);
    expect(canRestoreAll(game, 'h1')).toBeNull();
  });

  it('is refused, with every reason, when nothing can be done', () => {
    const game = setup([], { health: 10, hunger: 0, thirst: 0 });
    const reason = canRestoreAll(game, 'h1');
    expect(reason).toMatch(/no medicine/);
    expect(reason).toMatch(/nothing to eat/);
    expect(reason).toMatch(/nothing to drink/);
    expect(restoreAll(game, 'h1')).toBe(game);
  });
});
