// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { BASE_RULES } from '@/content';
import { fullName, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { FortifySection } from './FortifySection';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {} });
  render(<FortifySection />);
  return screen.getByRole('region', { name: 'Fortifying' });
};

const plus = () => screen.getByRole('button', { name: 'Assign a survivor to fortify' });

function setup() {
  const game = newGame('FORTIFY-SECTION');
  const [first, second, third] = game.humans;
  const location = game.locations[0];
  if (!first || !second || !third || !location) throw new Error('bad test game');
  return { game, first, second, third, location };
}

describe('FortifySection', () => {
  it('says how much each fortifier adds a turn, and that nobody is yet', () => {
    const section = show(setup().game);
    expect(section).toHaveTextContent(`+${BASE_RULES.fortifyPerTurn} a turn each`);
    expect(section).toHaveTextContent('Nobody.');
    expect(plus()).toBeEnabled();
    expect(plus()).not.toHaveAttribute('title');
  });

  it('offers only survivors at the base who aren’t already busy', async () => {
    const { game, first, second, third, location } = setup();
    show({
      ...game,
      base: {
        ...game.base,
        construction: [
          { facility: 'kitchen', toLevel: 1, builderId: first.id, workDone: 0, spent: {} },
        ],
      },
      missions: [
        {
          id: 'm1',
          kind: 'scout',
          locationId: location.id,
          humanIds: [second.id],
          startedAtTurn: 0,
        },
      ],
    });
    fireEvent.keyDown(plus(), { key: 'Enter' });
    const options = await screen.findAllByRole('menuitem');
    expect(options.map((o) => o.textContent)).toEqual([fullName(third)]);
  });

  it('drops a fortifier’s mission order when they start fortifying', async () => {
    const { game, first, location } = setup();
    show(game);
    useGameStore.setState({
      orders: [{ kind: 'scout', locationId: location.id, humanIds: [first.id] }],
    });
    fireEvent.keyDown(plus(), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: fullName(first) }));
    expect(useGameStore.getState().game.base.fortifierIds).toEqual([first.id]);
    expect(useGameStore.getState().orders).toEqual([]);
  });

  it('lists fortifiers in the order they were assigned', () => {
    const { game, first, third } = setup();
    const section = show({ ...game, base: { ...game.base, fortifierIds: [third.id, first.id] } });
    expect(section).toHaveTextContent(`${fullName(third)}×${fullName(first)}×`);
    expect(section).not.toHaveTextContent('Nobody.');
  });

  it('disables + and says why when nobody at the base is free', () => {
    const { game } = setup();
    show({ ...game, base: { ...game.base, fortifierIds: game.humans.map((h) => h.id) } });
    expect(plus()).toBeDisabled();
    expect(plus()).toHaveAttribute('title', 'Nobody at the base is free to fortify.');
  });

  it('disables + once the run is over', () => {
    const { game } = setup();
    const section = show({ ...game, humans: [] });
    expect(
      within(section).getByRole('button', { name: 'Assign a survivor to fortify' }),
    ).toBeDisabled();
  });
});
