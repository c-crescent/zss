import { newGame } from '../newGame';
import type { GameState } from '../state';
import type { Mission, MissionOrder } from './mission';
import { missionProgress } from './schedule';
import { whereabouts } from './whereabouts';

function setup(): { game: GameState; locationId: string; distance: number } {
  const game = newGame('WHEREABOUTS');
  const location = game.locations[0];
  if (!location) throw new Error('no location');
  return { game, locationId: location.id, distance: location.distance };
}

const mission = (locationId: string, humanIds: string[], startedAtTurn: number): Mission => ({
  id: 'm1',
  kind: 'scout',
  locationId,
  humanIds,
  startedAtTurn,
});

describe('whereabouts', () => {
  it('is the base for someone with no mission or order', () => {
    const { game } = setup();
    expect(whereabouts(game, [], 'h1')).toEqual({ type: 'base' });
  });

  it('is the base for an unknown id', () => {
    const { game } = setup();
    expect(whereabouts(game, [], 'nobody')).toEqual({ type: 'base' });
  });

  it('reports a mission with its location and progress', () => {
    const { game, locationId, distance } = setup();
    const m = mission(locationId, ['h1', 'h2'], game.turnsElapsed);
    const state = { ...game, missions: [m] };
    const location = state.locations.find((l) => l.id === locationId);
    for (const id of ['h1', 'h2']) {
      expect(whereabouts(state, [], id)).toEqual({
        type: 'mission',
        mission: m,
        location,
        ...missionProgress(m, distance, state.turnsElapsed),
      });
    }
    expect(whereabouts(state, [], 'h3')).toEqual({ type: 'base' });
  });

  it('prefers an actual mission over a stale order', () => {
    const { game, locationId } = setup();
    const other = game.locations[1]?.id ?? '';
    const state = { ...game, missions: [mission(locationId, ['h1'], 0)] };
    const orders: MissionOrder[] = [{ kind: 'scout', locationId: other, humanIds: ['h1'] }];
    const w = whereabouts(state, orders, 'h1');
    expect(w.type).toBe('mission');
    if (w.type === 'mission') expect(w.location.id).toBe(locationId);
  });

  it('shows someone ordered out this turn as assigned', () => {
    const { game, locationId } = setup();
    const order: MissionOrder = { kind: 'visit', locationId, humanIds: ['h2'] };
    expect(whereabouts(game, [order], 'h2')).toMatchObject({
      type: 'assigned',
      order,
      location: { id: locationId },
    });
  });

  it('falls back to the base when a mission or order points at a location that no longer exists', () => {
    const { game } = setup();
    const state = { ...game, missions: [mission('gone', ['h1'], 0)] };
    expect(whereabouts(state, [], 'h1')).toEqual({ type: 'base' });
    const order: MissionOrder = { kind: 'scout', locationId: 'gone', humanIds: ['h2'] };
    expect(whereabouts(game, [order], 'h2')).toEqual({ type: 'base' });
  });
});
