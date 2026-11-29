// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { fullName, newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';

/** A run where everyone has just died. */
function everyoneDead() {
  const game = newGame('GAME-OVER-UI');
  useGameStore.setState({
    game: {
      ...game,
      turnsElapsed: 9,
      humans: [],
      fallen: game.humans.map((h) => ({
        name: fullName(h),
        turn: 9,
        cause: 'Starved',
        place: 'Base',
      })),
    },
    orders: [],
    tactics: {},
    survivorPanel: null,
    recruit: null,
    gameOverOpen: true,
  });
  return game;
}

describe('game over', () => {
  it('pops up with how long the group lasted and who fell', () => {
    const game = everyoneDead();
    render(<App />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    expect(dialog).toHaveTextContent('Day 3, Afternoon');
    const fallen = within(dialog).getByRole('list', { name: 'Fallen survivors' });
    for (const h of game.humans) expect(fallen).toHaveTextContent(fullName(h));
  });

  it('lets the player look around, with every action disabled', () => {
    everyoneDead();
    render(<App />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'End turn' })).toBeDisabled();
    for (const plus of screen.getAllByRole('button', { name: /^Add survivor to/ })) {
      expect(plus).toBeDisabled();
    }
    // Looking is still allowed: the base panel opens, but building is disabled.
    fireEvent.click(screen.getByRole('button', { name: /open base/i }));
    expect(screen.getByRole('button', { name: 'Build…' })).toBeDisabled();
  });

  it('can be reopened from the header, and starts a new run', () => {
    everyoneDead();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Game over' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start a new run' }));
    expect(screen.getByRole('dialog', { name: 'Recruit your survivors' })).toBeInTheDocument();
  });
});
