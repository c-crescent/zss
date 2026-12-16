import * as Popover from '@radix-ui/react-popover';
import type { ReactNode } from 'react';
import { useMediaQuery } from '../../useMediaQuery';
import { ButtonTip } from '../ButtonTip';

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
  // On a phone held sideways there's no room over or under the button, only beside it.
  const beside = useMediaQuery('(max-height: 520px)', false);
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          collisionPadding={8}
          side={beside ? 'left' : 'bottom'}
          align={beside ? 'center' : 'end'}
          aria-label={title}
          className="menu flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-16px)] flex-col gap-2.5 overflow-y-auto p-3 text-base"
        >
          <p className="font-display text-lg leading-tight">{title}</p>
          {children}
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
        <p role="alert" className="text-sm text-warn">
          {error}
        </p>
      )}
      <div className="sticky -bottom-3 -m-3 flex flex-wrap justify-end gap-2 bg-panel p-3">
        {extra && (
          <ButtonTip content={extra.error} disabled={extra.error !== null}>
            <button
              type="button"
              disabled={extra.error !== null}
              onClick={extra.onClick}
              className="btn btn-sm btn-line"
            >
              {extra.label}
            </button>
          </ButtonTip>
        )}
        <button type="button" disabled={error !== null} onClick={onConfirm} className="btn btn-sm">
          {label}
        </button>
      </div>
    </>
  );
}
