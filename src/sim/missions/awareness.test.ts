import { SCOUT_RULES } from '@/content';
import { addItem, countItem, skillValue, type Human } from '../humans';
import type { Location } from '../locations';
import type { GameState } from '../state';
import { sharedGame, withDiceOf } from '../testing';
import { resolveTurn } from '../turn';

/** `human` with their Awareness set to a total of `value` (whatever their attribute). */
const withAwareness = (human: Human, value: number): Human => ({
  ...human,
  trainedSkills: {
    ...human.trainedSkills,
    awareness: human.trainedSkills.awareness + (value - skillValue(human, 'awareness')),
  },
});

/** A game where h1 (with this Awareness) scouts a nearby location holding `items`, and has just got back. */
function scouted(
  awareness: number,
  items: ReturnType<typeof addItem>,
  seed = 'AWARE',
): { game: GameState; location: Location } {
  const base = withDiceOf(sharedGame('AWARE'), seed);
  const first = base.locations[0];
  if (!first) throw new Error('no location');
  const location: Location = {
    ...first,
    distance: 1,
    scouted: false,
    hidden: { ...first.hidden, zombies: 'none', items, npc: null },
  };
  let game: GameState = {
    ...base,
    base: { ...base.base, staticDefence: 100_000 },
    humans: base.humans.map((h) => (h.id === 'h1' ? withAwareness(h, awareness) : h)),
    locations: [location, ...base.locations.slice(1)],
  };
  game = resolveTurn(game, [{ kind: 'scout', locationId: location.id, humanIds: ['h1'] }]);
  for (let t = 0; t < 6 && !game.locations[0]?.scouted; t++) game = resolveTurn(game);
  const result = game.locations[0];
  if (!result?.scouted) throw new Error('scouting did not finish');
  return { game, location: result };
}

const total = (items: Location['hidden']['items']) => items.reduce((n, s) => n + s.quantity, 0);

describe('a scout’s Awareness', () => {
  it('adds up to 10 to ONE stack with a perfect score, and says so', () => {
    const items = addItem(addItem([], 'cookbook', 5), 'bandages', 3);
    const { game, location } = scouted(100, items);
    expect(total(location.hidden.items)).toBe(5 + 3 + SCOUT_RULES.maxSuccesses);
    const grown = location.hidden.items.filter((s) => s.quantity > (s.item === 'cookbook' ? 5 : 3));
    expect(grown).toHaveLength(1); // all the extras went to one stack
    expect(game.log.some((e) => /sharp eyes spotted more than expected/.test(e.message))).toBe(
      true,
    );
  });

  it('never adds to a vehicle', () => {
    for (let i = 0; i < 20; i++) {
      const items = addItem(addItem([], 'familySedan', 1), 'cookbook', 2);
      const { location } = scouted(100, items, `AWARE-V${i}`);
      expect(countItem(location.hidden.items, 'familySedan')).toBe(1);
      expect(countItem(location.hidden.items, 'cookbook')).toBe(2 + SCOUT_RULES.maxSuccesses);
    }
  });

  it('does nothing at a location with only a vehicle (and logs nothing)', () => {
    const { game, location } = scouted(100, addItem([], 'familySedan', 1));
    expect(total(location.hidden.items)).toBe(1);
    expect(game.log.some((e) => /sharp eyes/.test(e.message))).toBe(false);
  });

  it('never takes a stack over 99', () => {
    const { location } = scouted(100, addItem([], 'cookbook', 97));
    expect(total(location.hidden.items)).toBe(99);
  });

  it('follows the score: about score% chance to succeed, each success in a row adding 1', () => {
    // At a 50% score the extras are geometric: the mean is p ÷ (1 − p) = 1.
    let sum = 0;
    const runs = 300;
    for (let i = 0; i < runs; i++) {
      const { location } = scouted(50, addItem([], 'cookbook', 5), `AWARE-M${i}`);
      sum += total(location.hidden.items) - 5;
    }
    expect(sum / runs).toBeGreaterThan(0.8);
    expect(sum / runs).toBeLessThan(1.25);
  });

  it('almost never helps a scout with a tiny score', () => {
    let sum = 0;
    for (let i = 0; i < 100; i++) {
      const { location } = scouted(1, addItem([], 'cookbook', 5), `AWARE-L${i}`);
      sum += total(location.hidden.items) - 5;
    }
    expect(sum).toBeLessThan(6); // 1% a roll
  });

  it('is repeatable for the same seed', () => {
    const items = addItem([], 'cookbook', 5);
    expect(scouted(40, items, 'AWARE-S').location).toEqual(scouted(40, items, 'AWARE-S').location);
  });
});
