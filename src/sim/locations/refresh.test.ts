import { LOCATION_RULES, ZOMBIE_TIER_IDS } from '@/content';
import { leaveLocation } from '../encounters';
import { addItem, generateHuman } from '../humans';
import { createRng } from '../rng';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { whereabouts } from '../missions';
import { generateReplacement } from './generate';
import type { Location } from './location';
import { REFRESH_TURNS, refreshLocations, turnsUntilRefresh } from './refresh';
import { isSpecial } from './special';

const WEEK = TURNS_PER_DAY * DAYS_PER_WEEK;
const DISTANCES = [1, 2, 3, 4, 5];

/** The phase on a copy of `g`, as if the clock had just moved to `turn`. */
function refreshAt(g: GameState, turn: number): GameState {
  const draft = structuredClone({ ...g, turnsElapsed: turn });
  refreshLocations(draft);
  return draft;
}

/** Whether the map's normal locations hold every distance and every horde size. */
function fullSpread(locations: readonly Location[]): boolean {
  const normal = locations.filter((l) => !isSpecial(l));
  return (
    DISTANCES.every((d) => normal.some((l) => l.distance === d)) &&
    ZOMBIE_TIER_IDS.every((z) => normal.some((l) => l.hidden.zombies === z))
  );
}

/** h1 and h2 on site at a location 1 turn away holding `items` and no survivor or zombies. */
function visiting(items: Location['hidden']['items']) {
  const game = newGame('REFRESH');
  const first = game.locations[0];
  if (!first) throw new Error('no location');
  const location: Location = {
    ...first,
    distance: 1,
    hidden: { ...first.hidden, zombies: 'none', items, npc: null },
  };
  let g: GameState = { ...game, locations: [location, ...game.locations.slice(1)] };
  g = resolveTurn(g, [{ kind: 'visit', locationId: location.id, humanIds: ['h1', 'h2'] }]);
  return { game: g, locationId: location.id };
}

describe('the refresh timer', () => {
  const game = newGame('REFRESH');

  it('replaces a location untouched for LOCATION_RULES.refreshAfterDays, in its place', () => {
    expect(REFRESH_TURNS).toBe(LOCATION_RULES.refreshAfterDays * TURNS_PER_DAY);
    expect(refreshAt(game, REFRESH_TURNS - 1).locations).toEqual(game.locations);
    const next = refreshAt(game, REFRESH_TURNS);
    expect(next.locations).toHaveLength(LOCATION_RULES.count);
    next.locations.forEach((l, i) => {
      expect(l.id).not.toBe(game.locations[i]?.id);
      expect(l.touchedAtTurn).toBe(REFRESH_TURNS);
    });
    expect(next.locationsMade).toBe(2 * LOCATION_RULES.count);
    expect(new Set(next.locations.map((l) => l.id)).size).toBe(LOCATION_RULES.count);
  });

  it('waits while a mission is going to, at or coming back from it, then counts from then', () => {
    const [a] = game.locations;
    if (!a) throw new Error('no location');
    const g: GameState = {
      ...game,
      missions: [{ id: 'm1', kind: 'visit', locationId: a.id, humanIds: ['h1'], startedAtTurn: 0 }],
    };
    expect(turnsUntilRefresh(g, a)).toBeNull();
    const later = refreshAt(g, REFRESH_TURNS + 5);
    const kept = later.locations.find((l) => l.id === a.id);
    expect(kept?.touchedAtTurn).toBe(REFRESH_TURNS + 5);
    const gone = refreshAt({ ...later, missions: [] }, REFRESH_TURNS + 5 + REFRESH_TURNS);
    expect(gone.locations.some((l) => l.id === a.id)).toBe(false);
  });

  it('counts down on each location by itself', () => {
    const [a, b] = game.locations;
    if (!a || !b) throw new Error('need two locations');
    const g: GameState = {
      ...game,
      locations: game.locations.map((l) => (l.id === a.id ? { ...l, touchedAtTurn: 5 } : l)),
    };
    expect(turnsUntilRefresh({ ...g, turnsElapsed: 2 }, { ...a, touchedAtTurn: 5 })).toBe(
      REFRESH_TURNS + 3,
    );
    const next = refreshAt(g, REFRESH_TURNS);
    expect(next.locations.some((l) => l.id === a.id)).toBe(true);
    expect(next.locations.some((l) => l.id === b.id)).toBe(false);
  });

  it('rolls the same replacements for the same seed', () => {
    expect(refreshAt(game, REFRESH_TURNS)).toEqual(refreshAt(newGame('REFRESH'), REFRESH_TURNS));
  });
});

/** Plays turns from `g` until h1 is back at the base, checking the location is still there each turn on the way. */
function homeFrom(g: GameState, locationId: string): GameState {
  for (let i = 0; i < 10 && whereabouts(g, [], 'h1').type !== 'base'; i++) {
    expect(g.locations.some((l) => l.id === locationId)).toBe(true);
    g = resolveTurn(g);
  }
  expect(whereabouts(g, [], 'h1')).toEqual({ type: 'base' });
  return g;
}

describe('an empty location', () => {
  it('stays until the group is home from it, then is replaced', () => {
    const { game, locationId } = visiting([]);
    const left = leaveLocation(game, locationId);
    expect(left.locations.some((l) => l.id === locationId)).toBe(true);
    const home = homeFrom(left, locationId);
    expect(home.locations.some((l) => l.id === locationId)).toBe(false);
    expect(home.locations.filter((l) => !isSpecial(l))).toHaveLength(LOCATION_RULES.count);
  });

  it('is kept, timer and all, while there are items or a survivor left', () => {
    const withItems = visiting(addItem([], 'bandages'));
    const home = homeFrom(
      leaveLocation(withItems.game, withItems.locationId),
      withItems.locationId,
    );
    expect(home.locations.some((l) => l.id === withItems.locationId)).toBe(true);

    const { game, locationId } = visiting([]);
    const npc = {
      human: generateHuman('npc-x', createRng(7), new Set()),
      attitude: 'friendly' as const,
    };
    const withNpc: GameState = {
      ...game,
      locations: game.locations.map((l) =>
        l.id === locationId ? { ...l, hidden: { ...l.hidden, npc } } : l,
      ),
    };
    const back = homeFrom(leaveLocation(withNpc, locationId), locationId);
    expect(back.locations.some((l) => l.id === locationId)).toBe(true);
  });
});

describe('the spread of distances and horde sizes', () => {
  it('fills a distance and a horde size the map lacks', () => {
    const game = newGame('SPREAD');
    for (const [i, gone] of game.locations.entries()) {
      const rest = game.locations.filter((l) => l.id !== gone.id);
      const fresh = generateReplacement(game.seed, 11 + i, 3 * WEEK, rest);
      expect(fullSpread([...rest, fresh])).toBe(true);
    }
  });

  it('holds over weeks of play as locations expire', () => {
    let g: GameState = newGame('SPREAD');
    g = { ...g, base: { ...g.base, staticDefence: 100_000 } };
    expect(fullSpread(g.locations)).toBe(true);
    for (let i = 0; i < 5 * WEEK; i++) {
      g = resolveTurn(g);
      expect(g.locations.filter((l) => !isSpecial(l))).toHaveLength(LOCATION_RULES.count);
      expect(new Set(g.locations.map((l) => l.id)).size).toBe(g.locations.length);
      expect(fullSpread(g.locations)).toBe(true);
    }
  });
});
