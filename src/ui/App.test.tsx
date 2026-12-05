// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { readIntroStory } from './testing';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HUMAN_RULES } from '@/content';
import { fullName, newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from './App';

beforeEach(() => useGameStore.getState().startNewGame('TEST-1'));

const openMenu = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: 'Game menu' }), { key: 'Enter' });

describe('App', () => {
  it('shows day 1, morning at the start', () => {
    render(<App />);
    expect(screen.getByTestId('day')).toHaveTextContent('1');
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dawn');
    expect(screen.getByTestId('time-slot-emoji')).toHaveTextContent('🌅');
  });

  it('keeps End turn in the header (bottom right on a phone) and pins the game menu to the right', () => {
    render(<App />);
    const header = document.querySelector('header');
    const slot = screen.getByTestId('end-turn-slot');
    expect(slot).toContainElement(screen.getByRole('button', { name: /end turn/i }));
    expect(header).toContainElement(slot);
    // Not floating any more: the sticky header keeps it in reach.
    expect(slot).not.toHaveClass('max-sm:fixed');
    // The game menu sits in the header's first row, pushed right on a phone.
    const menu = screen.getByRole('button', { name: 'Game menu' }).parentElement;
    expect(menu).toHaveClass('max-sm:ml-auto');
    // The header stays at the top while the page scrolls (below `lg`), edge to edge like the footer.
    expect(header).toHaveClass('max-lg:sticky', 'max-lg:top-0');
    expect(header).toHaveClass('max-lg:-mx-2', 'max-lg:-mt-2', 'max-lg:rounded-none');
    expect(header).toHaveClass('worn'); // worn edges
  });

  it('shortens End turn to "End ⏳" on a phone, keeping its full name for screen readers', () => {
    render(<App />);
    const button = screen.getByRole('button', { name: 'End turn' });
    expect(button).toHaveAttribute('aria-label', 'End turn');
    expect(button).toHaveTextContent('End ⏳End Turn'); // phone text, then the full text from `sm` up
    // One line, never squeezed: the slot doesn't shrink and the label doesn't wrap.
    expect(button).toHaveClass('whitespace-nowrap');
    expect(screen.getByTestId('end-turn-slot')).toHaveClass('shrink-0');
    expect(within(button).getByText('End ⏳')).toHaveClass('sm:hidden');
    expect(within(button).getByText('End Turn')).toHaveClass('max-sm:hidden');
  });

  it('advances through the day and into the next one', () => {
    render(<App />);
    const button = screen.getByRole('button', { name: /end turn/i });
    const endTurn = () => {
      fireEvent.click(button);
      fireEvent.click(screen.getByRole('button', { name: 'Let them idle' }));
    };

    endTurn();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Noon');
    expect(screen.getByTestId('time-slot-emoji')).toHaveTextContent('☀️');

    endTurn();
    endTurn();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dark');
    expect(screen.getByTestId('time-slot-emoji')).toHaveTextContent('🌙');
    expect(screen.getByTestId('day')).toHaveTextContent('1');

    endTurn();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dawn');
    expect(screen.getByTestId('day')).toHaveTextContent('2');
  });

  it('shows End turn yellow and asks first while anyone would idle', () => {
    render(<App />);
    const button = screen.getByRole('button', { name: /end turn/i });
    expect(button).toHaveClass('bg-warn');
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Let survivors idle?' });
    const names = useGameStore.getState().game.humans.map((h) => h.info.firstName);
    for (const name of names) expect(dialog).toHaveTextContent(name);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Go back' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dawn'); // not ended
  });

  it('with Auto-Rest on, stays yellow but ends without asking, resting the idle', () => {
    useGameStore.getState().setAutoRest(true);
    const tired = useGameStore.getState().game;
    useGameStore.setState({
      game: {
        ...tired,
        humans: tired.humans.map((h) => ({ ...h, stats: { ...h.stats, stamina: 30 } })),
      },
    });
    render(<App />);
    const button = screen.getByRole('button', { name: /end turn/i });
    expect(button).toHaveClass('bg-warn');
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Noon');
    for (const h of useGameStore.getState().game.humans)
      expect(h.stats.stamina).toBeGreaterThan(30);
    useGameStore.getState().setAutoRest(false);
  });

  it('turns End turn green and ends straight away once everyone has something to do', () => {
    const { game } = useGameStore.getState();
    for (const h of game.humans) useGameStore.getState().setResting(h.id, true);
    render(<App />);
    const button = screen.getByRole('button', { name: /end turn/i });
    expect(button).toHaveClass('bg-success');
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Noon');
  });

  it('shows the run seed in the game menu', () => {
    render(<App />);
    openMenu();
    expect(screen.getByTestId('seed')).toHaveTextContent('TEST-1');
  });

  it('shows a card for every survivor', () => {
    render(<App />);
    const expected = newGame('TEST-1').humans.map(fullName);
    expect(expected).toHaveLength(HUMAN_RULES.recruitment.rounds);
    for (const name of expected) expect(screen.getByRole('article', { name })).toBeInTheDocument();
  });

  it('starts a run from a typed seed', () => {
    render(<App />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /new game/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/seed/i), { target: { value: 'zombies' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /start run/i }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Abandon this run?' })).getByRole('button', {
        name: 'Abandon and start',
      }),
    );

    readIntroStory();
    // Pick the first candidate each round.
    for (let i = 0; i < HUMAN_RULES.recruitment.rounds; i++) {
      const panel = screen.getByRole('dialog', { name: 'Recruit your survivors' });
      fireEvent.click(
        within(panel).getAllByRole('button', { name: /^Recruit / })[0] as HTMLElement,
      );
    }
    // Then the first starting package.
    const supplies = screen.getByRole('dialog', { name: 'Choose your supplies' });
    fireEvent.click(
      within(supplies).getAllByRole('button', { name: /^Choose / })[0] as HTMLElement,
    );
    const first = newGame('ZOMBIES').humans[0];
    expect(first && screen.getByRole('article', { name: fullName(first) })).toBeInTheDocument();
    openMenu(); // last: the open menu hides the rest of the page
    expect(screen.getByTestId('seed')).toHaveTextContent('ZOMBIES');
  });
});
