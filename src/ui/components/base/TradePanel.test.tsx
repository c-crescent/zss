// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, countItem, newGame } from '@/sim';
import { AUTOSAVE_SLOT, deleteSave } from '@/persistence/db';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';

beforeEach(async () => {
  await deleteSave(AUTOSAVE_SLOT);
  const game = newGame('TRADE-UI');
  useGameStore.setState({
    game: {
      ...game,
      baseInventory: addItem([], 'crowbar', 7), // 7 × $38 = $266
      caravan: { arrivedAtTurn: 0, leavesAtTurn: 12, stock: addItem([], 'pistol', 1) }, // $240
    },
    orders: [],
    tactics: {},
    survivorPanel: null,
    recruit: null,
  });
});

const base = () => screen.getByRole('article', { name: 'Base' });

describe('Trade screen', () => {
  it('shows the caravan on the Base card, and opens trading from it', () => {
    render(<App />);
    expect(within(base()).getByTestId('base-events')).toHaveTextContent('A caravan is here');
    fireEvent.click(within(base()).getByRole('button', { name: 'Trade' }));
    expect(screen.getByRole('dialog', { name: 'Trade with the caravan' })).toBeInTheDocument();
  });

  it('only trades once what you give is worth what you get', () => {
    render(<App />);
    fireEvent.click(within(base()).getByRole('button', { name: 'Trade' }));
    const panel = screen.getByRole('dialog', { name: 'Trade with the caravan' });
    const tradeButton = within(panel).getByRole('button', { name: 'Trade' });
    fireEvent.change(within(panel).getByLabelText('Buy Pistol'), { target: { value: '1' } });
    expect(tradeButton).toBeDisabled();
    const crowbars = within(panel).getAllByLabelText('Pay with Crowbar from Base storage');
    for (const box of crowbars) fireEvent.change(box, { target: { value: '1' } });
    expect(within(panel).getByTestId('trade-totals')).toHaveTextContent(
      'You get $240 · you give $266',
    );
    expect(tradeButton).toBeEnabled();
    fireEvent.click(tradeButton);
    const game = useGameStore.getState().game;
    expect(countItem(game.baseInventory, 'pistol')).toBe(1);
    expect(countItem(game.baseInventory, 'crowbar')).toBe(0);
  });

  it('can be opened from the base panel too', () => {
    render(<App />);
    fireEvent.click(within(base()).getByRole('button', { name: 'Open base' }));
    const panel = screen.getByRole('dialog', { name: 'Base' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Trade' }));
    expect(screen.getByRole('dialog', { name: 'Trade with the caravan' })).toBeInTheDocument();
  });
});
