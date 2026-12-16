import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../art/Icon';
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
        className={`cursor-help hover:bg-panel ${className}`}
      >
        {children}
      </div>
    </Tip>
  );
}

/** A stat's icon and name. Dotted underline when it has a tooltip. */
export function StatName({
  label,
  icon,
  hasTip,
}: {
  label: string;
  icon: IconName;
  hasTip: boolean;
}) {
  return (
    <span className="flex items-center gap-2 font-bold">
      <span className="text-muted">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span
        className={hasTip ? 'underline decoration-line decoration-dotted underline-offset-3' : ''}
      >
        {label}
      </span>
    </span>
  );
}
