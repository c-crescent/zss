// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SEED_ALPHABET } from '@/sim/seed';
import { useGameStore } from '@/store/gameStore';
import { NewGameDialog } from './NewGameDialog';

const seed = () => useGameStore.getState().game.seed;

const openDialog = () => {
  render(<NewGameDialog />);
  fireEvent.click(screen.getByRole('button', { name: /new game/i }));
  return screen.getByRole('dialog');
};

beforeEach(() => useGameStore.getState().startNewGame('TEST-1'));

describe('NewGameDialog', () => {
  it('starts a run with a random seed when the field is left blank', () => {
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    expect(seed()).not.toBe('TEST-1');
    expect(seed()).toMatch(new RegExp(`^[${SEED_ALPHABET}]{4}-[${SEED_ALPHABET}]{4}$`));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('gives a different random seed each time', () => {
    render(<NewGameDialog />);
    const seeds = new Set<string>();
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: /new game/i }));
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: /start run/i }),
      );
      seeds.add(seed());
    }
    expect(seeds.size).toBe(5);
  });

  it('starts a run from a typed seed when Enter is pressed', () => {
    const dialog = openDialog();
    const input = within(dialog).getByLabelText(/seed/i);
    fireEvent.change(input, { target: { value: 'my run' } });
    fireEvent.submit(input);
    expect(seed()).toBe('MY RUN');
  });

  it('cancel leaves the current run alone', () => {
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(seed()).toBe('TEST-1');
  });

  // Regression: "Start run" used to be wrapped in Dialog.Close, which closed
  // (and unmounted) the dialog on click, before a real browser submitted the
  // form, so no new run started. The dialog must only close via the submit.
  it('only closes when the form actually submits', () => {
    const dialog = openDialog();
    const form = dialog.querySelector('form');
    if (!form) throw new Error('no form');
    // Simulate a browser that never gets to submit the form.
    form.addEventListener('submit', (e) => e.stopImmediatePropagation(), { capture: true });
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(seed()).toBe('TEST-1');
  });
});
