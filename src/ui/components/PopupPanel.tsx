import * as Dialog from '@radix-ui/react-dialog';
import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '../art/Icon';
import { useMediaQuery } from '../useMediaQuery';
import { ScrollArea } from './ScrollArea';

/** One part of a busy sheet. On a phone only the picked one shows; elsewhere they all do (unless `alwaysTabs`). */
export interface SheetTab {
  id: string;
  label: string;
}

interface PopupPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Short line under the title, on the drawing. */
  subtitle?: ReactNode;
  /** The drawing the title sits on. */
  art: ReactNode;
  /** A slanted strip across the drawing: what is happening. `hot` is a threat, `sick` an infection, `up` good news. */
  shout?: ReactNode;
  shoutTone?: 'plain' | 'hot' | 'sick' | 'up';
  /** Small buttons on the drawing, e.g. rename and step to the next one. */
  tools?: ReactNode;
  /** A few numbers kept in sight beside the list. */
  facts?: { label: string; value: ReactNode; testId?: string }[];
  /** A line kept in sight above the list. */
  lead?: ReactNode;
  /** Parts to switch between on a phone; `children` is then called with the ones to show. */
  tabs?: SheetTab[];
  /** One part at a time on every screen, for a sheet to look things up in. Its tabs wrap where they don't fit in a row. */
  alwaysTabs?: boolean;
  /** Buttons along the bottom. Text in a `<p>` goes to the left. */
  footer?: ReactNode;
  /** `wide`: the drawing is a band along the top. `profile`: a slim band with the title, drawing and facts, all above columns that each scroll by themselves (its children bring the `ScrollArea`s; on a phone there is one, as usual). `band`: the same, with more of the drawing (a phone keeps the usual one). `story`: the drawing is the page. */
  variant?: 'side' | 'wide' | 'profile' | 'band' | 'story';
  /** Always as tall as a sheet can be, so a list that grows and shrinks (a filter) doesn't make it jump. */
  tall?: boolean;
  /** False for sheets that must be finished first: no Close, Escape or click-outside. */
  closable?: boolean;
  /** What to show; with `tabs`, a function given whether a part is in view, and whether to lay them out in columns (`profile` and `band`). */
  children?: ReactNode | ((shows: (tab: string) => boolean, columns: boolean) => ReactNode);
}

// Full class names so Tailwind can find them.
const SHOUT_TONE = { plain: '', hot: 'is-hot', sick: 'is-sick', up: 'is-up' } as const;
const VARIANT = {
  side: '',
  wide: 'is-wide',
  profile: 'is-profile',
  band: 'is-band',
  story: 'is-story',
} as const;

/** Phones, either way up: the sheet fills the screen. */
const SMALL = '(max-width: 899px) and (min-height: 521px), (max-height: 520px)';
const UPRIGHT = '(max-width: 899px) and (min-height: 521px)';

/**
 * "The sheet": every screen over the board. A drawing with the title on it,
 * a few facts, and beside them the one list that scrolls, with its line of
 * tabs or text above and its buttons below always in sight. Centred with
 * insets and auto margins (not left-1/2 + translate, which can drift
 * off-screen when the page is wider than the phone). On a phone it fills the
 * screen: drawing on top upright, at the side when it's turned (see .sheet in
 * index.css).
 */
export function PopupPanel({
  open,
  onOpenChange,
  title,
  subtitle,
  art,
  shout,
  shoutTone = 'plain',
  tools,
  facts,
  lead,
  tabs,
  alwaysTabs = false,
  footer,
  variant = 'side',
  tall = false,
  closable = true,
  children,
}: PopupPanelProps) {
  const small = useMediaQuery(SMALL, false);
  const upright = useMediaQuery(UPRIGHT, false);
  const [picked, setPicked] = useState<string | null>(null);
  const tab = tabs?.find((t) => t.id === picked)?.id ?? tabs?.[0]?.id;
  const tabbed = (small || alwaysTabs) && !!tabs && tabs.length > 1;
  /** A tap beside the sheet while a tip is showing (Tip.tsx) only hides the tip. */
  const tipWasOpen = useRef(false);
  const block = (e: Event) => {
    if (!closable) e.preventDefault();
  };
  const close = closable && (
    <Dialog.Close asChild>
      <button type="button" aria-label="Close" className={`sheet-close ${upright ? 'on-art' : ''}`}>
        <Icon name="close" />
      </button>
    </Dialog.Close>
  );
  const story = variant === 'story';
  const columns = (variant === 'profile' || variant === 'band') && !small;
  const shown =
    typeof children === 'function' ? children((t) => !tabbed || t === tab, columns) : children;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-40 bg-scrim/80"
          onPointerDown={() => {
            tipWasOpen.current = document.querySelector('[data-tip-open]') !== null;
          }}
        />
        <Dialog.Content
          onEscapeKeyDown={block}
          onInteractOutside={(e) => {
            block(e);
            if (tipWasOpen.current) e.preventDefault();
          }}
          // The sheet itself takes the focus: the first thing in it is often a tip, which would pop open.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
          }}
          tabIndex={-1}
          className={`sheet ${VARIANT[variant]} ${footer ? '' : 'no-foot'} ${tall ? 'is-tall' : ''}`}
          {...(subtitle ? {} : { 'aria-describedby': undefined })}
        >
          <div className={`sheet-art ${tools ? 'has-tools' : ''}`}>
            {art}
            <div className={`sheet-title ${story ? '' : 'caption'}`}>
              <Dialog.Title>{title}</Dialog.Title>
              {subtitle && (
                <Dialog.Description asChild>
                  <p>{subtitle}</p>
                </Dialog.Description>
              )}
            </div>
            {shout && <div className={`shout ${SHOUT_TONE[shoutTone]}`}>{shout}</div>}
            {tools && <div className="sheet-tools">{tools}</div>}
          </div>
          {facts && facts.length > 0 && (
            <dl className="sheet-facts">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd data-testid={f.testId}>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {upright && close}
          {!story && (
            <div
              className={`sheet-bar ${tabbed ? 'has-tabs' : ''} ${lead || closable ? '' : 'is-empty'}`}
            >
              {tabbed ? (
                <div
                  role="tablist"
                  aria-label="Parts"
                  className={`sheet-tabs ${alwaysTabs ? 'is-many' : ''}`}
                >
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={t.id === tab}
                      onClick={() => setPicked(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="sheet-bar-text">{lead}</div>
              )}
              {!upright && close}
            </div>
          )}
          {story || columns ? (
            <div className="sheet-body">{shown}</div>
          ) : (
            // A new part starts at its own top.
            <ScrollArea key={tabbed ? tab : ''} className="sheet-body" viewClassName="sheet-pad">
              {upright && lead && <div className="pb-2 text-xs text-muted">{lead}</div>}
              {shown}
            </ScrollArea>
          )}
          {footer && <div className="sheet-foot">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** One column of a sheet, scrolling by itself where there is room for columns; without, the sheet scrolls it. */
export function SheetColumn({ scrolls, children }: { scrolls: boolean; children: ReactNode }) {
  return scrolls ? <ScrollArea viewClassName="column-pad">{children}</ScrollArea> : <>{children}</>;
}

/** A titled part of a sheet. Its title stays at the top while its list scrolls by. */
export function SheetSection({
  title,
  label,
  meta,
  action,
  className = '',
  children,
}: {
  title: ReactNode;
  /** Its accessible name, when that isn't the title. */
  label?: string;
  meta?: ReactNode;
  /** A control at the end of the title's line. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label ?? (typeof title === 'string' ? title : undefined)}
      className={`mt-5 first:mt-0 ${className}`}
    >
      <div className="section-head">
        <h3>{title}</h3>
        {meta && <span>{meta}</span>}
        {action}
      </div>
      {children}
    </section>
  );
}
