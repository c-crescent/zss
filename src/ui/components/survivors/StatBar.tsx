import type { ReactNode } from 'react';
import type { IconName } from '../../art/Icon';
import { barTone, loadTone, type BarTone } from '../../barTone';
import { whole } from '../../format';
import { StatName, StatTip } from './StatTip';
import { ButtonTip } from '../ButtonTip';

const FILL: Record<BarTone, string> = {
  ok: 'bg-accent',
  warn: 'bg-warn',
  danger: 'bg-danger',
};

/** The columns every line of a survivor's condition shares, so bars, pips and buttons line up. */
export const STAT_ROW =
  'grid min-h-11 grid-cols-[7.2rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-hair py-1';

interface StatBarProps {
  label: string;
  icon: IconName;
  value: number;
  max: number;
  /**
   * For bars that fill up as things get worse, such as encumbrance. The
   * colour then follows the load: yellow from 80% full, red only once
   * it's over (see loadTone).
   */
  fillMeansBad?: boolean;
  /** Formats the numbers beside the bar, e.g. formatKg. */
  format?: (n: number) => string;
  /** What's counted, after the maximum. */
  unit?: string;
  /** Tooltip shown when hovering the stat, e.g. how the maximum is worked out. */
  tip?: ReactNode;
  /**
   * A button at the end of the line, e.g. "Eat" (named "Eat until full").
   * `blocked` is why it can't be used right now (it is then disabled and says
   * why on hover).
   */
  action?:
    { short: string; label: string; onClick: () => void; blocked: string | null } | undefined;
  /** Any other control there (Rest). */
  control?: ReactNode;
}

/**
 * A line of a survivor's condition: name, bar, numbers and what can be done
 * about it. The bar turns yellow at 50% or less and red at 20% or less (see
 * barTone.ts).
 */
export function StatBar({
  label,
  icon,
  value,
  max,
  fillMeansBad = false,
  format = (n) => String(whole(n)),
  unit,
  tip,
  action,
  control,
}: StatBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const tone = fillMeansBad ? loadTone(value, max) : barTone(value, max);
  return (
    <div className={STAT_ROW}>
      <StatTip label={label} tip={tip} className="col-span-2 grid grid-cols-subgrid items-center">
        <StatName label={label} icon={icon} hasTip={tip !== undefined} />
        <div className="flex items-center gap-3">
          <div
            className="meter flex-1"
            role="meter"
            aria-label={label}
            aria-valuenow={value}
            aria-valuemin={0}
            aria-valuemax={max}
            data-tone={tone}
          >
            <span className={FILL[tone]} style={{ width: `${pct}%` }} />
          </div>
          <span className="min-w-15 text-right font-bold whitespace-nowrap tabular-nums">
            {format(value)}
            <span className="font-semibold text-faint">
              /{format(max)}
              {unit && ` ${unit}`}
            </span>
          </span>
        </div>
      </StatTip>
      {action && (
        <ButtonTip content={action.blocked} disabled={action.blocked !== null}>
          <button
            type="button"
            onClick={action.onClick}
            disabled={action.blocked !== null}
            aria-label={action.label}
            className="btn btn-sm min-w-18 btn-line"
          >
            {action.short}
          </button>
        </ButtonTip>
      )}
      {control}
    </div>
  );
}
