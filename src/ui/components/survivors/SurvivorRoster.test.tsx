// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
  it('lists the living, with the fallen as a button after them', () => {
    renderRoster();
    expect(
      screen.getByRole('heading', { name: `Survivors, ${alive.length} alive` }),
    ).toBeInTheDocument();
    const living = screen.getByRole('list', { name: 'Living survivors' });
    expect(living.children).toHaveLength(alive.length);
    const fallen = screen.getByRole('button', { name: 'Fallen (1)' });
    expect(living.compareDocumentPosition(fallen) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Fallen survivors' })).not.toBeInTheDocument();
  });

  it('opens the fallen in a sheet, and closes it again', () => {
    renderRoster();
    fireEvent.click(screen.getByRole('button', { name: 'Fallen (1)' }));
    const sheet = screen.getByRole('dialog', { name: 'Fallen' });
    const list = within(sheet).getByRole('list', { name: 'Fallen survivors' });
    expect(list).toHaveTextContent(dead ? fullName(dead) : '');
    expect(list).toHaveTextContent('Starved');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has no fallen button while nobody has fallen', () => {
    useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
    render(
      <Tooltip.Provider>
        <SurvivorRoster />
      </Tooltip.Provider>,
    );
    expect(screen.queryByRole('button', { name: /^Fallen/ })).not.toBeInTheDocument();
  });
});
