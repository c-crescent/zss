// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { BASE_RULES } from '@/content';
import { newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { BaseCard } from '../locations/BaseCard';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(
    <Tooltip.Provider>
      <BaseCard />
    </Tooltip.Provider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open base' }));
  return screen.getByRole('dialog', { name: 'Base' });
};

const startRenaming = (panel: HTMLElement) => {
  fireEvent.click(within(panel).getByRole('button', { name: 'Rename base' }));
  return within(panel).getByRole('textbox', { name: 'Base name' });
};

describe('renaming the base', () => {
  it('renames from the pencil on the Base card', () => {
    useGameStore.setState({ game: newGame('RENAME-UI'), orders: [], tactics: {} });
    render(
      <Tooltip.Provider>
        <BaseCard />
      </Tooltip.Provider>,
    );
    const card = screen.getByRole('article', { name: 'Base' });
    fireEvent.click(within(card).getByRole('button', { name: 'Rename base' }));
    const input = within(card).getByRole('textbox', { name: 'Base name' });
    fireEvent.change(input, { target: { value: 'Fort Hope' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Save' }));

    expect(useGameStore.getState().game.base.name).toBe('Fort Hope');
    const renamed = screen.getByRole('article', { name: 'Fort Hope' });
    expect(within(renamed).getByRole('heading', { name: 'Fort Hope' })).toBeVisible();
    expect(within(renamed).getByRole('button', { name: 'Rename base' })).toBeEnabled();
  });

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
    const card = screen.getByRole('article', { name: 'Fort Hope', hidden: true });
    expect(within(card).getByRole('heading', { name: 'Fort Hope', hidden: true })).toBeVisible();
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
