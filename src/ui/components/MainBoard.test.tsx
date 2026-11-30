// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { newGame } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { MainBoard } from './MainBoard';

/** Makes the window look like a phone (or not) to media queries. */
function setWide(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

const show = () => {
  useGameStore.setState({ game: newGame('BOARD'), orders: [], tactics: {}, survivorPanel: null });
  render(
    <Tooltip.Provider>
      <MainBoard />
    </Tooltip.Provider>,
  );
};

const swipe = (from: [number, number], to: [number, number], target?: Element) => {
  const el = target ?? screen.getByTestId('swipe-area');
  fireEvent.touchStart(el, { touches: [{ clientX: from[0], clientY: from[1] }] });
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: to[0], clientY: to[1] }] });
};

const locations = () => screen.queryByRole('heading', { name: /^Locations · Week/ });
const survivors = () => screen.queryByRole('list', { name: 'Living survivors' });

afterEach(() => {
  // @ts-expect-error tests assign matchMedia; remove it so other tests see no media queries
  delete window.matchMedia;
});

describe('MainBoard on a wide screen', () => {
  it('shows locations and survivors side by side, with no tabs', () => {
    setWide(true);
    show();
    expect(locations()).toBeInTheDocument();
    expect(survivors()).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('keeps the header, base card and titles still: only the lists under the titles scroll', () => {
    setWide(true);
    show();
    const scrolls = (el: Element | null) => !!el?.closest('.lg\\:overflow-y-auto');
    // Titles and the base card are outside any scrolling box...
    expect(scrolls(screen.getByRole('heading', { name: /^Locations · Week/ }))).toBe(false);
    expect(scrolls(screen.getByRole('heading', { name: 'Survivors' }))).toBe(false);
    expect(scrolls(screen.getByRole('heading', { name: /^Alive/ }))).toBe(false);
    expect(scrolls(screen.getByTestId('location-base'))).toBe(false);
    // ...and the lists are inside one.
    expect(scrolls(screen.getAllByRole('article')[1] ?? null)).toBe(true); // a location card
    expect(scrolls(screen.getByRole('list', { name: 'Living survivors' }))).toBe(true);
    expect(scrolls(screen.getByRole('button', { name: /^Fallen/ }))).toBe(true);
    // The board fills the space under the header instead of growing the page.
    expect(screen.getByRole('main')).toHaveClass('min-h-0', 'flex-1');
  });
});

describe('MainBoard on a phone', () => {
  beforeEach(() => setWide(false));

  it('has Locations and Survivors tabs, starting on Locations', () => {
    show();
    expect(screen.getByRole('tab', { name: 'Locations' })).toHaveAttribute('aria-selected', 'true');
    const count = newGame('BOARD').humans.length;
    expect(screen.getByRole('tab', { name: `Survivors (${count})` })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(locations()).toBeInTheDocument();
    expect(survivors()).not.toBeInTheDocument();
  });

  it('keeps the tabs in a footer fixed to the bottom of the screen', () => {
    show();
    expect(screen.getByRole('tablist', { name: 'Board' })).toHaveClass(
      'fixed',
      'inset-x-0',
      'bottom-0',
    );
  });

  it('switches by tapping a tab', () => {
    show();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /^Survivors/ })); // Radix tabs act on mouse down
    expect(survivors()).toBeInTheDocument();
    expect(locations()).not.toBeInTheDocument();
  });

  it('swipes left to Survivors and right back to Locations', () => {
    show();
    swipe([300, 200], [100, 210]);
    expect(survivors()).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Survivors/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    swipe([100, 200], [300, 190]);
    expect(locations()).toBeInTheDocument();
    expect(survivors()).not.toBeInTheDocument();
  });

  it('stops at the ends: no tab beyond either one', () => {
    show();
    swipe([100, 200], [300, 200]); // right on the first tab
    expect(locations()).toBeInTheDocument();
    swipe([300, 200], [100, 200]);
    swipe([300, 200], [100, 200]); // left again on the last tab
    expect(survivors()).toBeInTheDocument();
  });

  it('ignores short and mostly vertical drags (scrolling)', () => {
    show();
    swipe([200, 200], [170, 200]); // too short
    expect(locations()).toBeInTheDocument();
    swipe([200, 100], [100, 500]); // far sideways but mostly down
    expect(locations()).toBeInTheDocument();
  });

  it('leaves drags that start on a slider to the slider', () => {
    show();
    const slider = document.createElement('input');
    slider.type = 'range';
    screen.getByTestId('swipe-area').append(slider);
    swipe([300, 200], [100, 200], slider);
    expect(locations()).toBeInTheDocument();
  });
});
