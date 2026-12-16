// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { StoryEventDialog } from './StoryEventDialog';
import { StoryReader } from './StoryReader';

function show(baseInventory = newGame('STORY-DIALOG').baseInventory) {
  const game = newGame('STORY-DIALOG');
  useGameStore.setState({
    recruit: null,
    game: {
      ...game,
      baseInventory,
      turnsElapsed: 20,
      story: { ...game.story, event: { id: 'knock', turn: 20, changes: null } },
    },
  });
  render(<StoryEventDialog />, { wrapper: Tooltip.Provider });
}

describe('StoryEventDialog', () => {
  it('shows what each answer costs or risks, and can’t be dismissed', () => {
    show([{ item: 'waterBottle', quantity: 5 }]);
    const dialog = screen.getByRole('dialog', { name: 'The knock' });
    expect(within(dialog).getByRole('button', { name: /Leave them water/ })).toHaveTextContent(
      'Water Bottle −2, Stress −1',
    );
    expect(within(dialog).getByRole('button', { name: /Ask what/ })).toHaveTextContent(
      /\d+% \(Charm \+ Awareness\): A location scouted/,
    );
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('says why an answer can’t be given', () => {
    show([]);
    const water = screen.getByRole('button', { name: /Leave them water/ });
    expect(water).toBeDisabled();
    expect(water).toHaveTextContent('Needs 2 Water Bottle');
    expect(screen.getByRole('button', { name: /Keep quiet/ })).toBeEnabled();
  });

  it('tells how it went, closes, and can be read again', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /Keep quiet/ }));
    expect(screen.getByText(/You held your breath/)).toBeInTheDocument();
    expect(screen.getByTestId('story-changes')).toHaveTextContent('Stress +1');
    expect(useGameStore.getState().game.journal.at(-1)?.note).toBe(
      'Story event "The knock": Keep quiet',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Carry on' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    render(<StoryReader onClose={() => {}} />, { wrapper: Tooltip.Provider });
    const page = screen.getByRole('dialog', { name: 'The knock' });
    expect(page).toHaveTextContent('You chose: Keep quiet');
    expect(page).toHaveTextContent('You held your breath');
    expect(page).toHaveTextContent('2 / 2');
  });
});
