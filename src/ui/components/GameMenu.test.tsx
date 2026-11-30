// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/react';
import { useGameStore } from '@/store/gameStore';
import { GameMenu } from './GameMenu';

const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: 'Game menu' }), { key: 'Enter' });

describe('Game menu', () => {
  beforeEach(() => {
    useGameStore.getState().startNewGame('MENU-SEED');
  });

  it('hides the seed and New game behind the cog', () => {
    render(<GameMenu />);
    expect(screen.queryByTestId('seed')).not.toBeInTheDocument();
    openMenu();
    expect(screen.getByTestId('seed')).toHaveTextContent('MENU-SEED');
    expect(screen.getByRole('menuitem', { name: /new game/i })).toBeInTheDocument();
  });

  it('copies the seed when it is clicked, and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<GameMenu />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /^Seed MENU-SEED/ }));
    expect(writeText).toHaveBeenCalledWith('MENU-SEED');
    expect(await screen.findByText(/Copied!/)).toBeInTheDocument();
    expect(screen.getByTestId('seed')).toBeInTheDocument(); // the menu stays open
  });

  it('lists New game first, with the seed below it', () => {
    render(<GameMenu />);
    openMenu();
    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveTextContent(/new game/i);
    expect(items[1]).toHaveTextContent('MENU-SEED');
  });

  it('has no separate copy button', () => {
    render(<GameMenu />);
    openMenu();
    expect(screen.queryByRole('button', { name: /copy/i })).not.toBeInTheDocument();
  });

  it('turns Auto-Rest on and off, and remembers it', () => {
    useGameStore.getState().setAutoRest(false);
    render(<GameMenu />);
    openMenu();
    const box = screen.getByRole('menuitemcheckbox', { name: /auto-rest/i });
    expect(box).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(box);
    expect(useGameStore.getState().autoRest).toBe(true);
    expect(localStorage.getItem('zss.autoRest')).toBe('true');
    expect(screen.getByRole('menuitemcheckbox', { name: /auto-rest/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /auto-rest/i }));
    expect(useGameStore.getState().autoRest).toBe(false);
  });
});
