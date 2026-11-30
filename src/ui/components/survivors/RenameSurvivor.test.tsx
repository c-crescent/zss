// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { fullName, newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SurvivorPanel } from './SurvivorPanel';

const game = newGame('RENAME-UI');
const first = game.humans[0];
const second = game.humans[1];
if (!first || !second) throw new Error('no survivors');
const name = fullName(first);

const open = () => {
  useGameStore.setState({
    game,
    orders: [],
    tactics: {},
    survivorPanel: { queue: [first.id], levelUp: false },
  });
  render(
    <Tooltip.Provider>
      <SurvivorPanel />
    </Tooltip.Provider>,
  );
};

describe('RenameSurvivor', () => {
  it('renames to any text and shows it as the title', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: `Rename ${name}` }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Survivor name' }), {
      target: { value: 'Doc "Patches" O’Neil' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(useGameStore.getState().game.humans[0]?.info.firstName).toBe('Doc "Patches" O’Neil');
    expect(screen.getByRole('dialog', { name: 'Doc "Patches" O’Neil' })).toBeInTheDocument();
  });

  it('shows why a name is refused and keeps Save off', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: `Rename ${name}` }));
    const input = screen.getByRole('textbox', { name: 'Survivor name' });
    fireEvent.change(input, { target: { value: fullName(second) } });
    expect(screen.getByRole('alert')).toHaveTextContent('Another survivor already has that name.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '' } });
    expect(screen.getByRole('alert')).toHaveTextContent('A survivor needs a name.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useGameStore.getState().game.humans[0]?.info.firstName).toBe(first.info.firstName);
  });
});
