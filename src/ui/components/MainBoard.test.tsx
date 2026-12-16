// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { render, screen, within } from '@testing-library/react';
import { fullName, newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { MainBoard } from './MainBoard';

/** Answers every media query with yes (a phone, held sideways) or no. */
function setCompact(compact: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: compact,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

const show = () => {
  const game = newGame('BOARD');
  useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
  render(
    <Tooltip.Provider>
      <MainBoard />
    </Tooltip.Provider>,
  );
  return game;
};

afterEach(() => {
  // @ts-expect-error tests assign matchMedia; remove it so other tests see no media queries
  delete window.matchMedia;
});

describe('MainBoard', () => {
  it.each([
    ['a wide screen', false],
    ['a phone', true],
  ])('has every location, the base and everyone alive in sight together on %s', (_, compact) => {
    setCompact(compact);
    const game = show();
    const board = screen.getByRole('main');
    for (const l of game.locations)
      expect(within(board).getByTestId(`location-${l.id}`)).toBeInTheDocument();
    expect(screen.getByTestId('location-base')).toBeInTheDocument();
    const crew = screen.getByRole('list', { name: 'Living survivors' });
    expect(within(crew).getAllByRole('article')).toHaveLength(game.humans.length);
    for (const h of game.humans)
      expect(within(crew).getByRole('button', { name: fullName(h) })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('scrolls the locations and the crew separately', () => {
    show();
    const scroller = (el: Element) => el.closest('[data-scroll]');
    const places = scroller(screen.getAllByTestId(/^location-(?!base)/)[0] as HTMLElement);
    const crew = scroller(screen.getByRole('list', { name: 'Living survivors' }));
    expect(places).not.toBeNull();
    expect(crew).not.toBeNull();
    expect(places).not.toBe(crew);
  });
});
