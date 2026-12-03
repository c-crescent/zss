import { RELATIONSHIP_RULES } from '@/content';
import { addItem } from './humans';
import type { Human } from './humans';
import { bondOverMeal, charmBonus, placeOf } from './bonds';
import { eatFood } from './eat';
import { fillNeed } from './fillNeed';
import { withoutTraits } from './testing';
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
      // No Charm, so a turn together is a plain +1.
      attributes: { ...h.attributes, mental: 1 },
      trainedSkills: { ...h.trainedSkills, charm: 0 },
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

describe('Charm', () => {
  it('adds 1 per charmPerBonus points, to and from the charming survivor', () => {
    const [h1, h2] = setup().humans as [Human, Human];
    const per = RELATIONSHIP_RULES.charmPerBonus;
    const plain = (h: Human, charm: number): Human => ({
      ...h,
      attributes: { ...h.attributes, mental: 1 },
      trainedSkills: { ...h.trainedSkills, charm },
    });
    expect(charmBonus(plain(h1, 0), plain(h2, 0))).toBe(0);
    expect(charmBonus(plain(h1, per), plain(h2, 0))).toBe(1); // warms to others faster
    expect(charmBonus(plain(h2, 0), plain(h1, per * 2))).toBe(2); // others warm to them faster
  });

  it('is cut by the other’s Intimidate, one per intimidatePerPenalty points', () => {
    const [h1, h2] = setup().humans as [Human, Human];
    const per = RELATIONSHIP_RULES.intimidatePerPenalty;
    const plain = (h: Human, intimidate: number): Human => ({
      ...h,
      attributes: { ...h.attributes, mental: 1 },
      trainedSkills: { ...h.trainedSkills, charm: 0, intimidate },
    });
    expect(charmBonus(plain(h1, 0), plain(h2, per * 2))).toBe(-2); // h1 warms slower to h2
    expect(charmBonus(plain(h2, per * 2), plain(h1, 0))).toBe(0); // h2 itself is unaffected
  });

  it('speeds up bonding in a turn', () => {
    const game = setup();
    const humans = game.humans.map((h) => ({
      ...h,
      traits: [],
      attributes: { ...h.attributes, mental: 1 },
      trainedSkills: {
        ...h.trainedSkills,
        charm: h.id === 'h1' ? RELATIONSHIP_RULES.charmPerBonus : 0,
      },
    }));
    const next = resolveTurn({ ...game, humans });
    expect(rel(next, 'h1', 'h2')).toBe(12); // h1's own Charm
    expect(rel(next, 'h2', 'h1')).toBe(12); // h2 warming to charming h1
    expect(rel(next, 'h2', 'h3')).toBe(11);
  });
});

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

describe('Mess Hall (Dining Area level 2)', () => {
  /** Everyone at the base, traits off, h1 holding two Water Bottles and thirsty; Dining Area at `level`. */
  function mess(level: number): GameState {
    const game = withoutTraits(setup(10));
    return {
      ...game,
      humans: game.humans.map((h) =>
        h.id === 'h1'
          ? { ...h, inventory: addItem([], 'waterBottle', 2), stats: { ...h.stats, thirst: 10 } }
          : h,
      ),
      base: {
        ...game.base,
        facilities: [...game.base.facilities, 'diningArea'],
        levels: { ...game.base.levels, diningArea: level },
      },
    };
  }

  it('grows the eater closer to everyone else at the base, one way, +1 a meal', () => {
    const g = eatFood(mess(2), 'h1', 0);
    expect(rel(g, 'h1', 'h2')).toBe(11);
    expect(rel(g, 'h1', 'h3')).toBe(11);
    expect(rel(g, 'h2', 'h1')).toBe(10); // the others' feelings only grow when they eat
    expect(rel(g, 'h2', 'h3')).toBe(10);
  });

  it('counts every drink when filling a need up', () => {
    const g = fillNeed(mess(2), 'h1', 'thirst');
    const drinks = 2 - (g.humans.find((h) => h.id === 'h1')?.inventory[0]?.quantity ?? 0);
    expect(drinks).toBeGreaterThan(0);
    expect(rel(g, 'h1', 'h2')).toBe(10 + drinks);
  });

  it('needs level 2, and the eater at the base', () => {
    expect(rel(eatFood(mess(1), 'h1', 0), 'h1', 'h2')).toBe(10);
    const away = mess(2);
    const locationId = away.locations[0]?.id ?? '';
    const sent = resolveTurn(away, [{ kind: 'visit', locationId, humanIds: ['h1'] }]);
    const before = rel(sent, 'h1', 'h2');
    const draft = structuredClone(sent);
    const h1 = draft.humans.find((h) => h.id === 'h1');
    if (h1) bondOverMeal(draft, h1);
    expect(rel(draft, 'h1', 'h2')).toBe(before); // away from the base: nothing
  });

  it('never goes over 100', () => {
    const full = mess(2);
    const capped = {
      ...full,
      humans: full.humans.map((h) =>
        h.id === 'h1'
          ? { ...h, info: { ...h.info, relationships: { ...h.info.relationships, h2: 100 } } }
          : h,
      ),
    };
    expect(rel(eatFood(capped, 'h1', 0), 'h1', 'h2')).toBe(RELATIONSHIP_RULES.max);
  });
});
