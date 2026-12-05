// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { readIntroStory } from '../testing';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { rollStartingPackage, startingPackageOffer } from '@/sim';
import { SEED_ALPHABET } from '@/sim/seed';
import { useGameStore } from '@/store/gameStore';
import { HUMAN_RULES, STARTING_PACKAGES } from '@/content';
import { GameMenu } from './GameMenu';
import { RecruitPanel } from './recruit/RecruitPanel';

const seed = () => useGameStore.getState().game.seed;

const renderMenu = () =>
  render(
    <Tooltip.Provider>
      <GameMenu />
      <RecruitPanel />
    </Tooltip.Provider>,
  );

/** Opens the cog menu and picks New game. */
const chooseNewGame = () => {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Game menu' }), { key: 'Enter' });
  fireEvent.click(screen.getByRole('menuitem', { name: /new game/i }));
};

const openDialog = () => {
  renderMenu();
  chooseNewGame();
  return screen.getByRole('dialog');
};

beforeEach(() => {
  useGameStore.getState().startNewGame('TEST-1');
  useGameStore.setState({ recruit: null });
});

/** Confirms abandoning the current run (the second step after Start run). */
const confirmAbandon = () =>
  fireEvent.click(
    within(screen.getByRole('dialog', { name: 'Abandon this run?' })).getByRole('button', {
      name: 'Abandon and start',
    }),
  );

/** Picks the first candidate in every round of recruitment, then the first package. */
function recruitAll() {
  readIntroStory();
  for (let i = 0; i < HUMAN_RULES.recruitment.rounds; i++) {
    const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
    fireEvent.click(within(panel).getAllByRole('button', { name: /^Recruit / })[0] as HTMLElement);
  }
  choosePackage(0);
}

/** Picks the `index`th starting package on offer. */
function choosePackage(index: number) {
  const panel = screen.getByRole('dialog', { name: 'Choose your supplies' });
  fireEvent.click(within(panel).getAllByRole('button', { name: /^Choose / })[index] as HTMLElement);
}

describe('NewGameDialog', () => {
  it('starts a run with a random seed when the field is left blank', () => {
    const dialog = openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    confirmAbandon();
    recruitAll();
    expect(seed()).not.toBe('TEST-1');
    expect(seed()).toMatch(new RegExp(`^[${SEED_ALPHABET}]{4}-[${SEED_ALPHABET}]{4}$`));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('gives a different random seed each time', () => {
    renderMenu();
    const seeds = new Set<string>();
    for (let i = 0; i < 5; i++) {
      chooseNewGame();
      fireEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: /start run/i }),
      );
      confirmAbandon();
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
    confirmAbandon();
    recruitAll();
    expect(seed()).toBe('MY RUN');
  });

  it('has the player pick one of 3 candidates, 3 times, then a package, before the run starts', () => {
    const dialog = openDialog();
    fireEvent.change(within(dialog).getByLabelText(/seed/i), { target: { value: 'pick me' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    confirmAbandon();
    readIntroStory();

    const chosen: string[] = [];
    for (let round = 1; round <= 3; round++) {
      const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
      expect(panel).toHaveTextContent(`Pick ${round} of 4`);
      const candidates = within(panel).getByRole('list', { name: 'Candidates' });
      expect(candidates.children).toHaveLength(3);
      // Pick the second candidate this time.
      const pick = candidates.children[1] as HTMLElement;
      chosen.push(within(pick).getByRole('heading', { level: 3 }).textContent ?? '');
      // Not started yet until the last pick.
      expect(seed()).toBe('TEST-1');
      fireEvent.click(within(pick).getByRole('button', { name: /^Recruit / }));
    }

    // Last: one of 3 starting packages, each showing what it holds.
    const panel = screen.getByRole('dialog', { name: 'Choose your supplies' });
    expect(panel).toHaveTextContent('Pick 4 of 4');
    expect(within(panel).getByTestId('base-supplies')).toHaveTextContent('Your base already has');
    const offer = startingPackageOffer('PICK ME');
    const cards = within(panel).getByRole('list', { name: 'Starting packages' });
    expect(cards.children).toHaveLength(3);
    offer.forEach((id, i) => {
      expect(cards.children[i]).toHaveAccessibleName(STARTING_PACKAGES[id].name);
    });
    expect(seed()).toBe('TEST-1');
    // A package that adds no survivor, so the group is exactly the three picked.
    const index = offer.findIndex((id) => id !== 'helpingHand');
    const pkg = offer[index];
    if (!pkg) throw new Error('no package');
    choosePackage(index);

    const game = useGameStore.getState().game;
    expect(game.base.facilities).toEqual(rollStartingPackage('PICK ME', pkg).facilities);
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
    confirmAbandon();
    expect(screen.getByRole('dialog', { name: 'The end of the world' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    readIntroStory();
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

  describe('confirming', () => {
    it('asks before abandoning the current run, naming its day and seed', () => {
      const dialog = openDialog();
      fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
      const confirm = screen.getByRole('dialog', { name: 'Abandon this run?' });
      expect(confirm).toHaveTextContent('Day 1');
      expect(confirm).toHaveTextContent('TEST-1');
      expect(screen.queryByRole('dialog', { name: 'Recruit your survivors' })).toBeNull();
    });

    it('goes back to the seed without starting anything', () => {
      const dialog = openDialog();
      fireEvent.change(within(dialog).getByLabelText(/seed/i), { target: { value: 'kept' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
      fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
      expect(screen.getByLabelText(/seed/i)).toHaveValue('kept');
      expect(useGameStore.getState().recruit).toBeNull();
    });

    it('skips the question once the run is over', () => {
      useGameStore.setState((s) => ({ game: { ...s.game, humans: [] } }));
      const dialog = openDialog();
      fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
      expect(screen.queryByRole('dialog', { name: 'Abandon this run?' })).toBeNull();
      readIntroStory();
      expect(screen.getByRole('dialog', { name: 'Recruit your survivors' })).toBeInTheDocument();
    });
  });
});
