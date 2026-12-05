// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { fullName, newGame, withoutTraits, skillValue, type GameState, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';

/** h1 (and optionally h2) are 5 XP from levelling and leave on a long trip (busy: +5 XP). */
function aboutToLevel(ids: string[]): void {
  const game = withoutTraits(newGame('UI-LEVELS')); // traits would change the XP earned
  const g: GameState = {
    ...game,
    locations: game.locations.map((l, i) => (i === 0 ? { ...l, distance: 5 } : l)),
    humans: game.humans.map((h) =>
      ids.includes(h.id) ? { ...h, stats: { ...h.stats, experience: 95 } } : h,
    ),
  };
  useGameStore.setState({
    game: g,
    orders: [{ kind: 'visit', locationId: g.locations[0]?.id ?? '', humanIds: ids }],
    tactics: {},
    survivorPanel: null,
  });
}

const survivor = (id: string) =>
  useGameStore.getState().game.humans.find((h) => h.id === id) as Human;
/** Clicks End turn, letting anyone idle if it asks. */
const endTurn = () => {
  fireEvent.click(screen.getByRole('button', { name: /end turn/i }));
  const idle = screen.queryByRole('button', { name: 'Let them idle' });
  if (idle) fireEvent.click(idle);
};

describe('Survivor panel as the level-up panel', () => {
  it('opens when a survivor levels up, with their 15 points to spend', () => {
    aboutToLevel(['h1']);
    render(<App />);
    endTurn();
    const h = survivor('h1');
    expect(h.stats).toMatchObject({ level: 2, skillPoints: 15 });

    const panel = screen.getByRole('dialog', { name: `${fullName(h)}: Level up!` });
    expect(panel).toHaveTextContent('Reached level 2!');
    expect(within(panel).getByTestId('points-left')).toHaveTextContent('15');
    // The rest of the survivor's details are right there too.
    expect(within(panel).getByRole('region', { name: 'Inventory' })).toBeInTheDocument();

    const before = skillValue(h, 'stealth');
    const add = within(panel).getByRole('button', { name: 'Add a point to Stealth' });
    for (let i = 0; i < 3; i++) fireEvent.click(add);
    fireEvent.click(within(panel).getByRole('button', { name: 'Add a point to Athletics' }));
    expect(within(panel).getByTestId('points-left')).toHaveTextContent('11');
    fireEvent.click(within(panel).getByRole('button', { name: 'Spend 4 points' }));

    expect(skillValue(survivor('h1'), 'stealth')).toBe(before + 3);
    expect(survivor('h1').stats.skillPoints).toBe(11);
  });

  it('will not add more than the points available', () => {
    aboutToLevel(['h1']);
    render(<App />);
    endTurn();
    const panel = screen.getByRole('dialog', { name: /Level up!/ });
    const add = within(panel).getByRole('button', { name: 'Add a point to Athletics' });
    for (let i = 0; i < 15; i++) fireEvent.click(add);
    expect(add).toBeDisabled();
    expect(within(panel).getByTestId('points-left')).toHaveTextContent('0');
  });

  it('shows each survivor who levelled up in turn', () => {
    aboutToLevel(['h1', 'h2']);
    render(<App />);
    endTurn();
    const first = screen.getByRole('dialog', { name: `${fullName(survivor('h1'))}: Level up!` });
    expect(first).toHaveTextContent('1 more survivor levelled up');
    fireEvent.click(within(first).getByRole('button', { name: 'Close' }));
    const second = screen.getByRole('dialog', { name: `${fullName(survivor('h2'))}: Level up!` });
    fireEvent.click(within(second).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps unspent points, to spend later from the survivor’s panel', () => {
    aboutToLevel(['h1']);
    render(<App />);
    endTurn();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(survivor('h1').stats.skillPoints).toBe(15);

    const name = fullName(survivor('h1'));
    const card = screen.getByRole('article', { name });
    expect(card).toHaveTextContent('+15');
    fireEvent.click(within(card).getByRole('button', { name: new RegExp(`^${name}`) }));
    const panel = screen.getByRole('dialog', { name });
    expect(within(panel).getByTestId('points-left')).toHaveTextContent('15');
  });
});

describe('Survivor panel stepping', () => {
  it('steps to the next and previous survivor with the arrows and the keys', () => {
    useGameStore.setState({ game: newGame('UI-STEP'), survivorPanel: null });
    render(<App />);
    const [first, second] = useGameStore.getState().game.humans;
    act(() => useGameStore.getState().openSurvivor(first?.id ?? ''));
    fireEvent.click(screen.getByRole('button', { name: 'Next survivor' }));
    expect(useGameStore.getState().survivorPanel?.queue).toEqual([second?.id]);
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowLeft' });
    });
    expect(useGameStore.getState().survivorPanel?.queue).toEqual([first?.id]);
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowRight' });
    });
    expect(useGameStore.getState().survivorPanel?.queue).toEqual([second?.id]);
  });
});

describe('Survivor panel need tooltips', () => {
  it('say how each need is recovered', async () => {
    useGameStore.setState({ game: newGame('UI-RECOVER'), survivorPanel: null });
    render(<App />);
    act(() => useGameStore.getState().openSurvivor('h1'));
    const dialog = screen.getByRole('dialog');
    fireEvent.focus(within(dialog).getByRole('group', { name: 'Hunger' }));
    expect((await screen.findAllByText(/Eat food/)).length).toBeGreaterThan(0);
  });
});
