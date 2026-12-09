// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CONSTRUCTION_MATERIALS } from '@/content';
import {
  addItem,
  buildTime,
  fullName,
  newGame,
  skillValue,
  type Construction,
  type GameState,
} from '@/sim';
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

  it('lists free survivors first, marks busy ones *, and leaves out those away', async () => {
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
    expect(options).toHaveLength(2); // second is away on the scouting mission
    expect(options[0]).toHaveTextContent(
      `${fullName(third)}${duration(buildTime('kitchen', third).result)}`,
    );
    expect(options[0]).not.toHaveTextContent('*');
    expect(options[1]).toHaveTextContent(
      `${fullName(first)}*${duration(buildTime('kitchen', first).result)}`,
    );
    // The busy cook can still be picked: it takes them off cooking.
    fireEvent.click(options[1] as HTMLElement);
    const game = useGameStore.getState().game;
    expect(game.base.construction[0]?.builderId).toBe(first.id);
    expect(game.base.cooking).toBeNull();
  });

  it('shows each candidate’s time left, not the total, once work is done', async () => {
    const { state, third } = setup();
    show({
      ...state,
      base: { ...state.base, construction: [kitchen({ builderId: null, workDone: 2 })] },
    });
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Kitchen' }), {
      key: 'Enter',
    });
    const options = await screen.findAllByRole('menuitem');
    const option = options.find((o) => o.textContent?.includes(fullName(third)));
    expect(option).toHaveTextContent(
      `${fullName(third)}${duration(Math.max(0, buildTime('kitchen', third).result - 2))}`,
    );
  });

  it('puts the best Engineering first among free survivors', async () => {
    const { state, first, second, third } = setup();
    const boosted = (h: typeof first, engineering: number) => ({
      ...h,
      trainedSkills: { ...h.trainedSkills, engineering },
    });
    show({
      ...state,
      humans: state.humans.map((h) =>
        h.id === first.id
          ? boosted(h, 0)
          : h.id === second.id
            ? boosted(h, 12)
            : h.id === third.id
              ? boosted(h, 6)
              : h,
      ),
    });
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Kitchen' }), {
      key: 'Enter',
    });
    const options = await screen.findAllByRole('menuitem');
    const order = options.map((o) => o.textContent ?? '');
    const humans = useGameStore.getState().game.humans;
    // Option order = Engineering high to low (ties keep the roster order).
    const expected = [...humans]
      .sort((x, y) => skillValue(y, 'engineering') - skillValue(x, 'engineering'))
      .map(fullName);
    expect(order.map((t) => expected.find((n) => t.startsWith(n)))).toEqual(expected);
    const scores = expected.map((n) =>
      skillValue(humans.find((h) => fullName(h) === n) ?? first, 'engineering'),
    );
    expect(scores[0]).toBeGreaterThan(scores[2] ?? 0); // the boosted skills really differ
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

  it('says what a stalled repair is waiting for instead of a time left', () => {
    const repair: Construction = {
      facility: 'staticDefence',
      toLevel: 2,
      builderId: 'h1',
      workDone: 0,
      spent: {},
      repair: true,
    };
    const { state } = setup(repair);
    const damaged = (baseInventory: GameState['baseInventory']): GameState => ({
      ...state,
      // Nobody carries materials, so base storage is all there is.
      humans: state.humans.map((h) => ({
        ...h,
        inventory: h.inventory.filter(
          (s) => !(CONSTRUCTION_MATERIALS as readonly string[]).includes(s.item),
        ),
      })),
      baseInventory,
      base: {
        ...state.base,
        facilities: ['staticDefence'],
        builtAtTurn: { staticDefence: 0 },
        levels: { staticDefence: 2 },
        staticDefence: 158,
        construction: [repair],
      },
    });
    show(damaged(addItem(addItem(addItem([], 'wood', 9), 'components', 9), 'machineParts', 9)));
    const row = screen.getByRole('listitem', { name: 'Repairing Static Defence' });
    expect(within(row).getByTestId('time-left')).toHaveTextContent(
      'Waiting: needs 1 Electronic Parts more at the base.',
    );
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
