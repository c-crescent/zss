// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, buildTime, countItem, fullName, newGame } from '@/sim';
import { duration } from '../../format';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';

beforeEach(() => {
  // Enough for a Latrine (6 wood, 2 components), but not a Generator.
  const game = newGame('UI-BUILD');
  const baseInventory = addItem(addItem([], 'wood', 8), 'components', 3);
  const humans = game.humans.map((h) => ({ ...h, inventory: [] }));
  useGameStore.setState({ game: { ...game, baseInventory, humans }, orders: [] });
});

const base = () => screen.getByRole('article', { name: 'Base' });
const openBuild = () => {
  fireEvent.click(within(base()).getByRole('button', { name: 'Build…' }));
  return screen.getByRole('dialog', { name: 'Build a facility' });
};
const option = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole('listitem', { name });
const endTurn = () => fireEvent.click(screen.getByRole('button', { name: /end turn/i }));

describe('Base', () => {
  it('shows survivor slots, fortification and facility slots', () => {
    render(<App />);
    expect(within(base()).getByTestId('survivor-slots')).toHaveTextContent('4/10');
    expect(within(base()).getByTestId('fortification')).toHaveTextContent('0');
    expect(within(base()).getByRole('region', { name: 'Facilities' })).toHaveTextContent('0/10');
    expect(within(base()).getByText('Nothing built yet.')).toBeInTheDocument();
  });
});

describe('Build dialog', () => {
  it('lists all twelve facilities with their cost and build time', () => {
    render(<App />);
    const dialog = openBuild();
    expect(within(dialog).getByRole('list', { name: 'Facilities' }).children).toHaveLength(12);
    const latrine = option(dialog, 'Latrine');
    expect(latrine).toHaveTextContent('Wood 6');
    expect(latrine).toHaveTextContent('Components 2');
    expect(latrine).toHaveTextContent('1 day'); // 4 turns
  });

  it('disables facilities without enough materials, and says what is missing', () => {
    render(<App />);
    const generator = option(openBuild(), 'Generator');
    expect(within(generator).getByRole('button', { name: 'Build' })).toBeDisabled();
    expect(generator).toHaveTextContent(/Needs .* more at the base/);
  });

  it('builds a facility: uses the materials, needs a builder, then finishes', async () => {
    render(<App />);
    fireEvent.click(within(option(openBuild(), 'Latrine')).getByRole('button', { name: 'Build' }));
    const game = useGameStore.getState().game;
    expect(countItem(game.baseInventory, 'wood')).toBe(2);
    expect(countItem(game.baseInventory, 'components')).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // No builder yet: paused, and turns passing don't help.
    const item = () => within(base()).getByRole('listitem', { name: 'Building Latrine' });
    expect(item()).toHaveTextContent('Paused: needs a builder');
    endTurn();
    expect(item()).toHaveTextContent('Paused: needs a builder');

    // Assign a builder from the + list.
    const builder = useGameStore.getState().game.humans[0];
    if (!builder) throw new Error('no survivor');
    fireEvent.keyDown(within(item()).getByRole('button', { name: 'Assign a builder to Latrine' }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: new RegExp(fullName(builder)) }));
    expect(item()).toHaveTextContent(fullName(builder));
    const needed = buildTime('latrine', builder).result;
    expect(within(item()).getByTestId('time-left')).toHaveTextContent(`${duration(needed)} left`);

    // Their card says what they're doing.
    const card = screen.getByRole('article', { name: fullName(builder) });
    expect(within(card).getByTestId('survivor-status')).toHaveTextContent('Building Latrine');

    for (let i = 0; i < needed; i++) endTurn();
    expect(within(base()).getByRole('list', { name: 'Built facilities' })).toHaveTextContent(
      'Latrine',
    );
    expect(within(base()).queryByTestId('under-construction')).toBeNull();
    expect(within(base()).getByRole('region', { name: 'Facilities' })).toHaveTextContent('1/10');
    expect(within(card).getByTestId('survivor-status')).toHaveTextContent('At Base');
  });

  it('cancels a construction after confirming, giving the materials back', () => {
    render(<App />);
    fireEvent.click(within(option(openBuild(), 'Latrine')).getByRole('button', { name: 'Build' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(within(base()).getByRole('button', { name: 'Cancel building Latrine' }));
    const confirm = screen.getByRole('dialog', { name: 'Cancel building the Latrine?' });
    expect(confirm).toHaveTextContent('6 Wood, 2 Components');

    // "Keep building" leaves it alone...
    fireEvent.click(within(confirm).getByRole('button', { name: 'Keep building' }));
    expect(within(base()).getByTestId('under-construction')).toBeInTheDocument();

    // ...confirming cancels it and refunds everything.
    fireEvent.click(within(base()).getByRole('button', { name: 'Cancel building Latrine' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel construction' }));
    expect(within(base()).queryByTestId('under-construction')).toBeNull();
    const game = useGameStore.getState().game;
    expect(countItem(game.baseInventory, 'wood')).toBe(8);
    expect(countItem(game.baseInventory, 'components')).toBe(3);
  });
});
