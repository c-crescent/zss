import type { ReactNode } from 'react';
import { Tip } from './Tip';

/**
 * A tip on a button that can be disabled: the span around it keeps the tip
 * working then (a disabled button gets no hover, focus or touch), and is what
 * the keyboard stops at.
 */
export function ButtonTip({
  content,
  disabled,
  className = 'inline-flex',
  children,
}: {
  /** What it does, or why it can't. With nothing to say (null), no tip shows. */
  content: ReactNode;
  disabled: boolean;
  /** The span stands where the button would: give it the button's place in the layout. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tip content={content}>
      <span tabIndex={disabled && content ? 0 : undefined} className={className}>
        {children}
      </span>
    </Tip>
  );
}
