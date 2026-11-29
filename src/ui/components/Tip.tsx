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
          className="z-50 max-w-xs rounded border border-line bg-raised px-3 py-2 text-sm text-ink shadow-lg shadow-scrim/40"
        >
          {content}
          <Tooltip.Arrow className="fill-line" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
