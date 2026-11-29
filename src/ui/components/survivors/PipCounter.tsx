import type { ReactNode } from 'react';
import { StatName, StatTip } from './StatTip';

interface PipCounterProps {
  label: string;
  value: number;
  max: number;
  /** Tooltip shown when hovering the stat, e.g. how the maximum is worked out. */
  tip?: ReactNode;
}

/** A row of pips for small threat counters such as stress and trauma. */
export function PipCounter({ label, value, max, tip }: PipCounterProps) {
  return (
    <StatTip label={label} tip={tip} className="flex items-center justify-between text-xs">
      <StatName label={label} hasTip={tip !== undefined} />
      <span
        className="flex gap-0.5"
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`h-2 w-2 rounded-full ${i < value ? 'bg-danger' : 'bg-raised'}`}
          />
        ))}
      </span>
    </StatTip>
  );
}
