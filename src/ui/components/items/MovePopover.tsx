import * as Popover from '@radix-ui/react-popover';
import type { ReactNode } from 'react';

interface MovePopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The icon button that opens it. */
  trigger: ReactNode;
  title: string;
  children: ReactNode;
}

/** A small panel for moving items: pick an amount (and who to give them to), then confirm. */
export function MovePopover({ open, onOpenChange, trigger, title, children }: MovePopoverProps) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="end"
          aria-label={title}
          className="z-50 w-64 space-y-2 rounded border border-line bg-raised p-3 text-sm text-ink shadow-lg shadow-scrim/40"
        >
          <p className="font-medium">{title}</p>
          {children}
          <Popover.Arrow className="fill-line" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** The confirm button and any reason the move isn't allowed. */
export function MoveFooter({
  error,
  label,
  onConfirm,
  extra,
}: {
  error: string | null;
  label: string;
  onConfirm: () => void;
  /** A second button (e.g. "Take all similar"), shown beside the confirm. */
  extra?: { label: string; error: string | null; onClick: () => void } | undefined;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="text-xs text-warn">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {extra && (
          <button
            type="button"
            disabled={extra.error !== null}
            onClick={extra.onClick}
            title={extra.error ?? undefined}
            className="rounded border border-accent px-3 py-1 text-xs font-medium text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
          >
            {extra.label}
          </button>
        )}
        <button
          type="button"
          disabled={error !== null}
          onClick={onConfirm}
          className="rounded bg-accent px-3 py-1 text-xs font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {label}
        </button>
      </div>
    </>
  );
}
