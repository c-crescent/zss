import { LOCATION_RULES } from '@/content';
import { isDepleted, type Location } from '../locations';
import { newGame } from '../newGame';
import type { GameState } from '../state';
import { DAYS_PER_WEEK, getClock, TURNS_PER_DAY } from '../time';
import { resolveTurn } from '../turn';
import type { MissionOrder } from './mission';
import {
  assignToOrders,
  canAssign,
  canSendMission,
  humansOnMissions,
  isSlotFull,
  unassignFromOrders,
} from './orders';
import { missionSchedule, totalTurns } from './schedule';
import { whereabouts } from './whereabouts';

/** A new game whose first location is `distance` turns away. */
function gameWithLocationAt(distance: number): { game: GameState; location: Location } {
  const game = newGame('MISSION-TEST');
  const first = game.locations[0];
  if (!first) throw new Error('no locations');
  const location = { ...first, distance };
  // Strong walls, so a base event can't end the run mid-test.
  const base = { ...game.base, staticDefence: 10_000 };
  return { game: { ...game, base, locations: [location, ...game.locations.slice(1)] }, location };
}

const scout = (locationId: string, humanIds: string[]): MissionOrder => ({
  kind: 'scout',
  locationId,
  humanIds,
});

describe('locations picked clean', () => {
  it('refuse new scouting and visits, with a reason', () => {
    const { game, location } = gameWithLocationAt(2);
    const emptied: Location = {
      ...location,
      scouted: true,
      hidden: { ...location.hidden, items: [] },
    };
    const state = { ...game, locations: [emptied, ...game.locations.slice(1)] };
    expect(isDepleted(emptied)).toBe(true);
    for (const kind of ['scout', 'visit'] as const) {
      expect(canSendMission(state, emptied.id, kind)).toBe(
        `There is nothing left at ${emptied.name}.`,
      );
      expect(canAssign(state, 'h1', emptied.id, kind)).toMatch(/nothing left/);
    }
    // An order for it made earlier is simply skipped.
    const next = resolveTurn(state, [{ kind: 'visit', locationId: emptied.id, humanIds: ['h1'] }]);
    expect(next.missions).toEqual([]);
  });

  it('are only those scouted AND with nothing left', () => {
    const { location } = gameWithLocationAt(2);
    const noItems = { ...location, hidden: { ...location.hidden, items: [] } };
    expect(isDepleted({ ...noItems, scouted: false })).toBe(false); // unknown until scouted
    expect(isDepleted({ ...location, scouted: true })).toBe(false); // items left
    expect(isDepleted({ ...noItems, scouted: true })).toBe(true);
  });
});

describe('scouting schedule', () => {
  it.each([1, 2, 3, 4, 5])(
    'distance %i: 1 fewer turn each way, plus 1 turn scouting',
    (distance) => {
      const s = missionSchedule('scout', distance);
      expect(s).toEqual({ outbound: distance - 1, onSite: 1, return: distance - 1 });
      expect(totalTurns(s)).toBe(2 * distance - 1);
    },
  );
});

describe('scouting missions', () => {
  it.each([1, 2, 3, 4, 5])(
    'distance %i: the survivor is home after 2d − 1 turns, and only then is it revealed',
    (distance) => {
      const setup = gameWithLocationAt(distance);
      let game = setup.game;
      const location = setup.location;
      const id = game.humans[0]?.id ?? '';
      // Starts on a morning; even the longest trip (9 turns) keeps its location.
      expect(getClock(game.turnsElapsed).slot).toBe('morning');

      game = resolveTurn(game, [scout(location.id, [id])]);
      const homeAfter = 2 * distance - 1;
      const revealAfter = homeAfter; // only once the scout is back to report

      for (let turn = 1; turn <= homeAfter; turn++) {
        const loc = game.locations.find((l) => l.id === location.id);
        expect(loc?.scouted).toBe(turn >= revealAfter);
        const where = whereabouts(game, [], id);
        expect(where.type).toBe(turn >= homeAfter ? 'base' : 'mission');
        if (turn < homeAfter) game = resolveTurn(game);
      }
    },
  );

  it('reports the phase and turns left while away', () => {
    const setup = gameWithLocationAt(3);
    let game = setup.game;
    const location = setup.location; // 2 there + 1 scouting + 2 back
    const id = game.humans[0]?.id ?? '';
    game = resolveTurn(game, [scout(location.id, [id])]);

    const phases: string[] = [];
    for (let i = 0; i < 4; i++) {
      const w = whereabouts(game, [], id);
      phases.push(w.type === 'mission' ? `${w.phase}:${w.turnsLeft}` : w.type);
      game = resolveTurn(game);
    }
    phases.push(whereabouts(game, [], id).type);
    expect(phases).toEqual(['outbound:4', 'onSite:3', 'return:2', 'return:1', 'base']);
  });

  it('sends only one survivor to scout, even if more were ordered', () => {
    const setup = gameWithLocationAt(2);
    const [a, b] = setup.game.humans;
    const game = resolveTurn(setup.game, [scout(setup.location.id, [a?.id ?? '', b?.id ?? ''])]);
    expect(game.missions).toHaveLength(1);
    expect(game.missions[0]?.humanIds).toEqual([a?.id]);
    expect(humansOnMissions(game)).toEqual(new Set([a?.id]));
  });

  it('keeps locations for the whole week', () => {
    let game = newGame('WEEKLY');
    const week1 = game.locations.map((l) => l.id);
    expect(week1).toHaveLength(LOCATION_RULES.count);
    for (let i = 0; i < TURNS_PER_DAY * DAYS_PER_WEEK - 1; i++) game = resolveTurn(game);
    expect(getClock(game.turnsElapsed)).toMatchObject({ day: 7, slot: 'night' });
    expect(game.locations.map((l) => l.id)).toEqual(week1);
  });

  it('rerolls the map at the start of each week, back to 10 locations', () => {
    let game = newGame('WEEKLY');
    for (let i = 0; i < TURNS_PER_DAY * DAYS_PER_WEEK; i++) game = resolveTurn(game);
    expect(getClock(game.turnsElapsed)).toMatchObject({ week: 2, dayOfWeek: 1, slot: 'morning' });
    expect(game.locations).toHaveLength(LOCATION_RULES.count);
    expect(game.locations.every((l) => l.week === 2)).toBe(true);
  });

  it('keeps locations survivors are still visiting when the week ends', () => {
    // Day 7, night: send someone on a 9-turn trip, then let the week turn over.
    const setup = gameWithLocationAt(5);
    let game = { ...setup.game, turnsElapsed: TURNS_PER_DAY * DAYS_PER_WEEK - 1 };
    const location = setup.location;
    game = resolveTurn(game, [scout(location.id, [game.humans[0]?.id ?? ''])]);

    expect(getClock(game.turnsElapsed)).toMatchObject({ week: 2, slot: 'morning' });
    expect(game.locations).toHaveLength(LOCATION_RULES.count);
    expect(game.locations.filter((l) => l.week === 1).map((l) => l.id)).toEqual([location.id]);
    expect(game.locations.filter((l) => l.week === 2)).toHaveLength(LOCATION_RULES.count - 1);
  });

  it('generates the same next week for the same seed, whatever the player does', () => {
    const play = (withMission: boolean) => {
      const setup = gameWithLocationAt(5);
      let game = { ...setup.game, turnsElapsed: TURNS_PER_DAY * DAYS_PER_WEEK - 1 };
      const orders = withMission ? [scout(setup.location.id, [game.humans[0]?.id ?? ''])] : [];
      game = resolveTurn(game, orders);
      return game.locations.filter((l) => l.week === 2).map((l) => l.name);
    };
    // With a kept location, one fewer is rolled; the others are identical.
    expect(play(false).slice(0, LOCATION_RULES.count - 1)).toEqual(play(true));
  });
});

describe('mission rules', () => {
  it('lets up to 4 survivors go on a visit, but not a 5th', () => {
    const { game, location } = gameWithLocationAt(2);
    const extra = game.humans.map((h, i) => ({ ...h, id: `x${i}` }));
    const big = { ...game, humans: [...game.humans, ...extra] };
    let orders: MissionOrder[] = [];
    for (const h of big.humans.slice(0, 4))
      orders = assignToOrders(orders, h.id, location.id, 'visit');
    expect(canAssign(big, big.humans[4]?.id ?? '', location.id, 'visit', orders)).toMatch(/Only 4/);
  });

  it('does not let anyone join a visit that is already under way', () => {
    const setup = gameWithLocationAt(2);
    const [a, b] = setup.game.humans;
    const game = resolveTurn(setup.game, [
      { kind: 'visit', locationId: setup.location.id, humanIds: [a?.id ?? ''] },
    ]);
    expect(canAssign(game, b?.id ?? '', setup.location.id, 'visit')).toMatch(/already under way/);
  });

  it('rejects survivors who are already away', () => {
    const setup = gameWithLocationAt(3);
    let game = setup.game;
    const location = setup.location;
    const id = game.humans[0]?.id ?? '';
    game = resolveTurn(game, [scout(location.id, [id])]);
    const other = game.locations[1]?.id ?? '';
    expect(canAssign(game, id, other, 'scout')).toMatch(/away/);
  });

  it('rejects scouting a location that is scouted or being scouted', () => {
    const setup = gameWithLocationAt(3);
    let game = setup.game;
    const location = setup.location;
    const [a, b] = game.humans;
    game = resolveTurn(game, [scout(location.id, [a?.id ?? ''])]);
    expect(canAssign(game, b?.id ?? '', location.id, 'scout')).toMatch(/already being scouted/);
    const scouted = { ...game, missions: [], locations: [{ ...location, scouted: true }] };
    expect(canAssign(scouted, b?.id ?? '', location.id, 'scout')).toMatch(/already been scouted/);
  });

  it('allows only one survivor in a scouting slot', () => {
    const { game, location } = gameWithLocationAt(2);
    const [a, b] = game.humans;
    const orders = assignToOrders([], a?.id ?? '', location.id, 'scout');
    expect(canAssign(game, b?.id ?? '', location.id, 'scout', orders)).toMatch(/Only 1 survivor/);
    expect(isSlotFull(orders, location.id, 'scout')).toBe(true);
    // Re-assigning the same survivor is fine.
    expect(canAssign(game, a?.id ?? '', location.id, 'scout', orders)).toBeNull();
  });

  it('rejects the base as a mission destination', () => {
    const { game } = gameWithLocationAt(2);
    expect(canAssign(game, game.humans[0]?.id ?? '', 'base', 'scout')).toMatch(/base/);
  });

  it('ignores invalid orders when the turn ends', () => {
    const { game } = gameWithLocationAt(2);
    const next = resolveTurn(game, [{ kind: 'visit', locationId: 'nowhere', humanIds: ['h1'] }]);
    expect(next.missions).toEqual([]);
  });
});

describe('order editing', () => {
  it('moves a survivor between orders and drops empty ones', () => {
    let orders = assignToOrders([], 'h1', 'a', 'scout');
    orders = assignToOrders(orders, 'h2', 'a', 'scout');
    expect(orders).toEqual([scout('a', ['h1', 'h2'])]);
    orders = assignToOrders(orders, 'h1', 'b', 'scout');
    expect(orders).toEqual([scout('a', ['h2']), scout('b', ['h1'])]);
    expect(unassignFromOrders(orders, 'h2')).toEqual([scout('b', ['h1'])]);
  });

  it('shows an assigned survivor as leaving at the end of the turn', () => {
    const { game, location } = gameWithLocationAt(2);
    const orders = assignToOrders([], 'h1', location.id, 'scout');
    expect(whereabouts(game, orders, 'h1')).toMatchObject({ type: 'assigned' });
    expect(whereabouts(game, [], 'h1')).toEqual({ type: 'base' });
  });
});
