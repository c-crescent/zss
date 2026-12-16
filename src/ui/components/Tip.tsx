import * as Tooltip from '@radix-ui/react-tooltip';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

/** How long a finger holds a working button before its tip shows (ms). */
export const HOLD_MS = 500;
/** The click that follows a lifted finger comes within this (ms). */
const CLICK_MS = 400;
/** A finger that moves further than this (px) is scrolling, not pressing. */
const SLOP = 10;

interface Press {
  x: number;
  y: number;
  /** The tip was showing when the finger came down, so this tap closes it. */
  wasOpen: boolean;
  /** On something that does its own thing when tapped: only holding shows the tip. */
  working: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** The control under the finger that a tap would work, if there is one inside `trigger`. */
function workingControl(trigger: Element, target: EventTarget): Element | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest('button, a[href], select, input, [role^="menuitem"]');
  return control && trigger.contains(control) && !control.matches(':disabled, [data-disabled]')
    ? control
    : null;
}

/**
 * A tip: shown by hover or focus, and by touch, which has neither (Radix
 * leaves touch out). A tap on plain words, or on a disabled button, shows it
 * and another tap anywhere hides it; a working button still does its job on a
 * tap, and shows its tip when held. Wrap a button that can be disabled in a
 * span, which then gets the taps (see [data-tip] in index.css).
 *
 * With no content (null) nothing shows, so a reason can come and go without
 * the button it is about being drawn anew.
 *
 * Wrap the app in <Tooltip.Provider> (done in App).
 */
export function Tip({ content, children }: { content: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const press = useRef<Press | null>(null);
  /** What the click that follows a finger's press must not do: work the button (held), or hide the tip (tapped). */
  const after = useRef<'held' | 'tapped' | null>(null);

  const forget = useRef<ReturnType<typeof setTimeout>>(undefined);

  const endPress = () => {
    clearTimeout(press.current?.timer);
    press.current = null;
  };
  useEffect(
    () => () => {
      clearTimeout(press.current?.timer);
      clearTimeout(forget.current);
    },
    [],
  );

  const show = (next: boolean) => {
    setTouched(true);
    setOpen(next);
  };

  const onPointerDown = (e: PointerEvent) => {
    endPress();
    clearTimeout(forget.current);
    after.current = null;
    if (e.pointerType !== 'touch') {
      setTouched(false);
      return;
    }
    const control = workingControl(e.currentTarget, e.target);
    press.current = {
      x: e.clientX,
      y: e.clientY,
      wasOpen: open,
      working: control !== null,
      timer:
        control === null
          ? undefined
          : setTimeout(() => {
              // (A menu opens as soon as it's touched: it doesn't need a tip over it.)
              if (control.getAttribute('aria-expanded') === 'true') return;
              after.current = 'held';
              show(true);
            }, HOLD_MS),
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) endPress();
  };

  const onPointerUp = () => {
    const p = press.current;
    endPress();
    if (after.current === 'held') {
      // Not every browser clicks after a hold: don't leave a later key press to be swallowed.
      forget.current = setTimeout(() => {
        after.current = null;
      }, CLICK_MS);
      return;
    }
    // On release rather than click: a disabled button gives no click.
    if (!p || p.working) return;
    after.current = 'tapped';
    show(!p.wasOpen);
  };

  const onClickCapture = (e: MouseEvent) => {
    if (after.current !== 'held') return;
    after.current = null;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    // (Content that can be hovered closes itself once the finger is lifted, so not for touch.)
    <Tooltip.Root open={open && !!content} onOpenChange={setOpen} disableHoverableContent={touched}>
      <Tooltip.Trigger
        asChild
        data-tip=""
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endPress}
        onPointerLeave={(e) => {
          // A lifted finger "leaves" too; Radix skips what is prevented, here and below.
          if (e.pointerType === 'touch') e.preventDefault();
        }}
        onClickCapture={onClickCapture}
        onClick={(e) => {
          if (after.current === 'tapped') e.preventDefault();
        }}
        onContextMenu={(e) => {
          // Holding would also bring up the browser's own menu.
          if (press.current || after.current === 'held') e.preventDefault();
        }}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          data-tip-open=""
          sideOffset={6}
          collisionPadding={8}
          className="z-70 max-w-sm border-2 border-accent bg-surface px-3 py-2 text-sm text-ink shadow-xl shadow-scrim"
        >
          {content}
          <Tooltip.Arrow className="fill-accent" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
