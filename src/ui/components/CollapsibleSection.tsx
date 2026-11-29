import * as Accordion from '@radix-ui/react-accordion';
import type { ReactNode } from 'react';

interface CollapsibleSectionProps {
  /** Unique within its <Accordion.Root>. */
  value: string;
  title: string;
  /** Optional summary shown on the right of the header, e.g. "3 items". */
  meta?: ReactNode;
  children: ReactNode;
}

/**
 * One collapsible, scrollable section. Place inside an <Accordion.Root>
 * (Radix); see SurvivorCard for an example.
 */
export function CollapsibleSection({ value, title, meta, children }: CollapsibleSectionProps) {
  return (
    <Accordion.Item value={value} className="border-t border-line">
      <Accordion.Header>
        <Accordion.Trigger className="group flex w-full items-center gap-2 py-2 text-left text-xs tracking-wide text-muted uppercase hover:text-ink">
          <svg
            viewBox="0 0 16 16"
            className="h-3 w-3 shrink-0 transition-transform group-data-[state=open]:rotate-90"
            aria-hidden
          >
            <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <span className="flex-1">{title}</span>
          {meta && <span className="normal-case">{meta}</span>}
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content className="max-h-44 overflow-y-auto pr-1 pb-2">
        {children}
      </Accordion.Content>
    </Accordion.Item>
  );
}
