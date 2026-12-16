import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { Icon } from '../art/Icon';

/** Which edges have more past them. */
interface More {
  before: boolean;
  after: boolean;
}
const NONE: More = { before: false, after: false };

/**
 * The one way a list scrolls in this game, so a long one can always be read:
 * its scrollbar is drawn, and while there's more past an edge that edge shows
 * an arrow (the words themselves are never faded or shaded, and the arrow
 * below has a strip of its own so it never sits on a row). The wheel
 * also pushes a sideways strip along.
 *
 * Give it a height by its parent (a flex or grid cell). The scrolling box
 * carries `data-scroll` and can be focused while there is something to scroll, so the arrow keys work.
 */
export function ScrollArea({
  axis = 'y',
  className = '',
  viewClassName = '',
  children,
  ...rest
}: {
  axis?: 'x' | 'y' | 'both';
  /** The outer box: where it goes and how big it is. */
  className?: string;
  /** The scrolling box: padding and layout of the content. */
  viewClassName?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>) {
  const view = useRef<HTMLDivElement>(null);
  const [down, setDown] = useState(NONE);
  const [across, setAcross] = useState(NONE);

  const check = useCallback(() => {
    const el = view.current;
    if (!el) return;
    const edges = (at: number, size: number, full: number): More => ({
      before: at > 6,
      after: at + size < full - 6,
    });
    const keep = (next: More) => (was: More) =>
      was.before === next.before && was.after === next.after ? was : next;
    // Measured by the whole area: the list itself is shorter while the arrow below has its strip,
    // and going by that would flip the arrow on and off at the very end.
    const tall = el.parentElement?.clientHeight ?? el.clientHeight;
    setDown(keep(axis === 'x' ? NONE : edges(el.scrollTop, tall, el.scrollHeight)));
    setAcross(keep(axis === 'y' ? NONE : edges(el.scrollLeft, el.clientWidth, el.scrollWidth)));
  }, [axis]);

  // The box or what's in it can change size at any time (a filter, a level-up, a rotated phone).
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    check();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(check);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(el);
      for (const child of el.children) sizes.observe(child);
      check();
    };
    watch();
    const contents = new MutationObserver(watch);
    // (A row of cards that outgrows its box doesn't change the box's size, so look all the way down.)
    contents.observe(el, { childList: true, subtree: true });
    return () => {
      sizes.disconnect();
      contents.disconnect();
    };
  }, [check]);

  // A wheel only goes up and down; a strip that only goes sideways takes it as sideways.
  useEffect(() => {
    const el = view.current;
    if (!el || axis === 'y') return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaX !== 0 || el.scrollHeight > el.clientHeight + 6) return;
      if (el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [axis]);

  const scrolls = down.before || down.after || across.before || across.after;
  return (
    <div className={`scroll-area ${className}`}>
      <div
        {...rest}
        ref={view}
        data-scroll
        tabIndex={scrolls ? 0 : undefined}
        onScroll={check}
        className={`scroll-view ${down.after ? 'has-more' : ''} ${OVERFLOW[axis]} ${viewClassName}`}
      >
        {children}
      </div>
      {axis !== 'x' && (
        <>
          <Cue on={down.before} side="is-above" icon="up" />
          <Cue on={down.after} side="is-below" icon="up" turned />
        </>
      )}
      {axis !== 'y' && (
        <>
          <Cue on={across.before} side="is-before" icon="previous" />
          <Cue on={across.after} side="is-after" icon="next" />
        </>
      )}
    </div>
  );
}

// Full class names so Tailwind can find them.
const OVERFLOW = {
  y: 'overflow-y-auto overflow-x-hidden',
  x: 'overflow-x-auto overflow-y-hidden',
  both: 'overflow-auto',
} as const;

function Cue({
  on,
  side,
  icon,
  turned = false,
}: {
  on: boolean;
  side: 'is-above' | 'is-below' | 'is-before' | 'is-after';
  icon: 'up' | 'previous' | 'next';
  turned?: boolean;
}) {
  return (
    <span aria-hidden className={`scroll-cue ${side} ${on ? 'is-on' : ''}`}>
      <span className={turned ? 'flex rotate-180' : 'flex'}>
        <Icon name={icon} />
      </span>
    </span>
  );
}
