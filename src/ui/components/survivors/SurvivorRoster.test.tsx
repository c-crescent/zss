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

describe('survivor roster tabs', () => {
  it('shows the living by default', () => {
    renderRoster();
    expect(screen.getByRole('tab', { name: `Alive (${alive.length})` })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('list', { name: 'Living survivors' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Fallen survivors' })).not.toBeInTheDocument();
  });

  it('lists the fallen on their own tab', () => {
    renderRoster();
    // Radix tabs switch on mouse down (and focus), not click.
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Fallen (1)' }));
    const list = screen.getByRole('list', { name: 'Fallen survivors' });
    expect(list).toHaveTextContent(dead ? fullName(dead) : '');
    expect(list).toHaveTextContent('Starved · Base · Day 1');
    expect(screen.queryByRole('list', { name: 'Living survivors' })).not.toBeInTheDocument();
  });
});
