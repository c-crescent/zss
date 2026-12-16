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
  });

  it('keeps the clock, End turn and the game menu in the header', () => {
    render(<App />);
    const header = document.querySelector('header');
    expect(header).toContainElement(screen.getByTestId('day'));
    expect(header).toContainElement(screen.getByRole('button', { name: 'End turn' }));
    expect(header).toContainElement(screen.getByRole('button', { name: 'Game menu' }));
    expect(header).toContainElement(screen.getByRole('heading', { level: 1, name: 'ZSS' }));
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

    endTurn();
    endTurn();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dark');
    expect(screen.getByTestId('day')).toHaveTextContent('1');

    endTurn();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dawn');
    expect(screen.getByTestId('day')).toHaveTextContent('2');
  });

  it('counts the idle on End turn, and asks first while anyone would idle', () => {
    render(<App />);
    const button = screen.getByRole('button', { name: /end turn/i });
    const names = useGameStore.getState().game.humans.map((h) => h.info.firstName);
    expect(button).toHaveTextContent(`${names.length} idle`);
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Let survivors idle?' });
    for (const name of names) expect(dialog).toHaveTextContent(name);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Go back' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Dawn'); // not ended
  });

  it('with Auto-Rest on, still counts the idle but ends without asking, resting them', () => {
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
    expect(button).toHaveAttribute('data-ready', 'false');
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('time-slot')).toHaveTextContent('Noon');
    for (const h of useGameStore.getState().game.humans)
      expect(h.stats.stamina).toBeGreaterThan(30);
    useGameStore.getState().setAutoRest(false);
  });

  it('drops the idle count and ends straight away once everyone has something to do', () => {
    const { game } = useGameStore.getState();
    for (const h of game.humans) useGameStore.getState().setResting(h.id, true);
    render(<App />);
    const button = screen.getByRole('button', { name: /end turn/i });
    expect(button).toHaveAttribute('data-ready', 'true');
    expect(screen.queryByTestId('idle-count')).toBeNull();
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
