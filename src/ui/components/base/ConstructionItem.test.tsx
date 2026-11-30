// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { buildTime, fullName, newGame, type Construction, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { ConstructionItem } from './ConstructionItem';

const kitchen = (extra: Partial<Construction> = {}): Construction => ({
  facility: 'kitchen',
  toLevel: 1,
  builderId: null,
  workDone: 0,
  spent: { wood: 6, components: 6, machineParts: 2 },
  ...extra,
});

/** Renders the construction as it currently is in the store (re-read after actions). */
const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  const Live = () => {
    const c = useGameStore((s) => s.game.base.construction[0]);
    return c ? <ConstructionItem construction={c} /> : null;
  };
  render(
    <Tooltip.Provider>
      <ul>
        <Live />
      </ul>
    </Tooltip.Provider>,
  );
};

const item = () => screen.getByRole('listitem', { name: 'Building Kitchen' });

function setup(construction: Construction = kitchen(), extra: Partial<GameState> = {}) {
  const game = newGame('CONSTRUCTION-ITEM');
  const state: GameState = {
    ...game,
    base: { ...game.base, construction: [construction] },
    ...extra,
  };
  const [first, second, third] = game.humans;
  if (!first || !second || !third) throw new Error('bad test game');
  return { state, first, second, third };
}

describe('ConstructionItem', () => {
  it('is paused with no builder', () => {
    const { state } = setup();
    show(state);
    expect(item()).toHaveTextContent('Paused: needs a builder');
    expect(within(item()).queryByTestId('time-left')).toBeNull();
  });

  it('shows the builder, the time left, and the Engineering formula on hover', async () => {
    const { state, first } = setup();
    show({
      ...state,
      base: { ...state.base, construction: [kitchen({ builderId: first.id, workDone: 1 })] },
    });
    const time = buildTime('kitchen', first);
    expect(item()).toHaveTextContent(`Builder:${fullName(first)}`);
    expect(within(item()).getByTestId('time-left')).toHaveTextContent(
      `${duration(time.result - 1)} left`,
    );
    fireEvent.focus(within(item()).getByTestId('time-left'));
    expect(
      (await screen.findAllByText(`${duration(time.result)} of work with ${first.info.firstName}`))
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(`= ${time.formula}`).length).toBeGreaterThan(0);
  });

  it('removes the builder with ×, pausing the work', () => {
    const { state, first } = setup(kitchen({ builderId: 'h1' }));
    expect(first.id).toBe('h1');
    show(state);
    fireEvent.click(
      within(item()).getByRole('button', { name: `Remove ${fullName(first)} as builder` }),
    );
    expect(useGameStore.getState().game.base.construction[0]?.builderId).toBeNull();
    expect(item()).toHaveTextContent('Paused: needs a builder');
  });

  it('offers only survivors free to build, each with their build time', async () => {
    const { state, first, second, third } = setup();
    const location = state.locations[0];
    if (!location) throw new Error('no locations');
    show({
      ...state,
      base: { ...state.base, cooking: { cookId: first.id, ingredients: ['cannedBeans'] } },
      missions: [
        {
          id: 'm1',
          kind: 'scout',
          locationId: location.id,
          humanIds: [second.id],
          startedAtTurn: 0,
        },
      ],
    });
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Kitchen' }), {
      key: 'Enter',
    });
    const options = await screen.findAllByRole('menuitem');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent(
      `${fullName(third)}${duration(buildTime('kitchen', third).result)}`,
    );
    fireEvent.click(options[0] as HTMLElement);
    expect(useGameStore.getState().game.base.construction[0]?.builderId).toBe(third.id);
  });

  it('says nobody is available when everyone is busy elsewhere', async () => {
    const { state } = setup();
    const location = state.locations[0];
    if (!location) throw new Error('no locations');
    show({
      ...state,
      missions: [
        {
          id: 'm1',
          kind: 'visit',
          locationId: location.id,
          humanIds: state.humans.map((h) => h.id),
          startedAtTurn: 0,
        },
      ],
    });
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Kitchen' }), {
      key: 'Enter',
    });
    expect(await screen.findByText('Nobody available')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  it('drops a builder’s mission order when they start building', async () => {
    const { state, first } = setup();
    const location = state.locations[0];
    if (!location) throw new Error('no locations');
    show(state);
    useGameStore.setState({
      orders: [{ kind: 'scout', locationId: location.id, humanIds: [first.id] }],
    });
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Kitchen' }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: new RegExp(fullName(first)) }));
    expect(useGameStore.getState().orders).toEqual([]);
  });

  it('lists the refund when asked to confirm cancelling', () => {
    const { state } = setup();
    show(state);
    fireEvent.click(within(item()).getByRole('button', { name: 'Cancel building Kitchen' }));
    expect(screen.getByRole('dialog', { name: 'Cancel building the Kitchen?' })).toHaveTextContent(
      'All its materials (6 Wood, 6 Components, 2 Machine Parts) go back to the base inventory.',
    );
  });

  it('disables cancelling and assigning once the run is over', () => {
    const { state } = setup(kitchen(), { humans: [] });
    show(state);
    const cancel = within(item()).getByRole('button', { name: 'Cancel building Kitchen' });
    expect(cancel).toBeDisabled();
    fireEvent.click(cancel);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      within(item()).getByRole('button', { name: 'Assign a builder to Kitchen' }),
    ).toBeDisabled();
  });
});
