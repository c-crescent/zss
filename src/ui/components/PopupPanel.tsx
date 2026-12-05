import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';

interface PopupPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Shown before the title, outside it (so it isn't part of the dialog's name), e.g. a customise menu. */
  titleLead?: ReactNode;
  /** Shown beside the title, outside it (so it isn't part of the dialog's name), e.g. an edit button. */
  titleAction?: ReactNode;
  /** Short line under the title. */
  subtitle?: ReactNode;
  /** Buttons along the bottom (a Close button is added unless `closable` is false). */
  footer?: ReactNode;
  /**
   * Keeps the panel at least this tall (up to the screen), so content that grows and
   * shrinks (a filtered list) doesn't make the whole panel jump. Off by default.
   */
  minHeight?: boolean;
  /** False for panels that must be finished first: no Close, Escape or click-outside. */
  closable?: boolean;
  /** Arrows beside the panel to step to the previous / next item (e.g. the next survivor). */
  stepper?:
    | {
        onPrevious: () => void;
        onNext: () => void;
        previousLabel: string;
        nextLabel: string;
      }
    | undefined;
  children: ReactNode;
}

const STEP_BUTTON =
  'absolute top-1/2 z-10 flex h-10 w-8 -translate-y-1/2 items-center justify-center rounded-lg border border-line bg-raised/90 text-lg text-muted hover:text-ink min-[62rem]:w-10 min-[62rem]:bg-panel';

/**
 * A large pop-up panel over the game, for looking at one thing in detail
 * (e.g. a location being visited). The body scrolls; header and footer stay put.
 * Centred with insets and auto margins (not left-1/2 + translate, which can
 * drift off-screen when the page is wider than the phone), at most 56rem wide
 * and as tall as the visible viewport (dvh, so a phone's address bar doesn't
 * hide the footer), with a small margin and tighter padding on small screens.
 */
export function PopupPanel({
  open,
  onOpenChange,
  title,
  titleLead,
  titleAction,
  subtitle,
  footer,
  minHeight = false,
  closable = true,
  stepper,
  children,
}: PopupPanelProps) {
  const block = (e: Event) => {
    if (!closable) e.preventDefault();
  };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/70" />
        <Dialog.Content
          onEscapeKeyDown={block}
          onInteractOutside={block}
          className={`worn fixed inset-2 z-40 m-auto flex h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-4xl flex-col rounded-lg border border-line bg-panel shadow-xl ${
            minHeight ? 'min-h-[min(40rem,calc(100dvh-1rem))]' : ''
          }`}
        >
          {stepper && (
            <>
              <button
                type="button"
                aria-label={stepper.previousLabel}
                onClick={stepper.onPrevious}
                className={`${STEP_BUTTON} left-0 min-[62rem]:-left-12`}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label={stepper.nextLabel}
                onClick={stepper.onNext}
                className={`${STEP_BUTTON} right-0 min-[62rem]:-right-12`}
              >
                ›
              </button>
            </>
          )}
          <div className="border-b border-line px-3 py-3 sm:px-5 sm:py-4">
            <div className="flex flex-wrap items-center gap-2">
              {titleLead}
              <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
              {titleAction}
            </div>
            {subtitle && (
              <Dialog.Description asChild>
                <div className="mt-1 text-sm text-muted">{subtitle}</div>
              </Dialog.Description>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4">{children}</div>
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line px-3 py-2 sm:px-5 sm:py-3">
            {footer}
            {closable && (
              <Dialog.Close asChild>
                <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                  Close
                </button>
              </Dialog.Close>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
