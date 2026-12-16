// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { useGameStore } from '@/store/gameStore';
import { APP_VERSION } from '../version';
import pkg from '../../../package.json';
import { GameMenu } from './GameMenu';

const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: 'Game menu' }), { key: 'Enter' });

describe('Game menu', () => {
  beforeEach(() => {
    useGameStore.getState().startNewGame('MENU-SEED');
  });

  it('hides the seed and New game behind the cog', () => {
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    expect(screen.queryByTestId('seed')).not.toBeInTheDocument();
    openMenu();
    expect(screen.getByTestId('seed')).toHaveTextContent('MENU-SEED');
    expect(screen.getByRole('menuitem', { name: /new game/i })).toBeInTheDocument();
  });

  it('copies the seed when it is clicked, and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /^Seed MENU-SEED/ }));
    expect(writeText).toHaveBeenCalledWith('MENU-SEED');
    expect(await screen.findByText(/Copied!/)).toBeInTheDocument();
    expect(screen.getByTestId('seed')).toBeInTheDocument(); // the menu stays open
  });

  it('lists New game first, with the seed below it', () => {
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    openMenu();
    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveTextContent(/new game/i);
    expect(items[1]).toHaveTextContent('MENU-SEED');
  });

  it('has no separate copy button', () => {
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    openMenu();
    expect(screen.queryByRole('button', { name: /copy/i })).not.toBeInTheDocument();
  });

  it('turns Auto-Rest on and off, and remembers it', () => {
    useGameStore.getState().setAutoRest(false);
    render(<GameMenu />, { wrapper: Tooltip.Provider });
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

  it('exports a report of the run as a JSON file', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => {
      blobs.push(b as Blob);
      return 'blob:report';
    });
    URL.revokeObjectURL = vi.fn();
    const clicked: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this.download);
    });
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Export logs' }));
    expect(clicked).toEqual(['zss-MENU-SEED-day1.json']);
    const report = JSON.parse((await blobs[0]?.text()) ?? '{}');
    expect(report).toMatchObject({
      format: 'zss-report',
      seed: 'MENU-SEED',
      gameVersion: APP_VERSION,
    });
    expect(report.state.seed).toBe('MENU-SEED');
    click.mockRestore();
  });

  it('shows the game version at the bottom, matching package.json', () => {
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    openMenu();
    expect(screen.getByTestId('version')).toHaveTextContent(`ZSS v${APP_VERSION}`);
    expect(APP_VERSION).toBe(pkg.version);
  });

  it("opens What's new, with the current version's changes", () => {
    render(<GameMenu />, { wrapper: Tooltip.Provider });
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: "What's new" }));
    const dialog = screen.getByRole('dialog', { name: "What's new" });
    expect(dialog).toHaveTextContent(`You're on v${APP_VERSION}`);
    expect(
      screen.getByRole('region', { name: new RegExp(`^${APP_VERSION} `) }),
    ).toBeInTheDocument();
  });
});
