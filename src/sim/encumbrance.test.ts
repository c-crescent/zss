import { canLeave } from './encounters';
import { addItem, encumbranceCapacity, isOverEncumbered, type Human } from './humans';
import { canAssign } from './missions';
import { assignBuilder, canAssignBuilder, startBuilding } from './base';
import { newGame } from './newGame';
import type { GameState } from './state';
import { resolveTurn } from './turn';

const h1 = (g: GameState) => g.humans.find((h) => h.id === 'h1') as Human;
/** h1 weighed down with gas cans (5 kg each) past their capacity. */
function overloaded(game: GameState = newGame('HEAVY')): GameState {
  const cans = Math.floor(encumbranceCapacity(h1(game)) / 5) + 1;
  return {
    ...game,
    humans: game.humans.map((h) =>
      h.id === 'h1' ? { ...h, inventory: addItem([], 'gasCan', cans) } : h,
    ),
  };
}

describe('over-encumbrance', () => {
  it('is carrying more than the capacity', () => {
    const game = newGame('HEAVY');
    expect(isOverEncumbered(h1(game))).toBe(false);
    expect(isOverEncumbered(h1(overloaded(game)))).toBe(true);
  });

  it('keeps them from being sent to scout or visit', () => {
    const g = overloaded();
    const locationId = g.locations[0]?.id ?? '';
    expect(canAssign(g, 'h1', locationId, 'scout')).toMatch(/carrying too much to travel/);
    expect(canAssign(g, 'h1', locationId, 'visit')).toMatch(/carrying too much/);
    expect(canAssign(g, 'h2', locationId, 'visit')).toBeNull();
    // Orders for them are dropped when the turn ends.
    const next = resolveTurn(g, [{ kind: 'visit', locationId, humanIds: ['h1'] }]);
    expect(next.missions).toHaveLength(0);
  });

  it('keeps a group from leaving a location, or fleeing, while one of them is', () => {
    let g = newGame('HEAVY');
    const location = { ...g.locations[0], distance: 1 } as GameState['locations'][number];
    g = {
      ...g,
      locations: [
        { ...location, hidden: { ...location.hidden, zombies: 'none', npc: null } },
        ...g.locations.slice(1),
      ],
    };
    g = resolveTurn(g, [{ kind: 'visit', locationId: location.id, humanIds: ['h1', 'h2'] }]);
    g = overloaded(g); // e.g. a heavy-laden recruit joined
    expect(canLeave(g, location.id)).toMatch(
      /carrying too much to travel.*Put something down first/,
    );

    const alerted = {
      ...g,
      missions: g.missions.map((m) => ({ ...m, encounter: { threat: 10 } })),
    };
    const missionId = alerted.missions[0]?.id ?? '';
    const next = resolveTurn(alerted, [], { [missionId]: 'flee' });
    expect(next.log.some((e) => /couldn’t flee/.test(e.message))).toBe(true);
    expect(next.missions[0]?.leftSiteAtTurn).toBeUndefined();
  });

  it('still lets them rest and build at the base', () => {
    let g = overloaded();
    g = {
      ...g,
      baseInventory: addItem(
        addItem(addItem([], 'wood', 20), 'components', 20),
        'machineParts',
        20,
      ),
    };
    g = startBuilding(g, 'latrine');
    expect(canAssignBuilder(g, 'latrine', 'h1')).toBeNull();
    const resting = overloaded();
    const tired = {
      ...resting,
      humans: resting.humans.map((h) =>
        h.id === 'h1' ? { ...h, stats: { ...h.stats, stamina: 10 } } : h,
      ),
    };
    expect(h1(resolveTurn(tired, [], {}, ['h1'])).stats.stamina).toBe(25); // resting: +15
    g = assignBuilder(g, 'latrine', 'h1');
    expect(resolveTurn(g).base.construction[0]?.workDone).toBe(1);
  });
});
