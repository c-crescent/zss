// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  addItem,
  countItem,
  fullName,
  GAME_OVER_REASON,
  newGame,
  resolveTurn,
  type GameState,
  type Human,
  type InventoryStack,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { tipOf } from '../../testing';
import { BaseMoveButton } from './BaseMoveButton';

/** Base storage: 4 rope (stack 0), 1 hammer (stack 1). h1 already has a hatchback. */
function baseGame(): GameState {
  const game = newGame('UI-BASEMOVE');
  return {
    ...game,
    baseInventory: addItem(addItem([], 'cookbook', 4), 'engineeringTextbook'),
    humans: game.humans.map((h) =>
      h.id === 'h1' ? { ...h, inventory: addItem([], 'hatchback') } : h,
    ),
  };
}

const use = (game: GameState) =>
  useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
const state = () => useGameStore.getState().game;
const human = (id: string): Human => state().humans.find((h) => h.id === id) as Human;

function renderFor(stackIndex: number, stack?: InventoryStack) {
  const s = stack ?? (state().baseInventory[stackIndex] as InventoryStack);
  return render(<BaseMoveButton stack={s} stackIndex={stackIndex} />, {
    wrapper: Tooltip.Provider,
  });
}

async function open(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `Give ${name} to a survivor` }));
  return screen.findByRole('dialog', { name: `Give ${name} to…` });
}

describe('BaseMoveButton', () => {
  beforeEach(() => use(baseGame()));

  it('lists everyone at the base, picking the first who can carry it, with how many each can take', async () => {
    renderFor(0);
    const dialog = await open('Cookbook');
    const radios = within(dialog).getAllByRole('radio');
    expect(radios).toHaveLength(state().humans.length);
    expect(
      within(dialog).getByRole('radio', { name: new RegExp(fullName(human('h1'))) }),
    ).toBeChecked();
    expect(dialog).toHaveTextContent(/up to \d+/);
  });

  it('gives a single item with a plain Give button and no slider', async () => {
    renderFor(1);
    const dialog = await open('Engineering Textbook');
    expect(within(dialog).queryByRole('slider')).toBeNull();
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(fullName(human('h2'))) }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give' }));
    expect(countItem(human('h2').inventory, 'engineeringTextbook')).toBe(1);
    expect(countItem(state().baseInventory, 'engineeringTextbook')).toBe(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives every stack of that item to the chosen survivor with Give all similar', async () => {
    use({ ...state(), baseInventory: [...state().baseInventory, ...addItem([], 'cookbook', 2)] });
    renderFor(0);
    const dialog = await open('Cookbook');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give all similar' }));
    expect(countItem(state().baseInventory, 'cookbook')).toBe(0);
    expect(countItem(human('h1').inventory, 'cookbook')).toBe(6); // the first who can carry it
  });

  it('skips survivors who can’t carry it when picking who gets it', async () => {
    use({ ...state(), baseInventory: addItem([], 'familySedan') });
    renderFor(0);
    const dialog = await open('Hondai Accolade (family sedan)');
    const h1 = within(dialog).getByRole('radio', { name: new RegExp(fullName(human('h1'))) });
    expect(h1).toBeDisabled();
    expect(h1).not.toBeChecked();
    expect(within(dialog).getByText("can't carry")).toBeInTheDocument();
    expect(
      within(dialog).getByRole('radio', { name: new RegExp(fullName(human('h2'))) }),
    ).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give' }));
    expect(countItem(human('h2').inventory, 'familySedan')).toBe(1);
  });

  it('says nobody is at the base when everyone is out', async () => {
    const game = baseGame();
    const loc = game.locations[0];
    if (!loc) throw new Error('no location');
    const far = { ...loc, distance: 5 };
    use(
      resolveTurn({ ...game, locations: [far, ...game.locations.slice(1)] }, [
        { kind: 'visit', locationId: far.id, humanIds: game.humans.map((h) => h.id) },
      ]),
    );
    renderFor(0);
    const dialog = await open('Cookbook');
    expect(within(dialog).queryAllByRole('radio')).toHaveLength(0);
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Nobody is at the base.');
    expect(within(dialog).getByRole('button', { name: /^Give( \d+)?$/ })).toBeDisabled();
  });

  it('resets the amount and choice each time it opens', async () => {
    renderFor(0);
    let dialog = await open('Cookbook');
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(fullName(human('h2'))) }));
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '4' } });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    dialog = await open('Cookbook');
    expect(within(dialog).getByRole('slider')).toHaveValue('2');
    expect(
      within(dialog).getByRole('radio', { name: new RegExp(fullName(human('h1'))) }),
    ).toBeChecked();
  });

  it('is disabled once the run is over, with the reason', async () => {
    const stack = state().baseInventory[0] as InventoryStack;
    use({ ...state(), humans: [] });
    renderFor(0, stack);
    const button = screen.getByRole('button', { name: 'Give Cookbook to a survivor' });
    expect(button).toBeDisabled();
    expect(await tipOf(button)).toBe(GAME_OVER_REASON);
  });
});
