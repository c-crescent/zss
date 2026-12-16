// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ButtonTip } from './ButtonTip';
import { HOLD_MS, Tip } from './Tip';

const show = (ui: ReactNode) => render(ui, { wrapper: Tooltip.Provider });
const down = (el: Element, at = { clientX: 5, clientY: 5 }) =>
  fireEvent.pointerDown(el, { pointerType: 'touch', ...at });
const lift = (el: Element) => fireEvent.pointerUp(el, { pointerType: 'touch' });
const tap = (el: Element) => {
  down(el);
  lift(el);
  fireEvent.click(el);
};
const tip = () => screen.queryByRole('tooltip')?.textContent ?? null;

describe('Tip by touch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const hold = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it('opens on a tap on plain words, and closes on the next', () => {
    show(
      <Tip content="Treats wounds well.">
        <span>Steady Hands</span>
      </Tip>,
    );
    tap(screen.getByText('Steady Hands'));
    expect(tip()).toBe('Treats wounds well.');
    tap(screen.getByText('Steady Hands'));
    expect(tip()).toBeNull();
  });

  it('is not opened by a finger that scrolls', () => {
    show(
      <Tip content="Treats wounds well.">
        <span>Steady Hands</span>
      </Tip>,
    );
    const words = screen.getByText('Steady Hands');
    down(words);
    fireEvent.pointerMove(words, { pointerType: 'touch', clientX: 5, clientY: 40 });
    lift(words);
    expect(tip()).toBeNull();
  });

  it('works a button on a tap, and shows its tip without working it when held', () => {
    const onClick = vi.fn();
    show(
      <Tip content="Regains stamina.">
        <button type="button" onClick={onClick}>
          Rest
        </button>
      </Tip>,
    );
    const button = screen.getByRole('button');
    tap(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(tip()).toBeNull();

    down(button);
    hold(HOLD_MS);
    expect(tip()).toBe('Regains stamina.');
    lift(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(tip()).toBe('Regains stamina.');

    tap(button);
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(tip()).toBeNull();
  });

  it('says why a button is disabled on a tap', () => {
    show(
      <ButtonTip content="Not enough wood." disabled>
        <button type="button" disabled>
          Build
        </button>
      </ButtonTip>,
    );
    // (The browser gives the touch to the wrapper: see [data-tip] in index.css.)
    tap(screen.getByRole('button').parentElement as HTMLElement);
    expect(tip()).toBe('Not enough wood.');
  });

  it('shows nothing without content', () => {
    show(
      <ButtonTip content={null} disabled={false}>
        <button type="button">Build</button>
      </ButtonTip>,
    );
    down(screen.getByRole('button'));
    hold(HOLD_MS);
    expect(tip()).toBeNull();
  });
});
