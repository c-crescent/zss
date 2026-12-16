// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { GameMenu } from './GameMenu';

/** Opens Story from the game menu, `turnsElapsed` turns into a run. */
function openStory(turnsElapsed: number) {
  useGameStore.setState({ game: { ...newGame('STORY-READER'), turnsElapsed } });
  render(<GameMenu />, { wrapper: Tooltip.Provider });
  fireEvent.keyDown(screen.getByRole('button', { name: 'Game menu' }), { key: 'Enter' });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Story' }));
}

describe('Story, in the game menu', () => {
  it('has only the opening at first, with nothing to go between', () => {
    openStory(0);
    expect(screen.getByRole('dialog', { name: 'The end of the world' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next story' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Previous story' })).toBeNull();
  });

  it('opens at the latest story and goes between those told', () => {
    openStory(80); // day 21
    expect(screen.getByRole('dialog', { name: 'Other readers' })).toHaveTextContent('3 / 3');
    expect(screen.getByRole('button', { name: 'Next story' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous story' }));
    expect(screen.getByRole('dialog', { name: 'The leaflets' })).toHaveTextContent('2 / 3');
    fireEvent.click(screen.getByRole('button', { name: 'Previous story' }));
    expect(screen.getByRole('dialog', { name: 'The end of the world' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous story' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next story' }));
    expect(screen.getByRole('dialog', { name: 'The leaflets' })).toBeInTheDocument();
  });

  it('closes, changing nothing in the run', () => {
    openStory(80);
    const before = useGameStore.getState().game;
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0] as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().game).toBe(before);
  });
});
