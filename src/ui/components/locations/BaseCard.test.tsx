// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
import { BaseCard } from './BaseCard';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(
    <Tooltip.Provider>
      <BaseCard />
    </Tooltip.Provider>,
  );
  return screen.getByRole('article', { name: 'Base' });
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

const homeHeading = (card: HTMLElement) => within(card).getByRole('heading', { name: /^Home/ });

describe('BaseCard', () => {
  it('opens the base panel when the card itself is clicked', () => {
    const card = show(setup().game);
    fireEvent.click(within(card).getByRole('heading', { name: 'Base' }));
    expect(screen.getByRole('dialog', { name: 'Base' })).toBeVisible();
  });

  it('groups the stats in two rows: people and power, then storage, parking and fortification', () => {
    const card = show(setup().game);
    const rows = within(within(card).getByRole('group', { name: 'Base stats' })).getAllByRole(
      'term',
      { hidden: true },
    );
    const labels = rows.map((t) => t.textContent);
    expect(labels).toEqual(['Survivors', 'Power', 'Storage', 'Parking', 'Fortification']);
    const dls = card.querySelectorAll('[aria-label="Base stats"] > dl');
    expect(dls).toHaveLength(2);
    expect([...(dls[0]?.querySelectorAll('dt') ?? [])].map((t) => t.textContent)).toEqual([
      'Survivors',
      'Power',
    ]);
    expect([...(dls[1]?.querySelectorAll('dt') ?? [])].map((t) => t.textContent)).toEqual([
      'Storage',
      'Parking',
      'Fortification',
    ]);
  });

  it('looks like a worn note taped to the wall', () => {
    const card = show(setup().game);
    expect(card).toHaveClass('worn', 'taped', 'relative');
  });

  it('lists everyone at home by full name', () => {
    const { game } = setup();
    const card = show(game);
    expect(homeHeading(card)).toHaveTextContent(`Home ${game.humans.length}`);
    expect(homeHeading(card)).not.toHaveTextContent('away');
    expect(
      within(within(card).getByRole('list', { name: 'At base' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(game.humans.map(fullName));
  });

  it('counts survivors away, and leaves them out of the home list', () => {
    const { h1, h2, h3, sendAway } = setup();
    const card = show(sendAway([h1.id, h2.id]));
    expect(homeHeading(card)).toHaveTextContent('Home 1 · 2 away');
    expect(within(card).getByRole('list', { name: 'At base' })).toHaveTextContent(fullName(h3));
    expect(within(card).getByRole('list', { name: 'At base' })).not.toHaveTextContent(fullName(h1));
  });

  it('says nobody is home when everyone is away', () => {
    const { game, sendAway } = setup();
    const card = show(sendAway(game.humans.map((h) => h.id)));
    expect(within(card).getByRole('list', { name: 'At base' })).toHaveTextContent(
      'Nobody is home.',
    );
  });

  it('shows each construction with its builder and time left, or that it’s paused', () => {
    const { game, h1 } = setup();
    const card = show({
      ...game,
      base: {
        ...game.base,
        facilities: ['garden'],
        construction: [
          { facility: 'kitchen', toLevel: 1, builderId: h1.id, workDone: 2, spent: {} },
          { facility: 'watchtower', toLevel: 1, builderId: null, workDone: 0, spent: {} },
        ],
      },
    });
    const summary = within(card).getByRole('region', { name: 'Facilities summary' });
    expect(summary).toHaveTextContent('Facilities 3/10');
    const items = within(within(summary).getByRole('list', { name: 'Being built' })).getAllByRole(
      'listitem',
    );
    const left = buildTime('kitchen', h1).result - 2;
    expect(items[0]).toHaveTextContent(`Kitchen · ${h1.info.firstName}, ${duration(left)} left`);
    expect(items[1]).toHaveTextContent('Watchtower · paused: needs a builder');
  });

  it('offers to take in or turn away a survivor who answered the radio', () => {
    const { game } = setup();
    const visitor = newGame('RADIO-VISITOR').humans[0];
    if (!visitor) throw new Error('no visitor');
    const recruit = { ...visitor, id: 'radio-5' };
    const card = show({ ...game, radioRecruit: recruit });
    const offer = within(card).getByRole('region', { name: 'Radio call answered' });
    expect(offer).toHaveTextContent(fullName(recruit));
    fireEvent.click(
      within(offer).getByRole('button', { name: `Welcome ${recruit.info.firstName}` }),
    );
    const after = useGameStore.getState().game;
    expect(after.radioRecruit).toBeNull();
    expect(after.humans.map((h) => h.id)).toContain('radio-5');
    expect(within(card).queryByRole('region', { name: 'Radio call answered' })).toBeNull();
  });

  it('turns a radio visitor away', () => {
    const { game } = setup();
    const visitor = newGame('RADIO-VISITOR').humans[0];
    if (!visitor) throw new Error('no visitor');
    const card = show({ ...game, radioRecruit: { ...visitor, id: 'radio-5' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Turn away' }));
    expect(useGameStore.getState().game.radioRecruit).toBeNull();
    expect(useGameStore.getState().game.humans).toHaveLength(game.humans.length);
  });

  it('shows whether the base has power: off until a Generator is built', () => {
    const { game } = setup();
    const card = show(game);
    expect(within(card).getByTestId('power')).toHaveTextContent('Off');
  });

  it('shows power on only while a Generator runs: built, switched on and fuelled', () => {
    const { game } = setup();
    const built = { ...game.base, facilities: ['generator' as const] };
    const card = show({ ...game, base: { ...built, generator: { on: true, fuelTurns: 5 } } });
    expect(within(card).getByTestId('power')).toHaveTextContent('On');
    expect(within(card).getByRole('img', { name: 'Lights on' })).toBeInTheDocument();
  });

  it('shows power off with an empty Generator', () => {
    const { game } = setup();
    const built = { ...game.base, facilities: ['generator' as const] };
    const card = show({ ...game, base: { ...built, generator: { on: true, fuelTurns: 0 } } });
    expect(within(card).getByTestId('power')).toHaveTextContent('Off');
    expect(within(card).queryByRole('img', { name: 'Lights on' })).not.toBeInTheDocument();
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
    const card = show(state);
    expect(within(card).getByTestId('storage')).toHaveTextContent('20/1200 kg');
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
    const card = show(state);
    expect(within(card).getByTestId('parking')).toHaveTextContent(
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
    const card = show(state);
    expect(within(card).getByTestId('survivor-slots')).toHaveTextContent(
      `${game.humans.length}/12`,
    );
    expect(within(card).getByTestId('fortification')).toHaveTextContent(
      String(totalFortification(state).result),
    );
    expect(within(card).getByTestId('base-item-count')).toHaveTextContent('7 items stored');
  });

  it('explains the survivor count on hover', async () => {
    const card = show(setup().game);
    fireEvent.focus(within(card).getByText('Survivors'));
    expect(
      (await screen.findAllByText('Survivors in your group / how many the base can house.')).length,
    ).toBeGreaterThan(0);
  });

  it('opens and closes the base panel', () => {
    const card = show(setup().game);
    expect(screen.queryByRole('dialog', { name: 'Base' })).toBeNull();
    fireEvent.click(within(card).getByTestId('base-item-count'));
    const panel = screen.getByRole('dialog', { name: 'Base' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Base' })).toBeNull();
  });
});
