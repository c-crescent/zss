import * as Popover from '@radix-ui/react-popover';
import { useRef, type ReactNode } from 'react';
import { useMediaQuery } from '../../useMediaQuery';

/**
 * What a tap on an item's name opens on a touch screen: its details, and a
 * button to use it. (With a mouse those details are the name's tip, read
 * before clicking; a finger has no such look first.)
 */
export function ItemPanel({
  open,
  onOpenChange,
  title,
  details,
  action,
  onAction,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  details: ReactNode;
  /** What the button says, e.g. "Eat one". */
  action: string;
  onAction: () => void;
  /** The item's name, which the panel opens beside. */
  children: ReactNode;
}) {
  // On a phone held sideways only the space beside the name is tall enough.
  const beside = useMediaQuery('(max-height: 520px)', false);
  const panel = useRef<HTMLDivElement>(null);
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Anchor asChild>{children}</Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          ref={panel}
          sideOffset={6}
          collisionPadding={8}
          side={beside ? 'left' : 'bottom'}
          align={beside ? 'center' : 'start'}
          aria-label={title}
          // The panel takes the focus, not its button: that would scroll a long one past its details.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            panel.current?.focus({ preventScroll: true });
          }}
          className="menu flex max-h-(--radix-popover-content-available-height) w-80 max-w-(--radix-popover-content-available-width) flex-col gap-2 overflow-y-auto p-3 text-sm outline-none"
        >
          <p className="font-display text-lg leading-tight">{title}</p>
          {details}
          <div className="sticky -bottom-3 -mx-3 -mb-3 flex justify-end bg-panel p-3">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onOpenChange(false);
                onAction();
              }}
            >
              {action}
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
