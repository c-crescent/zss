// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { openBase, readIntroStory } from '../../testing';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
        survivedTurns: 9,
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
    expect(dialog).toHaveTextContent('Day 3, Noon');
    const fallen = within(dialog).getByRole('list', { name: 'Fallen survivors' });
    for (const h of game.humans) expect(fallen).toHaveTextContent(fullName(h));
  });

  it('summarises the run and can copy it', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const game = everyoneDead();
    render(<App />);
    const summary = screen.getByRole('region', { name: 'Run summary' });
    const facts = screen.getByRole('dialog', { name: 'Game over' });
    expect(facts).toHaveTextContent(`Survivors lost${game.humans.length}`);
    expect(within(summary).getByRole('list', { name: 'Fates' })).toHaveTextContent(
      `${game.humans.length}× Starved`,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const text = String((writeText.mock.calls as unknown as string[][])[0]?.[0]);
    expect(text).toContain('Zombie survival run GAME-OVER-UI');
    expect(text).toContain('Held out until Day 3, Noon');
    expect(text).toContain(`Survivors lost: ${game.humans.length}`);
    expect(text).toContain('Longest-lived:');
    expect(summary).toHaveTextContent('Longest-lived:');
  });

  it('lets the player look around, with every action disabled', () => {
    everyoneDead();
    render(<App />);
    const dialog = screen.getByRole('dialog', { name: 'Game over' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // End turn gives way to the button that brings the summary back.
    expect(screen.queryByRole('button', { name: 'End turn' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Game over' })).toBeEnabled();
    for (const plus of screen.getAllByRole('button', { name: /^Add survivor to/ })) {
      expect(plus).toBeDisabled();
    }
    // Looking is still allowed: the base panel opens, but building is disabled.
    openBase();
    expect(screen.getByRole('button', { name: 'Build…' })).toBeDisabled();
  });

  it('can be reopened from the header, and starts a new run', () => {
    everyoneDead();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Game over' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start a new run' }));
    readIntroStory();
    expect(screen.getByRole('dialog', { name: 'Recruit your survivors' })).toBeInTheDocument();
  });
});
