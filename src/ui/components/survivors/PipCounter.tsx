import type { ReactNode } from 'react';
import type { IconName } from '../../art/Icon';
import { STAT_ROW } from './StatBar';
import { StatName, StatTip } from './StatTip';

interface PipCounterProps {
  label: string;
  icon: IconName;
  value: number;
  max: number;
  /** `warn` for what passes (stress), `danger` for what stays (trauma). */
  tone?: 'warn' | 'danger';
  /** Tooltip shown when hovering the stat, e.g. how the maximum is worked out. */
  tip?: ReactNode;
}

const PIP = { warn: 'bg-warn', danger: 'bg-danger' } as const;

/** A row of blocks for small threat counters such as stress and trauma, lined up with the bars above. */
export function PipCounter({ label, icon, value, max, tone = 'danger', tip }: PipCounterProps) {
  return (
    <div className={STAT_ROW}>
      <StatTip label={label} tip={tip} className="col-span-2 grid grid-cols-subgrid items-center">
        <StatName label={label} icon={icon} hasTip={tip !== undefined} />
        <div className="flex items-center gap-3">
          <span
            className="flex flex-1 gap-1"
            role="meter"
            aria-label={label}
            aria-valuenow={value}
            aria-valuemin={0}
            aria-valuemax={max}
          >
            {Array.from({ length: max }, (_, i) => (
              <span key={i} className={`h-3 max-w-9 flex-1 ${i < value ? PIP[tone] : 'bg-hair'}`} />
            ))}
          </span>
          <span className="min-w-15 text-right font-bold tabular-nums">
            {Math.round(value)}
            <span className="font-semibold text-faint">/{max}</span>
          </span>
        </div>
      </StatTip>
    </div>
  );
}
