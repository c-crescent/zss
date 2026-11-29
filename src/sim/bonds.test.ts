import { RELATIONSHIP_RULES } from '@/content';
import { placeOf } from './bonds';
import { newGame } from './newGame';
import type { GameState } from './state';
import { resolveTurn } from './turn';

const rel = (game: GameState, from: string, to: string) =>
  game.humans.find((h) => h.id === from)?.info.relationships[to];

/** A game with every relationship set to `points`, and the first location `distance` away. */
function setup(points = 10, distance = 3): GameState {
  const game = newGame('BONDS');
  return {
    ...game,
    humans: game.humans.map((h) => ({
      ...h,
      info: {
        ...h.info,
        relationships: Object.fromEntries(
          Object.keys(h.info.relationships).map((id) => [id, points]),
        ),
      },
    })),
    locations: game.locations.map((l, i) => (i === 0 ? { ...l, distance } : l)),
  };
}

describe('time together', () => {
  it('brings everyone at the base 1 closer each turn, both ways', () => {
    const next = resolveTurn(setup());
    for (const h of next.humans) {
      for (const points of Object.values(h.info.relationships)) expect(points).toBe(11);
    }
  });

  it('counts a group travelling together, but not with those left at the base', () => {
    const game = setup();
    const locationId = game.locations[0]?.id ?? '';
    const next = resolveTurn(game, [{ kind: 'visit', locationId, humanIds: ['h1'] }]);
    expect(placeOf(next, 'h2')).toBe(placeOf(next, 'h3'));
    expect(rel(next, 'h2', 'h3')).toBe(11); // the two at home bonded
    expect(rel(next, 'h3', 'h2')).toBe(11);
    expect(rel(next, 'h1', 'h2')).toBe(10); // h1 is away
    expect(rel(next, 'h2', 'h1')).toBe(10);
  });

  it('counts survivors at the same location as together', () => {
    let game = setup(10, 1);
    const locationId = game.locations[0]?.id ?? '';
    game = resolveTurn(game, [{ kind: 'visit', locationId, humanIds: ['h1', 'h2'] }]); // arrive
    expect(placeOf(game, 'h1')).toBe(`at:${locationId}`);
    const next = resolveTurn(game);
    expect(rel(next, 'h1', 'h2')).toBe(12);
  });

  it(`never goes above ${RELATIONSHIP_RULES.max}`, () => {
    const next = resolveTurn(setup(RELATIONSHIP_RULES.max));
    for (const h of next.humans) {
      for (const points of Object.values(h.info.relationships)) {
        expect(points).toBe(RELATIONSHIP_RULES.max);
      }
    }
  });

  it('keeps growing over many turns together', () => {
    let game = setup(0);
    for (let i = 0; i < 10; i++) game = resolveTurn(game);
    expect(rel(game, 'h1', 'h2')).toBe(10);
  });
});
