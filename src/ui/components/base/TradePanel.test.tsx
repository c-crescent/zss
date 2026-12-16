// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, barterDiscount, countItem, fullName, newGame, tradeTotals } from '@/sim';
import { AUTOSAVE_SLOT, deleteSave } from '@/persistence/db';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';
import { openBase } from '../../testing';

beforeEach(async () => {
  await deleteSave(AUTOSAVE_SLOT);
  const game = newGame('TRADE-UI');
  useGameStore.setState({
    game: {
      ...game,
      baseInventory: addItem([], 'crowbar', 7), // 7 × $45 = $315
      caravan: { arrivedAtTurn: 0, leavesAtTurn: 12, stock: addItem([], 'pistol', 1) }, // $264
    },
    orders: [],
    tactics: {},
    survivorPanel: null,
    recruit: null,
  });
});

const base = () => screen.queryByRole('dialog', { name: 'Base' }) ?? openBase();

describe('Trade screen', () => {
  it('says on the board that a caravan is here, and opens trading from the base', () => {
    render(<App />);
    expect(screen.getByTestId('location-base')).toHaveTextContent('A caravan is here');
    expect(within(base()).getByTestId('base-events')).toHaveTextContent('A caravan is here');
    fireEvent.click(within(base()).getByRole('button', { name: 'Trade' }));
    expect(screen.getByRole('dialog', { name: 'Trade with the caravan' })).toBeInTheDocument();
  });

  it('only trades once what you give is worth what you get', () => {
    render(<App />);
    fireEvent.click(within(base()).getByRole('button', { name: 'Trade' }));
    const panel = screen.getByRole('dialog', { name: 'Trade with the caravan' });
    const tradeButton = within(panel).getByRole('button', { name: 'Trade…' });
    expect(within(panel).getByTestId('one-deal')).toHaveTextContent(
      'One deal only: they leave as soon as you trade',
    );
    fireEvent.change(within(panel).getByLabelText('Buy Pistol'), { target: { value: '1' } });
    expect(tradeButton).toBeDisabled();
    const crowbars = within(panel).getAllByLabelText('Pay with Crowbar from Base storage');
    for (const box of crowbars) fireEvent.change(box, { target: { value: '1' } });
    // The best barterer at the base haggles the $264 asking price down.
    const game0 = useGameStore.getState().game;
    const discount = barterDiscount(game0);
    if (!discount) throw new Error('nobody at the base');
    const asking = tradeTotals(game0, { buy: [{ index: 0, quantity: 1 }], pay: [] }).buy;
    expect(asking).toBe(Math.round(264 * (1 - discount.percent / 100)));
    expect(within(panel).getByTestId('barter')).toHaveTextContent(
      `${fullName(discount.barterer)} haggles (Barter ${discount.skill}): ${discount.percent}% off`,
    );
    expect(within(panel).getByTestId('trade-totals')).toHaveTextContent(
      `You get $264 for $${asking} · you give $315`,
    );
    expect(tradeButton).toBeEnabled();

    // Trading asks first, warning that the caravan leaves straight after.
    fireEvent.click(tradeButton);
    const confirm = screen.getByRole('dialog', { name: 'Make this deal?' });
    expect(confirm).toHaveTextContent('this is your only trade with it');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Keep choosing' }));
    expect(countItem(useGameStore.getState().game.baseInventory, 'pistol')).toBe(0);
    expect(useGameStore.getState().game.caravan).not.toBeNull();

    fireEvent.click(tradeButton);
    fireEvent.click(screen.getByRole('button', { name: 'Trade, and they leave' }));
    const game = useGameStore.getState().game;
    expect(countItem(game.baseInventory, 'pistol')).toBe(1);
    expect(countItem(game.baseInventory, 'crowbar')).toBe(0);
    // The caravan has gone, and the trade screen with it.
    expect(game.caravan).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Trade with the caravan' })).toBeNull();
    expect(within(base()).queryByTestId('base-events')).toBeNull();
  });
});
