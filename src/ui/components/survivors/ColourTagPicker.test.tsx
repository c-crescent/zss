// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { fullName, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { BaseCard } from '../locations/BaseCard';
import { ColourTagPicker } from './ColourTagPicker';
import { SurvivorRoster } from './SurvivorRoster';

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
  render(
    <Tooltip.Provider>
      <SurvivorRoster />
      <BaseCard />
    </Tooltip.Provider>,
  );
};

const game = newGame('COLOUR-TAG-UI');
const first = game.humans[0];
if (!first) throw new Error('no survivors');
const name = fullName(first);
const card = () => screen.getByRole('article', { name });
const chevron = () => within(card()).getByRole('button', { name: `Colour tag for ${name}` });
const homeList = () => screen.getByRole('list', { name: 'At base' });

describe('colour tags', () => {
  it('starts with an empty chevron and no tag shown in lists', () => {
    show(game);
    expect(chevron()).toHaveAttribute('title', 'Pick a colour tag');
    expect(within(homeList()).queryByRole('img', { name: /tag$/ })).not.toBeInTheDocument();
  });

  it('picks one of 20 colours, then shows it beside the name in lists', () => {
    show(game);
    fireEvent.click(chevron());
    const grid = screen.getByRole('dialog', { name: `Colour tags for ${name}` });
    const swatches = within(grid)
      .getAllByRole('button')
      .filter((b) => b.textContent === '' && b.hasAttribute('aria-pressed'));
    expect(swatches).toHaveLength(20);
    fireEvent.click(within(grid).getByRole('button', { name: 'Teal' }));

    expect(useGameStore.getState().game.humans[0]?.colourTag).toBe('teal');
    expect(chevron()).toHaveAttribute('title', 'Teal tag');
    expect(within(homeList()).getAllByRole('img', { name: 'Teal tag' })).toHaveLength(1);
  });

  it('clears a tag with No tag', () => {
    show({
      ...game,
      humans: game.humans.map((h, i) => (i === 0 ? { ...h, colourTag: 'rose' as const } : h)),
    });
    fireEvent.click(chevron());
    fireEvent.click(screen.getByRole('button', { name: 'No tag' }));
    expect(useGameStore.getState().game.humans[0]?.colourTag).toBeNull();
    expect(within(homeList()).queryByRole('img', { name: 'Rose tag' })).not.toBeInTheDocument();
  });

  it('cannot be changed once the game is over', () => {
    useGameStore.setState({ game: { ...game, humans: [] } });
    render(<ColourTagPicker human={first} />);
    expect(screen.getByRole('button', { name: `Colour tag for ${name}` })).toBeDisabled();
  });
});
