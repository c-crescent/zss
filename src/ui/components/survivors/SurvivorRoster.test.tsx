// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { fullName, newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SurvivorRoster } from './SurvivorRoster';

const game = newGame('ROSTER');
const [dead, ...alive] = game.humans;

function renderRoster() {
  if (!dead) throw new Error('no survivors');
  useGameStore.setState({
    game: {
      ...game,
      humans: alive,
      fallen: [
        { name: fullName(dead), turn: 3, cause: 'Starved', place: 'Base', survivedTurns: 3 },
      ],
    },
    orders: [],
    tactics: {},
    survivorPanel: null,
  });
  render(
    <Tooltip.Provider>
      <SurvivorRoster />
    </Tooltip.Provider>,
  );
}

describe('survivor roster', () => {
  it('lists the living, with the fallen as a closed category underneath', () => {
    renderRoster();
    expect(screen.getByRole('heading', { name: `Alive (${alive.length})` })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Living survivors' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument(); // no longer a tab
    const fallen = screen.getByRole('button', { name: 'Fallen (1)' });
    expect(fallen).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list', { name: 'Fallen survivors' })).not.toBeInTheDocument();
  });

  it('opens the fallen under the living, and closes them again', () => {
    renderRoster();
    const fallen = screen.getByRole('button', { name: 'Fallen (1)' });
    fireEvent.click(fallen);
    expect(fallen).toHaveAttribute('aria-expanded', 'true');
    const list = screen.getByRole('list', { name: 'Fallen survivors' });
    expect(list).toHaveTextContent(dead ? fullName(dead) : '');
    expect(list).toHaveTextContent('Starved · Base · Day 1');
    // Still there: the living stay in view above it.
    const living = screen.getByRole('list', { name: 'Living survivors' });
    expect(living.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(fallen);
    expect(screen.queryByRole('list', { name: 'Fallen survivors' })).not.toBeInTheDocument();
  });

  it('shows the fallen category even when nobody has fallen', () => {
    useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
    render(
      <Tooltip.Provider>
        <SurvivorRoster />
      </Tooltip.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fallen (0)' }));
    expect(screen.getByText('No one has fallen yet.')).toBeInTheDocument();
  });
});
