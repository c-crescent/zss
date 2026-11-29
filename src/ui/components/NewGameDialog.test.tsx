// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SEED_ALPHABET } from '@/sim/seed';
import { useGameStore } from '@/store/gameStore';
import { HUMAN_RULES } from '@/content';
import { NewGameDialog } from './NewGameDialog';
import { RecruitPanel } from './recruit/RecruitPanel';

const seed = () => useGameStore.getState().game.seed;

const openDialog = () => {
  render(
    <Tooltip.Provider>
      <NewGameDialog />
      <RecruitPanel />
    </Tooltip.Provider>,
  );
  fireEvent.click(screen.getByRole('button', { name: /new game/i }));
  return screen.getByRole('dialog');
};

beforeEach(() => {
  useGameStore.getState().startNewGame('TEST-1');
  useGameStore.setState({ recruit: null });
});

/** Picks the first candidate in every round of recruitment. */
function recruitAll() {
  for (let i = 0; i < HUMAN_RULES.recruitment.rounds; i++) {
    const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
    fireEvent.click(within(panel).getAllByRole('button', { name: /^Recruit / })[0] as HTMLElement);
  }
}

describe('NewGameDialog', () => {
  it('starts a run with a random seed when the field is left blank', () => {
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    recruitAll();
    expect(seed()).not.toBe('TEST-1');
    expect(seed()).toMatch(new RegExp(`^[${SEED_ALPHABET}]{4}-[${SEED_ALPHABET}]{4}$`));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('gives a different random seed each time', () => {
    render(
      <Tooltip.Provider>
        <NewGameDialog />
        <RecruitPanel />
      </Tooltip.Provider>,
    );
    const seeds = new Set<string>();
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: /new game/i }));
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: /start run/i }),
      );
      recruitAll();
      seeds.add(seed());
    }
    expect(seeds.size).toBe(5);
  });

  it('starts a run from a typed seed when Enter is pressed', () => {
    const dialog = openDialog();
    const input = within(dialog).getByLabelText(/seed/i);
    fireEvent.change(input, { target: { value: 'my run' } });
    fireEvent.submit(input);
    recruitAll();
    expect(seed()).toBe('MY RUN');
  });

  it('has the player pick one of 3 candidates, 3 times, before the run starts', () => {
    const dialog = openDialog();
    fireEvent.change(within(dialog).getByLabelText(/seed/i), { target: { value: 'pick me' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));

    const chosen: string[] = [];
    for (let round = 1; round <= 3; round++) {
      const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
      expect(panel).toHaveTextContent(`Pick ${round} of 3`);
      const candidates = within(panel).getByRole('list', { name: 'Candidates' });
      expect(candidates.children).toHaveLength(3);
      // Pick the second candidate this time.
      const pick = candidates.children[1] as HTMLElement;
      chosen.push(within(pick).getByRole('heading', { level: 3 }).textContent ?? '');
      // Not started yet until the last pick.
      expect(seed()).toBe('TEST-1');
      fireEvent.click(within(pick).getByRole('button', { name: /^Recruit / }));
    }

    const game = useGameStore.getState().game;
    expect(game.seed).toBe('PICK ME');
    expect(game.humans.map((h) => `${h.info.firstName} ${h.info.lastName}`)).toEqual(chosen);
    expect(game.humans.map((h) => h.id)).toEqual(['h1', 'h2', 'h3']);
    // Relationships are rolled between the three picked, and nobody else.
    for (const h of game.humans) {
      expect(Object.keys(h.info.relationships).sort()).toEqual(
        game.humans
          .filter((o) => o.id !== h.id)
          .map((o) => o.id)
          .sort(),
      );
    }
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('cannot close the recruit panel before the group is complete', () => {
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
    expect(within(panel).queryByRole('button', { name: 'Close' })).toBeNull();
    fireEvent.keyDown(panel, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Recruit your survivors' })).toBeInTheDocument();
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
