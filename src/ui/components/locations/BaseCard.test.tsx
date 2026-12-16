// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import {
  addItem,
  buildTime,
  fullName,
  newGame,
  parkingCapacity,
  totalFortification,
  vehiclesAtBase,
  type GameState,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { openBase } from '../../testing';
import { BaseCard } from './BaseCard';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(
    <Tooltip.Provider>
      <BaseCard />
    </Tooltip.Provider>,
  );
  return screen.getByTestId('location-base');
};

function setup() {
  const game = newGame('BASE-CARD');
  const [h1, h2, h3] = game.humans;
  const location = game.locations[0];
  if (!h1 || !h2 || !h3 || !location) throw new Error('bad test game');
  const sendAway = (ids: string[]): GameState => ({
    ...game,
    missions: [
      { id: 'm1', kind: 'scout', locationId: location.id, humanIds: ids, startedAtTurn: 0 },
    ],
  });
  return { game, h1, h2, h3, sendAway };
}

describe('BaseCard', () => {
  it('names the base and says all is quiet when nothing needs you', () => {
    const tile = show(setup().game);
    expect(tile).toHaveTextContent('Base');
    expect(tile).toHaveTextContent('All quiet');
    expect(tile).not.toHaveClass('is-alert');
  });

  it('shows the home count and who is at home in the sheet, leaving out anyone away', () => {
    const { game, h1, h2, h3, sendAway } = setup();
    show(sendAway([h1.id, h2.id]));
    const panel = openBase();
    expect(panel).toHaveTextContent(`${game.humans.length}/${game.base.survivorSlots} survivors`);
    expect(panel).toHaveTextContent(`Home: ${h3.info.firstName}`);
    expect(panel).not.toHaveTextContent(`Home: ${h1.info.firstName}`);
  });

  it('says nobody is home when everyone is away', () => {
    const { game, sendAway } = setup();
    show(sendAway(game.humans.map((h) => h.id)));
    expect(openBase()).toHaveTextContent('Home: nobody');
  });

  it('shows the work going on and its time left, or that it needs a builder', () => {
    const { game, h1 } = setup();
    const working = (builderId: string | null): GameState => ({
      ...game,
      base: {
        ...game.base,
        construction: [{ facility: 'kitchen', toLevel: 1, builderId, workDone: 2, spent: {} }],
      },
    });
    const tile = show(working(h1.id));
    const left = buildTime('kitchen', h1).result - 2;
    expect(tile).toHaveTextContent(`Kitchen: ${duration(left)}`);
    act(() => useGameStore.setState({ game: working(null) }));
    expect(tile).toHaveTextContent('Kitchen needs a builder');
  });

  it('offers to take in or turn away a survivor who answered the radio', () => {
    const { game } = setup();
    const visitor = newGame('RADIO-VISITOR').humans[0];
    if (!visitor) throw new Error('no visitor');
    const recruit = { ...visitor, id: 'radio-5' };
    const card = show({ ...game, radioRecruit: recruit });
    expect(card).toHaveTextContent('Someone is at the gate');
    const offer = within(openBase()).getByRole('region', { name: 'Radio call answered' });
    expect(offer).toHaveTextContent(fullName(recruit));
    fireEvent.click(
      within(offer).getByRole('button', { name: `Welcome ${recruit.info.firstName}` }),
    );
    const after = useGameStore.getState().game;
    expect(after.radioRecruit).toBeNull();
    expect(after.humans.map((h) => h.id)).toContain('radio-5');
    expect(screen.queryByRole('region', { name: 'Radio call answered' })).toBeNull();
  });

  it('turns a radio visitor away', () => {
    const { game } = setup();
    const visitor = newGame('RADIO-VISITOR').humans[0];
    if (!visitor) throw new Error('no visitor');
    show({ ...game, radioRecruit: { ...visitor, id: 'radio-5' } });
    fireEvent.click(within(openBase()).getByRole('button', { name: 'Turn away' }));
    expect(useGameStore.getState().game.radioRecruit).toBeNull();
    expect(useGameStore.getState().game.humans).toHaveLength(game.humans.length);
  });

  it('shows whether the base has power: off until a Generator is built', () => {
    const { game } = setup();
    show(game);
    expect(within(openBase()).getByTestId('base-panel-power')).toHaveTextContent('Off');
  });

  it('shows power on only while a Generator runs: built, switched on and fuelled', () => {
    const { game } = setup();
    const built = { ...game.base, facilities: ['generator' as const] };
    show({ ...game, base: { ...built, generator: { on: true, fuelTurns: 5 } } });
    expect(within(openBase()).getByTestId('base-panel-power')).toHaveTextContent('On');
  });

  it('shows power off with an empty Generator', () => {
    const { game } = setup();
    const built = { ...game.base, facilities: ['generator' as const] };
    show({ ...game, base: { ...built, generator: { on: true, fuelTurns: 0 } } });
    expect(within(openBase()).getByTestId('base-panel-power')).toHaveTextContent('Off');
  });

  it('shows stored weight against storage capacity, vehicles left out', () => {
    const { game } = setup();
    const state = {
      ...game,
      baseInventory: addItem(addItem([], 'wood', 10), 'familySedan', 1),
      base: {
        ...game.base,
        facilities: [...game.base.facilities, 'logistics' as const],
        levels: { ...game.base.levels, logistics: 1 },
      },
    };
    show(state);
    expect(within(openBase()).getByTestId('base-panel-storage')).toHaveTextContent('20/1200 kg');
  });

  it('shows parked vehicles against parking spaces, more with a Parking Area', () => {
    const { game } = setup();
    const state = {
      ...game,
      baseInventory: addItem(game.baseInventory, 'familySedan', 1),
      base: {
        ...game.base,
        facilities: [...game.base.facilities, 'parkingArea' as const],
        levels: { ...game.base.levels, parkingArea: 2 },
      },
    };
    show(state);
    expect(within(openBase()).getByTestId('base-panel-parking')).toHaveTextContent(
      `${vehiclesAtBase(state)}/${parkingCapacity(state)}`,
    );
    expect(parkingCapacity(state)).toBe(9);
  });

  it('shows survivor slots, total fortification and the stored item count', () => {
    const { game } = setup();
    const state = {
      ...game,
      base: { ...game.base, survivorSlots: 12, staticDefence: 40 },
      baseInventory: addItem(addItem([], 'cookbook', 4), 'wood', 3),
    };
    show(state);
    const panel = openBase();
    expect(panel).toHaveTextContent(`${game.humans.length}/12 survivors`);
    expect(within(panel).getByTestId('fortification')).toHaveTextContent(
      String(totalFortification(state).result),
    );
    expect(panel).toHaveTextContent('7 items');
  });

  it('opens and closes the base panel', () => {
    show(setup().game);
    expect(screen.queryByRole('dialog', { name: 'Base' })).toBeNull();
    const panel = openBase();
    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Base' })).toBeNull();
  });
});
