import { LOCATION_RULES } from '@/content';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { DAYS_PER_WEEK, TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import { generateLocations } from './generate';
import { isSpecial } from './special';
import { refreshLocationsWeekly, startingLocations, takenNames } from './daily';

const WEEK = TURNS_PER_DAY * DAYS_PER_WEEK;

/** The phase on a copy of `g`, as if the clock had just moved to `turn`. */
function refreshAt(g: GameState, turn: number): GameState {
  const draft = structuredClone({ ...g, turnsElapsed: turn });
  refreshLocationsWeekly(draft);
  return draft;
}

describe('refreshLocationsWeekly', () => {
  const game = newGame('DAILY');

  it('does nothing on any turn but the first morning of a week', () => {
    for (let t = 1; t < WEEK; t++) {
      expect(refreshAt(game, t).locations).toEqual(game.locations);
    }
    // Not the morning of day 8 either: afternoon.
    expect(refreshAt(game, WEEK + 1).locations).toEqual(game.locations);
  });

  it('rerolls every location on the first morning of a week, for that week', () => {
    for (const week of [2, 3, 10]) {
      const next = refreshAt(game, (week - 1) * WEEK);
      const normal = next.locations.filter((l) => !isSpecial(l));
      expect(normal).toHaveLength(LOCATION_RULES.count);
      expect(next.locations.length - normal.length).toBeLessThanOrEqual(1); // maybe a special one
      expect(next.locations.every((l) => l.week === week)).toBe(true);
      expect(new Set(next.locations.map((l) => l.id)).size).toBe(next.locations.length);
    }
  });

  it('rerolls on turn 0 too (day 1 morning is the first morning of week 1)', () => {
    const next = refreshAt(game, 0);
    expect(next.locations).toHaveLength(LOCATION_RULES.count);
    expect(next.locations.every((l) => l.week === 1)).toBe(true);
  });

  it('keeps every location a mission is at, first, and tops up the rest', () => {
    const [a, b] = game.locations;
    if (!a || !b) throw new Error('need two locations');
    const g: GameState = {
      ...game,
      missions: [
        { id: 'm1', kind: 'visit', locationId: b.id, humanIds: ['h1'], startedAtTurn: 0 },
        { id: 'm2', kind: 'scout', locationId: a.id, humanIds: ['h2'], startedAtTurn: 0 },
        { id: 'm3', kind: 'visit', locationId: a.id, humanIds: ['h3'], startedAtTurn: 0 },
      ],
    };
    const next = refreshAt(g, WEEK);
    expect(next.locations).toHaveLength(LOCATION_RULES.count);
    // Kept in their existing order, and only once each.
    expect(next.locations.slice(0, 2)).toEqual([a, b]);
    expect(next.locations.slice(2).every((l) => l.week === 2)).toBe(true);
  });

  it('never gives a new location a name already in use', () => {
    const [a] = game.locations;
    if (!a) throw new Error('no location');
    const g: GameState = {
      ...game,
      missions: [{ id: 'm1', kind: 'visit', locationId: a.id, humanIds: ['h1'], startedAtTurn: 0 }],
    };
    const next = refreshAt(g, WEEK);
    const names = next.locations.map((l) => l.name);
    expect(new Set(names).size).toBe(names.length);
    const humans = new Set(g.humans.map((h) => `${h.info.firstName} ${h.info.lastName}`));
    for (const l of next.locations) {
      expect(humans.has(l.name)).toBe(false);
      const npc = l.hidden.npc?.human.info;
      if (npc && l.id !== a.id) expect(humans.has(`${npc.firstName} ${npc.lastName}`)).toBe(false);
    }
  });

  it('rolls the same week the same way for the same seed', () => {
    expect(refreshAt(game, 2 * WEEK).locations).toEqual(refreshAt(game, 2 * WEEK).locations);
    expect(refreshAt(newGame('DAILY'), WEEK).locations).toEqual(refreshAt(game, WEEK).locations);
  });

  it('over several weeks of play, always has 10 normal locations with unique ids, rerolled weekly', () => {
    let g: GameState = { ...game, base: { ...game.base, staticDefence: 100_000 } };
    let lastIds = g.locations.map((l) => l.id).join();
    for (let i = 0; i < 5 * WEEK; i++) {
      g = resolveTurn(g);
      expect(g.locations.filter((l) => !isSpecial(l))).toHaveLength(LOCATION_RULES.count);
      expect(new Set(g.locations.map((l) => l.id)).size).toBe(g.locations.length);
      const ids = g.locations.map((l) => l.id).join();
      if (g.turnsElapsed % WEEK === 0) expect(ids).not.toBe(lastIds);
      else expect(ids).toBe(lastIds);
      lastIds = ids;
    }
  });
});

describe('startingLocations', () => {
  it('rolls LOCATION_RULES.count week-1 locations, avoiding names already taken', () => {
    const game = newGame('START-LOCS');
    const locs = startingLocations('START-LOCS', { humans: game.humans, locations: [] });
    expect(locs).toHaveLength(LOCATION_RULES.count);
    expect(locs.every((l) => l.week === 1)).toBe(true);
    expect(locs).toEqual(game.locations);
  });
});

describe('takenNames', () => {
  it('lists every survivor, location and NPC name', () => {
    const game = newGame('TAKEN');
    const names = takenNames(game);
    for (const h of game.humans)
      expect(names.has(`${h.info.firstName} ${h.info.lastName}`)).toBe(true);
    for (const l of game.locations) {
      expect(names.has(l.name)).toBe(true);
      const npc = l.hidden.npc?.human.info;
      if (npc) expect(names.has(`${npc.firstName} ${npc.lastName}`)).toBe(true);
    }
  });

  it('is empty with nothing in play', () => {
    expect(takenNames({ humans: [], locations: [] }).size).toBe(0);
  });

  it('is what generateLocations avoids', () => {
    const locs = generateLocations('TAKEN', 1, 3);
    const again = generateLocations('TAKEN', 1, 3, takenNames({ humans: [], locations: locs }));
    const first = new Set(locs.map((l) => l.name));
    for (const l of again) expect(first.has(l.name)).toBe(false);
  });
});
