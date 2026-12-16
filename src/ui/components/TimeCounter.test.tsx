// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { cleanup, render, screen, within } from '@testing-library/react';
import { newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { TimeCounter } from './TimeCounter';

const at = (turnsElapsed: number, wonAtTurn: number | null = null) => {
  const story = { pending: null, wonAtTurn, ending: null, event: null, told: [] };
  useGameStore.setState({ game: { ...newGame('TIME-COUNTER'), turnsElapsed, story } });
  render(<TimeCounter />, { wrapper: Tooltip.Provider });
};

const steps = () =>
  within(screen.getByRole('list', { name: 'Time of day' })).getAllByRole('listitem');

describe('TimeCounter', () => {
  it('is stamped once the run is won', () => {
    at(196);
    expect(screen.queryByText('Won')).toBeNull();
    cleanup();
    at(210, 196);
    expect(screen.getByText('Won')).toBeInTheDocument();
  });

  it('shows the day and slot worked out from turns elapsed', () => {
    at(6); // day 2, evening
    const time = screen.getByRole('group', { name: 'Game time' });
    expect(within(time).getByTestId('day')).toHaveTextContent('2');
    expect(within(time).getByTestId('time-slot')).toHaveTextContent('Dusk');
  });

  it('marks progress through the day: past slots dim, the current one coloured', () => {
    at(6);
    const items = steps();
    expect(items.map((li) => li.textContent)).toEqual(['Dawn', 'Noon', 'Dusk', 'Dark']);
    expect(items.map((li) => li.getAttribute('aria-current'))).toEqual([null, null, 'step', null]);
    expect(items[0]).toHaveClass('bg-faint');
    expect(items[1]).toHaveClass('bg-faint');
    expect(items[2]).toHaveClass('bg-slot-evening');
    expect(items[3]).toHaveClass('bg-raised');
  });

  it('starts a fresh day with nothing past', () => {
    at(8); // day 3, morning
    expect(screen.getByTestId('day')).toHaveTextContent('3');
    const items = steps();
    expect(items[0]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveClass('bg-slot-morning');
    for (const li of items.slice(1)) expect(li).toHaveClass('bg-raised');
  });

  it('shows night as the last slot of the day', () => {
    at(3);
    expect(screen.getByTestId('day')).toHaveTextContent('1');
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dark');
    expect(steps()[3]).toHaveAttribute('aria-current', 'step');
  });
});
