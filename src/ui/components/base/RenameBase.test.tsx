// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { BASE_RULES } from '@/content';
import { newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { openBase } from '../../testing';
import { BaseCard } from '../locations/BaseCard';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(
    <Tooltip.Provider>
      <BaseCard />
    </Tooltip.Provider>,
  );
  return openBase();
};

const startRenaming = (panel: HTMLElement) => {
  fireEvent.click(within(panel).getByRole('button', { name: 'Rename base' }));
  return within(panel).getByRole('textbox', { name: 'Base name' });
};

describe('renaming the base', () => {
  it('renames the base, and the card and panel show the new name', () => {
    const panel = show(newGame('RENAME-UI'));
    const input = startRenaming(panel);
    expect(input).toHaveAttribute('maxLength', String(BASE_RULES.maxNameLength));
    fireEvent.change(input, { target: { value: 'Fort Hope' } });
    expect(within(panel).getByTestId('base-name-count')).toHaveTextContent('9/30');
    fireEvent.click(within(panel).getByRole('button', { name: 'Save' }));

    expect(useGameStore.getState().game.base.name).toBe('Fort Hope');
    expect(screen.getByRole('dialog', { name: 'Fort Hope' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Base name' })).not.toBeInTheDocument();
    expect(screen.getByTestId('location-base')).toHaveTextContent('Fort Hope');
  });

  it('shows why a blank name is refused, and cannot save it', () => {
    const panel = show(newGame('RENAME-UI'));
    fireEvent.change(startRenaming(panel), { target: { value: '   ' } });
    expect(within(panel).getByRole('alert')).toHaveTextContent('The base needs a name.');
    expect(within(panel).getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(useGameStore.getState().game.base.name).toBe('Base');
  });

  it('cancels without renaming', () => {
    const panel = show(newGame('RENAME-UI'));
    fireEvent.change(startRenaming(panel), { target: { value: 'Fort Hope' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }));
    expect(useGameStore.getState().game.base.name).toBe('Base');
    expect(within(panel).getByRole('button', { name: 'Rename base' })).toBeEnabled();
    expect(within(panel).getByRole('heading', { name: 'Base' })).toBeVisible();
  });

  it('cannot rename once the game is over', () => {
    const panel = show({ ...newGame('RENAME-UI'), humans: [] });
    expect(within(panel).getByRole('button', { name: 'Rename base' })).toBeDisabled();
  });
});
