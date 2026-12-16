// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AUTOSAVE_SLOT, loadGame } from '@/persistence/db';
import { newGame, summarizeRun, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';
import { endTurn, readIntroStory } from '../../testing';
import { summaryText } from './summaryText';

const WIN_TURN = 196;

/** Shows the board the turn before `turn`, with a base no attack can break. */
function showBefore(turn: number, change: Partial<GameState> = {}) {
  const game = newGame('VICTORY-UI');
  useGameStore.setState({
    game: {
      ...game,
      turnsElapsed: turn - 1,
      base: { ...game.base, staticDefence: 1_000_000 },
      ...change,
    },
    orders: [],
    rests: [],
    tactics: {},
    survivorPanel: null,
    recruit: null,
    gameOverOpen: true,
  });
  render(<App />);
}

const win = () => {
  showBefore(WIN_TURN);
  endTurn();
  fireEvent.click(screen.getByRole('button', { name: 'Answer her' }));
  return screen.getByRole('dialog', { name: 'You made it' });
};

describe('milestone stories', () => {
  it('pop up at dawn, and the game goes on once read', async () => {
    showBefore(36);
    endTurn();
    const story = screen.getByRole('dialog', { name: 'The leaflets' });
    fireEvent.keyDown(story, { key: 'Escape' });
    expect(story).toBeInTheDocument(); // only its button dismisses it
    fireEvent.click(within(story).getByRole('button', { name: 'Hold' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(async () =>
      expect(await loadGame(AUTOSAVE_SLOT)).toMatchObject({
        turnsElapsed: 36,
        story: { pending: null },
      }),
    );
  });

  it('come before the level-up panel', () => {
    showBefore(36);
    endTurn();
    const id = useGameStore.getState().game.humans[0]?.id ?? '';
    act(() => useGameStore.setState({ survivorPanel: { queue: [id], levelUp: true } }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Hold' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Level up!');
  });
});

describe('winning', () => {
  it('shows the victory screen after the story, and the run can go on', () => {
    const panel = win();
    expect(panel).toHaveTextContent('held out until Day 50');
    fireEvent.click(within(panel).getByRole('button', { name: 'Keep going' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    endTurn();
    expect(useGameStore.getState().game.turnsElapsed).toBe(WIN_TURN + 1);
    expect(screen.queryByRole('dialog', { name: 'You made it' })).toBeNull();
  });

  it('comes back after a reload, until it is closed', async () => {
    win();
    const reload = async () => {
      useGameStore.setState({ game: newGame('SOMETHING-ELSE') });
      await act(() => useGameStore.getState().loadAutosave());
    };
    const saved = (pending: string | null) =>
      waitFor(async () => {
        expect((await loadGame(AUTOSAVE_SLOT))?.story).toEqual({ pending, wonAtTurn: WIN_TURN });
      });
    await saved('victory');
    await act(reload);
    expect(screen.getByRole('dialog', { name: 'You made it' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    await saved(null);
    await act(reload);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks before leaving the won run for a new one', () => {
    const panel = win();
    fireEvent.click(within(panel).getByRole('button', { name: 'Start a new run' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(screen.getByRole('dialog', { name: 'Abandon this run?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Abandon and start' }));
    readIntroStory();
    expect(screen.getByRole('dialog', { name: 'Recruit your survivors' })).toBeInTheDocument();
  });

  it('is remembered when everyone dies later', () => {
    showBefore(WIN_TURN + 20, { humans: [], story: { pending: null, wonAtTurn: WIN_TURN } });
    expect(screen.getByRole('dialog', { name: 'Game over' })).toHaveTextContent('Won on Day 50');
  });

  it('is in the copied summary, which says who is still alive', () => {
    const game = newGame('VICTORY-TEXT');
    const won = { ...game, turnsElapsed: WIN_TURN, story: { pending: null, wonAtTurn: WIN_TURN } };
    const text = summaryText(summarizeRun(won));
    expect(text).toContain('Won on Day 50');
    expect(text).toContain('Still holding out on Day 50, Dawn');
    expect(text).toContain(`Survivors alive: ${game.humans.length}`);
    expect(summaryText(summarizeRun(game))).not.toContain('Won on');
  });
});
