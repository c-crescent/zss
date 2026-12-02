// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, countItem, fullName, newGame, type GameState, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';

let human: Human;

/** A known game: h1 carries 6 bandages and a hatchback; the base has 8 gas cans, a family sedan, 4 rope. */
beforeEach(() => {
  const game = newGame('UI-MOVING');
  const [first, ...rest] = game.humans;
  if (!first) throw new Error('no survivor');
  human = { ...first, inventory: addItem(addItem([], 'bandages', 6), 'hatchback') };
  const baseInventory = addItem(addItem(addItem([], 'gasCan', 8), 'familySedan'), 'cookbook', 4);
  useGameStore.setState({
    game: { ...game, humans: [human, ...rest], baseInventory },
    orders: [],
    survivorPanel: null,
  });
});

const state = (): GameState => useGameStore.getState().game;
const me = () => state().humans.find((h) => h.id === human.id) ?? human;
const survivorCard = () => screen.getByRole('article', { name: fullName(human) });
/** The open survivor panel (after expand()). */
const survivorPanel = () => screen.getByRole('dialog', { name: fullName(human) });
const expand = () =>
  fireEvent.click(
    within(survivorCard()).getByRole('button', { name: new RegExp(`^${fullName(human)}`) }),
  );
/** Opens the base panel (if it isn't open) and returns its inventory list. */
const baseList = () => {
  if (!screen.queryByRole('dialog', { name: 'Base' })) {
    fireEvent.click(screen.getByRole('button', { name: 'Open base' }));
  }
  return screen.getByRole('list', { name: 'Base inventory' });
};
const baseRow = (name: string) =>
  within(baseList())
    .getAllByRole('listitem')
    .find((li) => li.textContent?.startsWith(name)) as HTMLElement;
const popover = (title: string | RegExp) => screen.findByRole('dialog', { name: title });

describe('moving items from a survivor', () => {
  it('asks how many when the stack has more than one, starting in the middle', async () => {
    render(<App />);
    expand();
    fireEvent.click(within(survivorPanel()).getByRole('button', { name: 'Move Bandages to Base' }));
    const dialog = await popover('Move Bandages to Base');
    const slider = within(dialog).getByRole('slider');
    expect(slider).toHaveValue('3'); // middle of 1–6
    expect(within(dialog).getByRole('spinbutton')).toHaveValue(3);

    // Typing a number moves the slider too, and is kept within 1–6.
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '50' } });
    expect(slider).toHaveValue('6');
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '4' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Move 4' }));

    expect(countItem(me().inventory, 'bandages')).toBe(2);
    expect(countItem(state().baseInventory, 'bandages')).toBe(4);
  });

  it('moves a single item straight away, with no slider', () => {
    render(<App />);
    expand();
    fireEvent.click(
      within(survivorPanel()).getByRole('button', {
        name: 'Move Volkmann Pixel (hatchback) to Base',
      }),
    );
    expect(screen.queryByRole('slider')).toBeNull();
    expect(countItem(me().inventory, 'hatchback')).toBe(0);
    expect(countItem(state().baseInventory, 'hatchback')).toBe(1);
  });
});

describe('giving items from the base', () => {
  it('has a move icon on every base item', () => {
    render(<App />);
    for (const name of ['Gas Can', 'Hondai Accolade (family sedan)', 'Cookbook']) {
      expect(
        within(baseRow(name)).getByRole('button', { name: `Give ${name} to a survivor` }),
      ).toBeInTheDocument();
    }
  });

  it('gives a chosen amount to the chosen survivor', async () => {
    render(<App />);
    fireEvent.click(within(baseRow('Cookbook')).getByRole('button', { name: /Give Cookbook/ }));
    const dialog = await popover(/Give Cookbook to/);
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(fullName(human)) }));
    expect(within(dialog).getByRole('slider')).toHaveValue('2'); // middle of 1–4
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give 2' }));
    expect(countItem(me().inventory, 'cookbook')).toBe(2);
    expect(countItem(state().baseInventory, 'cookbook')).toBe(2);
  });

  it('blocks a move that would over-encumber the survivor, and says why', async () => {
    render(<App />);
    fireEvent.click(within(baseRow('Gas Can')).getByRole('button', { name: /Give Gas Can/ }));
    const dialog = await popover(/Give Gas Can to/);
    fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(fullName(human)) }));
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '8' } });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/Too heavy/);
    expect(within(dialog).getByRole('button', { name: 'Give 8' })).toBeDisabled();
  });

  it('will not give a second vehicle to a survivor who has one', async () => {
    render(<App />);
    fireEvent.click(
      within(baseRow('Hondai Accolade (family sedan)')).getByRole('button', {
        name: /Give Hondai Accolade/,
      }),
    );
    const dialog = await popover(/Give Hondai Accolade \(family sedan\) to/);
    const radio = within(dialog).getByRole('radio', { name: new RegExp(fullName(human)) });
    expect(radio).toBeDisabled(); // already has the hatchback
    expect(within(dialog).queryByRole('slider')).toBeNull(); // a single vehicle: no slider
  });
});

describe('vehicles in lists', () => {
  it('show no count and no weight, but do show durability', () => {
    render(<App />);
    const car = baseRow('Hondai Accolade (family sedan)');
    expect(car.textContent).not.toMatch(/×1/);
    expect(within(car).queryByTestId('item-weight')).toBeNull();
    expect(within(car).getByTestId('durability')).toHaveTextContent('130/130');
  });
});

describe('moving from a sorted list', () => {
  it('moves the item whose button was clicked, even though rows are re-ordered', () => {
    // Stored as rope, pistol; shown as pistol (weapons first), rope.
    useGameStore.setState((s) => ({
      game: {
        ...s.game,
        humans: s.game.humans.map((h) =>
          h.id === human.id ? { ...h, inventory: addItem(addItem([], 'cookbook'), 'pistol') } : h,
        ),
      },
    }));
    render(<App />);
    expand();
    const rows = within(screen.getByRole('list', { name: 'Inventory' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Pistol');
    fireEvent.click(within(survivorPanel()).getByRole('button', { name: 'Move Pistol to Base' }));
    expect(countItem(me().inventory, 'pistol')).toBe(0);
    expect(countItem(me().inventory, 'cookbook')).toBe(1);
  });
});
