import { COOKING_RULES, FINDABLE_ITEM_IDS, ITEMS, SKILL_IDS, type ItemId } from '@/content';
import { GAME_OVER_REASON } from '../gameOver';
import { addItem, countItem, skillValue, type Human } from '../humans';
import { canAssign } from '../missions';
import { activityOf } from '../needs';
import { newGame } from '../newGame';
import { canRest } from '../rest';
import type { Rng } from '../rng';
import { deserialize, serialize } from '../save';
import type { GameState } from '../state';
import { resolveTurn } from '../turn';
import {
  cancelCooking,
  canStartCooking,
  cookingScore,
  cookMeals,
  mealChances,
  startCooking,
} from './cooking';

/** The Luck every test cook has, so `score` below is exactly Cooking + Luck. */
const LUCK = 10;

/** h1 with Luck 10 and a cooking score (Cooking + Luck) of exactly `score`. */
const withCooking = (h: Human, score: number): Human => {
  const trained = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
  return {
    ...h,
    attributes: { ...h.attributes, luck: LUCK },
    trainedSkills: { ...trained, cooking: score - LUCK - h.attributes.intelligence },
  };
};

/** A game with a Kitchen, h1's cooking score at 50 (Cooking 40 + Luck 10), and some food in base storage. */
function kitchenGame(opts: { kitchen?: boolean; cooking?: number } = {}): GameState {
  const game = newGame('COOKING');
  return {
    ...game,
    humans: game.humans.map((h) => (h.id === 'h1' ? withCooking(h, opts.cooking ?? 50) : h)),
    base: { ...game.base, facilities: opts.kitchen === false ? [] : ['kitchen'] },
    baseInventory: addItem(addItem([], 'cannedBeans', 3), 'riceBag', 1),
  };
}

/** An Rng whose d100 always rolls `roll`. */
const fixedRoll = (roll: number): Rng => ({
  next: () => 0,
  int: () => roll,
  chance: () => false,
  pick: (items) => items[0] as never,
  pickWeighted: (items) => items[0] as never,
  state: () => 0,
});

/** Runs the cooking phase on a copy, like resolveTurn's draft. */
function cook(g: GameState, roll: number): GameState {
  const draft = structuredClone(g);
  cookMeals(draft, fixedRoll(roll));
  return draft;
}

const meals = (g: GameState) => ({
  simple: countItem(g.baseInventory, 'simpleMeal'),
  fine: countItem(g.baseInventory, 'fineMeal'),
  excellent: countItem(g.baseInventory, 'excellentMeal'),
});

describe('starting to cook', () => {
  it('needs a Kitchen', () => {
    const g = kitchenGame({ kitchen: false });
    expect(canStartCooking(g, 'h1', ['cannedBeans'])).toBe('Build a Kitchen to cook.');
    expect(canStartCooking(kitchenGame(), 'h1', ['cannedBeans'])).toBeNull();
  });

  it('takes 1 or 2 food ingredients that are in base storage', () => {
    const g = kitchenGame();
    expect(canStartCooking(g, 'h1', [])).toBe('Pick at least one ingredient.');
    expect(canStartCooking(g, 'h1', ['cannedBeans', 'riceBag'])).toBeNull();
    expect(canStartCooking(g, 'h1', ['cannedBeans', 'cannedBeans'])).toBeNull();
    expect(canStartCooking(g, 'h1', ['cannedBeans', 'riceBag', 'cannedBeans'])).toMatch(
      /at most 2/,
    );
    expect(canStartCooking(g, 'h1', ['riceBag', 'riceBag'])).toMatch(/Not enough Bag of Rice/);
    expect(canStartCooking(g, 'h1', ['cannedTuna'])).toMatch(/Not enough Canned Tuna/);
    expect(canStartCooking(g, 'h1', ['cookbook'])).toBe('Cookbook can’t be cooked.');
    const withMeal = { ...g, baseInventory: addItem(g.baseInventory, 'simpleMeal') };
    expect(canStartCooking(withMeal, 'h1', ['simpleMeal'])).toBe('Simple Meal can’t be cooked.');
  });

  it('allows only one cook a turn, who is still free to rest, train or go out', () => {
    const g = startCooking(kitchenGame(), 'h1', ['cannedBeans']);
    expect(g.base.cooking).toEqual({ cookId: 'h1', ingredients: ['cannedBeans'] });
    expect(canStartCooking(g, 'h2', ['riceBag'])).toBe('Someone is already cooking.');
    expect(activityOf(g, 'h1')).toBe('idle');
    expect(canRest(g, 'h1')).toBeNull();
    const location = g.locations[0];
    if (!location) throw new Error('no locations');
    expect(canAssign(g, 'h1', location.id, 'scout')).toBeNull();
    // Someone with a job can cook too, and one who sets out still leaves a meal behind.
    const training = { ...kitchenGame(), base: { ...kitchenGame().base, traineeId: 'h1' } };
    expect(canStartCooking(training, 'h1', ['cannedBeans'])).toBeNull();
    const far = { ...g, locations: g.locations.map((l) => ({ ...l, distance: 3 })) };
    const gone = resolveTurn(far, [{ kind: 'scout', locationId: location.id, humanIds: ['h1'] }]);
    expect(gone.missions).toHaveLength(1);
    expect(meals(gone).simple).toBe(1);
  });

  it('is refused for someone away on a mission', () => {
    const g = kitchenGame();
    const locationId = g.locations[0]?.id ?? '';
    const away = {
      ...g,
      missions: [
        { id: 'm1', kind: 'scout' as const, locationId, humanIds: ['h1'], startedAtTurn: 0 },
      ],
    };
    expect(canStartCooking(away, 'h1', ['cannedBeans'])).toMatch(/away on a mission/);
  });

  it('can be cancelled without using anything', () => {
    const g = cancelCooking(startCooking(kitchenGame(), 'h1', ['cannedBeans']));
    expect(g.base.cooking).toBeNull();
    expect(countItem(g.baseInventory, 'cannedBeans')).toBe(3);
  });

  it('is refused once the game is over', () => {
    const over = { ...kitchenGame(), humans: [] };
    expect(canStartCooking(over, 'h1', ['cannedBeans'])).toBe(GAME_OVER_REASON);
  });
});

describe('cooking a meal (end of turn)', () => {
  const started = (ingredients: ItemId[], cooking = 50) =>
    startCooking(kitchenGame({ cooking }), 'h1', ingredients);

  it('uses the ingredients, always makes a Simple Meal, logs it and clears the job', () => {
    const g = cook(started(['cannedBeans', 'riceBag']), 100); // a failed roll
    expect(countItem(g.baseInventory, 'cannedBeans')).toBe(2);
    expect(countItem(g.baseInventory, 'riceBag')).toBe(0);
    expect(meals(g)).toEqual({ simple: 1, fine: 0, excellent: 0 });
    expect(g.base.cooking).toBeNull();
    expect(g.log.at(-1)?.message).toMatch(
      /cooked Canned Beans and Bag of Rice into a Simple Meal \(rolled 100 against 50\)/,
    );
  });

  it('with 2 ingredients, adds a Fine Meal on a success and an Excellent Meal on a critical one', () => {
    // Score 50. Critical below 50 ÷ 3 (rolls 1–16), success below 50.
    const two = () => started(['cannedBeans', 'riceBag']);
    expect(meals(cook(two(), 16))).toEqual({ simple: 1, fine: 0, excellent: 1 });
    expect(meals(cook(two(), 17))).toEqual({ simple: 1, fine: 1, excellent: 0 });
    expect(meals(cook(two(), 49))).toEqual({ simple: 1, fine: 1, excellent: 0 });
    expect(meals(cook(two(), 50))).toEqual({ simple: 1, fine: 0, excellent: 0 });
    // The same item twice counts as 2 ingredients too.
    expect(meals(cook(started(['cannedBeans', 'cannedBeans']), 1)).excellent).toBe(1);
  });

  it('with 1 ingredient, makes only a Simple Meal, without rolling', () => {
    const one = started(['cannedBeans']);
    for (const roll of [1, 16, 49]) {
      expect(meals(cook(one, roll))).toEqual({ simple: 1, fine: 0, excellent: 0 });
    }
    const after = resolveTurn(one);
    expect(after.log.some((l) => /into a Simple Meal\.$/.test(l.message))).toBe(true);
    // No roll means the turn stream moves exactly as if nobody had cooked.
    expect(after.rng).toBe(resolveTurn(kitchenGame()).rng);
    const h1 = one.humans.find((h) => h.id === 'h1') as Human;
    expect(mealChances(h1, 1)).toEqual({ excellent: 0, fine: 0 });
  });

  it('scores Cooking + the cook’s Luck, with no bonus for the second ingredient', () => {
    const h1 = kitchenGame().humans.find((h) => h.id === 'h1') as Human;
    expect(skillValue(h1, 'cooking')).toBe(40);
    expect(cookingScore(h1)).toEqual({ formula: 'Cooking + Luck', working: '40 + 10', result: 50 });
    const luckier = { ...h1, attributes: { ...h1.attributes, luck: 18 } };
    expect(cookingScore(luckier).result).toBe(58);
    expect(mealChances(h1, 2)).toEqual({ excellent: 16, fine: 33 });
    expect(COOKING_RULES.ingredientsForExtraMeal).toBe(2);
  });

  it('makes an Excellent Meal about half as likely as a Fine one, at any score', () => {
    const h1 = kitchenGame().humans.find((h) => h.id === 'h1') as Human;
    for (const score of [15, 30, 45, 60, 75, 90]) {
      const { excellent, fine } = mealChances(withCooking(h1, score), 2);
      expect(excellent).toBeGreaterThan(0);
      expect(fine / excellent).toBeGreaterThanOrEqual(1.8);
      expect(fine / excellent).toBeLessThanOrEqual(2.5);
    }
  });

  it('cooks nothing, and uses nothing, if an ingredient has gone', () => {
    const g = started(['riceBag']);
    const g2 = cook({ ...g, baseInventory: addItem([], 'cannedBeans', 3) }, 1);
    expect(meals(g2)).toEqual({ simple: 0, fine: 0, excellent: 0 });
    expect(countItem(g2.baseInventory, 'cannedBeans')).toBe(3);
    expect(g2.base.cooking).toBeNull();
    expect(g2.log.at(-1)?.message).toMatch(/couldn’t cook: the Bag of Rice was gone/);
  });

  it('happens when the turn ends, and the meals keep for 3 days', () => {
    const g = resolveTurn(started(['cannedBeans']));
    expect(g.base.cooking).toBeNull();
    expect(meals(g).simple).toBe(1);
    const meal = g.baseInventory.find((s) => s.item === 'simpleMeal');
    expect(meal?.expiresAtTurn).toBe(ITEMS.simpleMeal.expiresInTurns);
  });

  it('saves a meal in progress', () => {
    const g = started(['cannedBeans', 'riceBag']);
    expect(deserialize(serialize(g))).toEqual(g);
  });
});

describe('meals can only be cooked', () => {
  const MEALS: ItemId[] = ['simpleMeal', 'fineMeal', 'excellentMeal'];

  it('leaves meals out of every random item pool', () => {
    for (const m of MEALS) expect(FINDABLE_ITEM_IDS).not.toContain(m);
  });

  it('never gives a meal to a new run, its locations or its caravans', () => {
    for (let i = 0; i < 30; i++) {
      let g = newGame(`NO-MEALS-${i}`);
      for (let t = 0; t < 30; t++) g = resolveTurn(g);
      const stacks = [
        ...g.baseInventory,
        ...g.humans.flatMap((h) => h.inventory),
        ...g.locations.flatMap((l) => [
          ...l.hidden.items,
          ...(l.hidden.npc?.human.inventory ?? []),
        ]),
        ...(g.caravan?.stock ?? []),
      ];
      for (const s of stacks) expect(MEALS).not.toContain(s.item);
    }
  });
});
