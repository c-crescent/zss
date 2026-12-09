import { ITEM_IDS, ITEMS, itemDef } from '@/content';
import { canEatFood, consumedVerb, eatFood, foodGain, foodReliefFor, isDrink } from './eat';
import { GAME_OVER_REASON } from './gameOver';
import { addItem, statMax, type Human, type InventoryStack } from './humans';
import { lookAfterThemselves } from './needs';
import { newGame } from './newGame';
import type { GameState } from './state';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;

/** h1 carrying `inventory`, with these stats. */
function carrying(inventory: InventoryStack[], stats: Partial<Human['stats']> = {}): GameState {
  const game = newGame('EAT');
  return {
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1' ? { ...h, inventory, stats: { ...h.stats, ...stats } } : h,
    ),
  };
}

describe('drinks and food', () => {
  it('marks water, juice, milk and the like as drinks, and nothing that is not food', () => {
    for (const id of ['waterBottle', 'fruitJuice', 'milk', 'waterJug', 'sportsDrink'] as const) {
      expect(isDrink(id)).toBe(true);
    }
    for (const id of [
      'cannedBeans',
      'simpleMeal',
      'excellentMeal',
      'watermelon',
      'cookbook',
    ] as const) {
      expect(isDrink(id)).toBe(false);
    }
    // Every drink quenches thirst.
    for (const id of ITEM_IDS.filter(isDrink)) {
      const d = itemDef(id);
      expect(d.category === 'food' && (d.restores.thirst ?? 0) > 0).toBe(true);
    }
  });

  it('says "ate" for food and meals, "drank" for drinks', () => {
    expect(consumedVerb('simpleMeal')).toBe('ate');
    expect(consumedVerb('fineMeal')).toBe('ate');
    expect(consumedVerb('cannedSoup')).toBe('ate');
    expect(consumedVerb('waterBottle')).toBe('drank');
  });
});

describe('eating and drinking by hand', () => {
  it('eats one, restoring hunger, and logs it', () => {
    const g = carrying(addItem([], 'cannedBeans', 2, 0), { hunger: 30 });
    const next = eatFood(g, 'h1', 0);
    expect(h1(next).stats.hunger).toBe(Math.min(statMax(h1(g), 'hunger'), 30 + 25));
    expect(h1(next).inventory[0]?.quantity).toBe(1);
    expect(next.log.at(-1)?.message).toMatch(/ate Canned Beans \(\+25 hunger\)/);
  });

  it('drinks a drink, and eats a meal (never "drank" a meal)', () => {
    const water = carrying(addItem([], 'waterBottle', 1, 0), { thirst: 10 });
    expect(eatFood(water, 'h1', 0).log.at(-1)?.message).toMatch(
      /drank Water Bottle \(\+40 thirst\)/,
    );
    const meal = carrying(addItem([], 'simpleMeal', 1, 0), { hunger: 10, thirst: 10 });
    expect(eatFood(meal, 'h1', 0).log.at(-1)?.message).toMatch(
      /ate Simple Meal \(\+30 hunger, \+40 thirst\)/,
    );
  });

  it('gets the Dining Area bonus at the base', () => {
    const g = carrying(addItem([], 'cannedBeans', 1, 0), { hunger: 10 });
    const dining = { ...g, base: { ...g.base, facilities: ['diningArea' as const] } };
    expect(foodGain(dining, 'h1', 'cannedBeans')).toEqual({ hunger: 30, thirst: 0 });
    expect(h1(eatFood(dining, 'h1', 0)).stats.hunger).toBe(40);
  });

  it('refuses when they are too full, the item isn’t food, or the game is over', () => {
    const full = carrying(addItem([], 'cannedBeans', 1, 0));
    const fed = {
      ...full,
      humans: full.humans.map((h) =>
        h.id === 'h1'
          ? { ...h, stats: { ...h.stats, hunger: statMax(h, 'hunger'), thirst: 0 } }
          : h,
      ),
    };
    expect(canEatFood(fed, 'h1', 0)).toMatch(/too full to eat/);
    expect(eatFood(fed, 'h1', 0)).toBe(fed);
    expect(canEatFood(carrying(addItem([], 'cookbook')), 'h1', 0)).toBe('That isn’t food.');
    const over = { ...full, humans: [] };
    expect(canEatFood(over, 'h1', 0)).toBe(GAME_OVER_REASON);
  });
});

describe('meal relief', () => {
  const tired = { hunger: 10, thirst: 10, stamina: 10, stress: 3 };

  it('has Fine and Excellent Meals restore stamina and ease stress, a Simple Meal neither', () => {
    expect(ITEMS.simpleMeal.relief).toEqual({ stamina: 0, stress: 0 });
    expect(ITEMS.fineMeal.relief).toEqual({ stamina: 15, stress: 1 });
    expect(ITEMS.excellentMeal.relief).toEqual({ stamina: 40, stress: 2 });
  });

  it('applies it when eaten by hand, and logs it', () => {
    const g = carrying(addItem([], 'excellentMeal', 1, 0), tired);
    const next = eatFood(g, 'h1', 0);
    expect(h1(next).stats.stamina).toBe(50);
    expect(h1(next).stats.stress).toBe(1);
    expect(next.log.at(-1)?.message).toMatch(/\+40 stamina, −2 stress\)/);
  });

  it('never takes stress below 0', () => {
    const g = carrying(addItem([], 'excellentMeal', 1, 0), { ...tired, stress: 1 });
    expect(h1(eatFood(g, 'h1', 0)).stats.stress).toBe(0);
  });

  it('adds 20% more stamina (rounded) and stress relief (rounded up) at a base with a Dining Area', () => {
    const g = carrying(addItem([], 'fineMeal', 1, 0), tired);
    const dining = { ...g, base: { ...g.base, facilities: ['diningArea' as const] } };
    expect(foodReliefFor(g, 'h1', 'fineMeal')).toEqual({ stamina: 15, stress: 1 });
    expect(foodReliefFor(dining, 'h1', 'fineMeal')).toEqual({ stamina: 18, stress: 2 });
    expect(foodReliefFor(dining, 'h1', 'cannedBeans')).toEqual({ stamina: 0, stress: 0 });
  });

  it('eases 1 stress per Kitchen level for any food that fills hunger at the base, and drinks and trips away get none', () => {
    const g = carrying(addItem([], 'cannedBeans', 1, 0), tired);
    const kitchen = (level: number) => ({
      ...g,
      base: {
        ...g.base,
        facilities: ['kitchen' as const],
        levels: { ...g.base.levels, kitchen: level },
      },
    });
    expect(foodReliefFor(g, 'h1', 'cannedBeans')).toEqual({ stamina: 0, stress: 0 });
    expect(foodReliefFor(kitchen(1), 'h1', 'cannedBeans')).toEqual({ stamina: 0, stress: 1 });
    expect(foodReliefFor(kitchen(2), 'h1', 'cannedBeans')).toEqual({ stamina: 0, stress: 2 });
    // It adds to a meal's own relief, and the Dining Area then raises the total.
    expect(foodReliefFor(kitchen(1), 'h1', 'fineMeal')).toEqual({ stamina: 15, stress: 2 });
    const both = {
      ...kitchen(1),
      base: { ...kitchen(1).base, facilities: ['kitchen' as const, 'diningArea' as const] },
    };
    expect(foodReliefFor(both, 'h1', 'fineMeal')).toEqual({ stamina: 18, stress: 3 });
    // Water fills no hunger, so the Kitchen eases nothing.
    expect(foodReliefFor(kitchen(2), 'h1', 'waterBottle')).toEqual({ stamina: 0, stress: 0 });
    // Eating by hand takes the stress off.
    const hungry = carrying(addItem([], 'cannedBeans', 1, 0), { hunger: 10, stress: 3 });
    const fed = eatFood(
      { ...hungry, base: { ...hungry.base, facilities: ['kitchen' as const] } },
      'h1',
      0,
    );
    expect(h1(fed).stats.stress).toBe(2);
  });

  it('applies it when eaten on their own', () => {
    const g = carrying(addItem([], 'fineMeal', 1, 0), { thirst: 5, stamina: 10, stress: 3 });
    const draft = structuredClone(g);
    lookAfterThemselves(draft);
    expect(h1(draft).stats.stamina).toBe(25);
    expect(h1(draft).stats.stress).toBe(2);
  });

  it('lets someone eat a meal for the relief alone when fed and watered but worn out', () => {
    const g = carrying(addItem([], 'fineMeal', 1, 0));
    const full = {
      ...g,
      humans: g.humans.map((h) =>
        h.id === 'h1'
          ? {
              ...h,
              stats: {
                ...h.stats,
                hunger: statMax(h, 'hunger'),
                thirst: statMax(h, 'thirst'),
                stamina: 10,
              },
            }
          : h,
      ),
    };
    expect(canEatFood(full, 'h1', 0)).toBeNull();
  });
});

describe('meals spoil and sell', () => {
  it('spoil after 18 turns (4.5 days) and sell 25% below the first pass', () => {
    for (const id of ['simpleMeal', 'fineMeal', 'excellentMeal'] as const) {
      const d = ITEMS[id];
      expect(d.category === 'food' && d.expiresInTurns).toBe(18);
    }
    expect([ITEMS.simpleMeal.value, ITEMS.fineMeal.value, ITEMS.excellentMeal.value]).toEqual([
      8, 19, 38,
    ]);
  });
});

describe('eating on their own', () => {
  it('logs meals as eaten, even when eaten for thirst', () => {
    const g = carrying(addItem([], 'simpleMeal', 1, 0), { thirst: 5 });
    const draft = structuredClone(g);
    lookAfterThemselves(draft);
    expect(draft.log.at(-1)?.message).toMatch(/ate Simple Meal\./);
    expect(ITEMS.simpleMeal.restores.thirst).toBeGreaterThan(ITEMS.simpleMeal.restores.hunger);
  });
});
