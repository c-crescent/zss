// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HUMAN_RULES } from '@/content';
import { fullName, newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from './App';

beforeEach(() => useGameStore.getState().startNewGame('TEST-1'));

const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: 'Game menu' }), { key: 'Enter' });

describe('App', () => {
  it('shows day 1, morning at the start', () => {
    render(<App />);
    expect(screen.getByTestId('day')).toHaveTextContent('1');
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Morning');
    expect(screen.getByTestId('time-slot-emoji')).toHaveTextContent('☀️');
  });

  it('advances through the day and into the next one', () => {
    render(<App />);
    const endTurn = screen.getByRole('button', { name: /end turn/i });

    fireEvent.click(endTurn);
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Afternoon');
    expect(screen.getByTestId('time-slot-emoji')).toHaveTextContent('⛅');

    fireEvent.click(endTurn);
    fireEvent.click(endTurn);
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Night');
    expect(screen.getByTestId('time-slot-emoji')).toHaveTextContent('🌙');
    expect(screen.getByTestId('day')).toHaveTextContent('1');

    fireEvent.click(endTurn);
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Morning');
    expect(screen.getByTestId('day')).toHaveTextContent('2');
  });

  it('shows the run seed in the game menu', () => {
    render(<App />);
    openMenu();
    expect(screen.getByTestId('seed')).toHaveTextContent('TEST-1');
  });

  it('shows a card for every survivor', () => {
    render(<App />);
    const expected = newGame('TEST-1').humans.map(fullName);
    expect(expected).toHaveLength(HUMAN_RULES.recruitment.rounds);
    for (const name of expected) expect(screen.getByRole('article', { name })).toBeInTheDocument();
  });

  it('starts a run from a typed seed', () => {
    render(<App />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /new game/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/seed/i), { target: { value: 'zombies' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Abandon this run?' })).getByRole('button', {
        name: 'Abandon and start',
      }),
    );

    // Pick the first candidate each round.
    for (let i = 0; i < HUMAN_RULES.recruitment.rounds; i++) {
      const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
      fireEvent.click(
        within(panel).getAllByRole('button', { name: /^Recruit / })[0] as HTMLElement,
      );
    }
    // Then the first starting package.
    const supplies = screen.getByRole('dialog', { name: 'Choose your supplies' });
    fireEvent.click(
      within(supplies).getAllByRole('button', { name: /^Choose / })[0] as HTMLElement,
    );
    const first = newGame('ZOMBIES').humans[0];
    expect(first && screen.getByRole('article', { name: fullName(first) })).toBeInTheDocument();
    openMenu(); // last: the open menu hides the rest of the page
    expect(screen.getByTestId('seed')).toHaveTextContent('ZOMBIES');
  });
});
