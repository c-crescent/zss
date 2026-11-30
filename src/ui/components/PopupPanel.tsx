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
  /** False for panels that must be finished first: no Close, Escape or click-outside. */
  closable?: boolean;
  children: ReactNode;
}

/**
 * A large pop-up panel over the game, for looking at one thing in detail
 * (e.g. a location being visited). The body scrolls; header and footer stay put.
 */
export function PopupPanel({
  open,
  onOpenChange,
  title,
  titleLead,
  titleAction,
  subtitle,
  footer,
  closable = true,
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
          className="fixed top-1/2 left-1/2 z-40 flex max-h-[90vh] w-[56rem] max-w-[95vw] -translate-1/2 flex-col rounded-lg border border-line bg-panel shadow-xl"
        >
          <div className="border-b border-line px-5 py-4">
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
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          <div className="flex items-center justify-end gap-3 border-t border-line px-5 py-3">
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
