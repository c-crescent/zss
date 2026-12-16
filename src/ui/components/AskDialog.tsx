import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { Icon } from '../art/Icon';
import { ScrollArea } from './ScrollArea';

/**
 * A small dialog over everything else: one question and its answers, or one
 * short form. The title and the buttons stay put; what's between them scrolls
 * if the screen is short. `danger` is red: the answer can't be undone.
 */
export function AskDialog({
  open,
  onOpenChange,
  title,
  description,
  danger = false,
  closeButton = false,
  children,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  danger?: boolean;
  /** A × beside the title, for dialogs with nothing to cancel. */
  closeButton?: boolean;
  children?: ReactNode;
  /** The buttons along the bottom, the quiet one first. */
  actions?: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/80" />
        <Dialog.Content
          className={`ask ${danger ? 'is-red' : ''}`}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="ask-head">
            <Dialog.Title>{title}</Dialog.Title>
            {closeButton && (
              <Dialog.Close
                aria-label="Close"
                className="grid w-12 place-items-center hover:bg-raised"
              >
                <Icon name="close" className="h-5 w-5" />
              </Dialog.Close>
            )}
          </div>
          <ScrollArea className="flex-1" viewClassName="p-4 pb-5">
            {description && (
              <Dialog.Description asChild>
                <div className="text-base text-ink">{description}</div>
              </Dialog.Description>
            )}
            {children}
          </ScrollArea>
          {actions && (
            <div className="flex shrink-0 flex-wrap justify-end gap-2.5 border-t border-hair px-4 py-3">
              {actions}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
