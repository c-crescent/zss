import * as Tooltip from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';

/** Hover/focus tooltip. Wrap the app in <Tooltip.Provider> (done in App). */
export function Tip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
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
