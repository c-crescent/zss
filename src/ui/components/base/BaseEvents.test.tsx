// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { EVENT_KINDS } from '@/content';
import { addItem, eventsBetween, newGame, upcomingEvents, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { BaseEvents } from './BaseEvents';

const SEED = 'BASE-EVENTS';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  return render(
    <Tooltip.Provider>
      <BaseEvents />
    </Tooltip.Provider>,
  );
};

const withCaravan = (game: GameState): GameState => ({
  ...game,
  turnsElapsed: 2,
  caravan: { arrivedAtTurn: 0, leavesAtTurn: 9, stock: addItem([], 'pistol', 1) },
});

/** A run with a watchtower, a couple of turns before its first scheduled event. */
function watchtowerBeforeEvent() {
  const game = newGame(SEED);
  const first = eventsBetween(SEED, 3, 200)[0];
  if (!first) throw new Error('no events scheduled');
  const turnsElapsed = first.turn - 2;
  const state: GameState = {
    ...game,
    turnsElapsed,
    caravan: null,
    base: { ...game.base, facilities: ['watchtower'] },
  };
  return { state, first };
}

describe('BaseEvents', () => {
  it('shows nothing with no caravan and nothing seen coming', () => {
    const { container } = show({ ...newGame(SEED), caravan: null });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a caravan, how long until it leaves, and opens trading', () => {
    show(withCaravan(newGame(SEED)));
    const events = screen.getByTestId('base-events');
    expect(events).toHaveTextContent('A caravan is here for one deal');
    expect(events).toHaveTextContent(`Leaves in ${duration(7)}`);
    fireEvent.click(within(events).getByRole('button', { name: 'Trade' }));
    expect(screen.getByRole('dialog', { name: 'Trade with the caravan' })).toBeInTheDocument();
  });

  it('disables trading once the run is over', () => {
    show({ ...withCaravan(newGame(SEED)), humans: [] });
    const trade = within(screen.getByTestId('base-events')).getByRole('button', { name: 'Trade' });
    expect(trade).toBeDisabled();
    fireEvent.click(trade);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists what the watchtower sees coming, and how soon', () => {
    const { state, first } = watchtowerBeforeEvent();
    show(state);
    const coming = screen.getByRole('list', { name: 'Coming soon' });
    const expected = upcomingEvents(state);
    expect(expected.length).toBeGreaterThan(0);
    const items = within(coming).getAllByRole('listitem');
    expect(items).toHaveLength(expected.length);
    const firstItem = items[0];
    if (!firstItem) throw new Error('no items');
    expect(firstItem).toHaveTextContent(`${EVENT_KINDS[first.kind].name} in ${duration(2)}`);
    expect(firstItem).toHaveTextContent('(seen from the watchtower)');
    // Threats are shown as danger; a caravan isn't.
    expect(firstItem).toHaveClass(first.kind === 'caravan' ? 'border-home' : 'border-blood');
  });

  it('sees nothing coming without a watchtower', () => {
    const { state } = watchtowerBeforeEvent();
    const { container } = show({ ...state, base: { ...state.base, facilities: [] } });
    expect(container).toBeEmptyDOMElement();
  });
});
