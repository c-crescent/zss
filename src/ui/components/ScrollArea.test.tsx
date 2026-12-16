// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { ScrollArea } from './ScrollArea';

/** A list in a box `height` tall whose content is `full` tall (jsdom lays nothing out). */
function show(height: number, full: number) {
  const { container } = render(
    <ScrollArea data-testid="view">
      <ul>
        <li>One</li>
      </ul>
    </ScrollArea>,
  );
  const view = screen.getByTestId('view');
  Object.defineProperties(view, {
    scrollHeight: { value: full, configurable: true },
  });
  Object.defineProperty(view.parentElement, 'clientHeight', { value: height });
  fireEvent.scroll(view);
  const cue = (side: string) => container.querySelector(`.scroll-cue.${side}`);
  return { view, cue };
}

describe('ScrollArea', () => {
  it('points to what is past each edge, and only while there is something there', () => {
    const { view, cue } = show(100, 300);
    expect(cue('is-above')).not.toHaveClass('is-on');
    expect(cue('is-below')).toHaveClass('is-on');
    expect(view).toHaveClass('has-more'); // the arrow's own strip, off the rows

    view.scrollTop = 100;
    fireEvent.scroll(view);
    expect(cue('is-above')).toHaveClass('is-on');
    expect(cue('is-below')).toHaveClass('is-on');

    view.scrollTop = 200;
    fireEvent.scroll(view);
    expect(cue('is-above')).toHaveClass('is-on');
    expect(cue('is-below')).not.toHaveClass('is-on');
  });

  it('can be scrolled with the keyboard, but isn’t a stop when it all fits', () => {
    expect(show(100, 300).view).toHaveAttribute('tabindex', '0');
  });

  it('shows nothing when it all fits', () => {
    const { view, cue } = show(300, 300);
    expect(view).not.toHaveAttribute('tabindex');
    expect(cue('is-below')).not.toHaveClass('is-on');
  });
});
