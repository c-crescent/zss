import type { ReactNode } from 'react';
import { Tip } from '../Tip';

interface StatTipProps {
  label: string;
  /** Tooltip content; if missing, the stat is shown without one. */
  tip?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * Wraps a whole statistic (name, numbers and bar or pips) so hovering or
 * focusing anywhere on it opens its tooltip.
 */
export function StatTip({ label, tip, className = '', children }: StatTipProps) {
  if (!tip) return <div className={className}>{children}</div>;
  return (
    <Tip content={tip}>
      <div
        tabIndex={0}
        role="group"
        aria-label={label}
        className={`-m-1 cursor-help rounded p-1 hover:bg-raised/60 focus-visible:bg-raised/60 focus-visible:outline-none ${className}`}
      >
        {children}
      </div>
    </Tip>
  );
}

/** A stat's name. Dotted underline when it has a tooltip. */
export function StatName({ label, hasTip }: { label: string; hasTip: boolean }) {
  return (
    <span className={`text-muted ${hasTip ? 'underline decoration-faint decoration-dotted' : ''}`}>
      {label}
    </span>
  );
}
