import type { ReactNode } from 'react';
import { barTone, loadTone, type BarTone } from '../../barTone';
import { StatName, StatTip } from './StatTip';
import { whole } from '../../format';

const FILL: Record<BarTone, string> = {
  ok: 'bg-accent',
  warn: 'bg-warn',
  danger: 'bg-danger',
};

interface StatBarProps {
  label: string;
  value: number;
  max: number;
  /**
   * For bars that fill up as things get worse, such as encumbrance. The
   * colour then follows the load: yellow from 80% full, red only once
   * it's over (see loadTone).
   */
  fillMeansBad?: boolean;
  /** Formats the numbers in the label, e.g. formatKg. */
  format?: (n: number) => string;
  /** Tooltip shown when hovering the stat, e.g. how the maximum is worked out. */
  tip?: ReactNode;
  /**
   * Makes the bar a button, e.g. "Eat until full". `blocked` is why it can't
   * be used right now (the button is then disabled and says why on hover).
   */
  action?: { label: string; onClick: () => void; blocked: string | null } | undefined;
}

/**
 * A labelled horizontal bar for statistics such as health or hunger. Turns
 * yellow at 50% or less and red at 20% or less (see barTone.ts). With an
 * `action` the bar itself is a button (health, hunger and thirst: heal, eat or drink until full).
 */
export function StatBar({
  label,
  value,
  max,
  fillMeansBad = false,
  format = (n) => String(whole(n)),
  tip,
  action,
}: StatBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const tone = fillMeansBad ? loadTone(value, max) : barTone(value, max);
  const meter = (clickable: boolean) => (
    <div
      className={`mt-1 h-1.5 rounded-full bg-raised ${clickable ? 'group-enabled:group-hover:ring-1 group-enabled:group-hover:ring-accent' : ''}`}
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      data-tone={tone}
    >
      <div
        className={`h-full rounded-full transition-colors ${FILL[tone]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
  return (
    <StatTip label={label} tip={tip}>
      <div className="flex justify-between text-xs">
        <StatName label={label} hasTip={tip !== undefined} />
        <span className="tabular-nums">
          {format(value)}
          <span className="text-faint">/{format(max)}</span>
        </span>
      </div>
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.blocked !== null}
          aria-label={action.label}
          title={action.blocked ?? `${action.label}: click`}
          className="group -my-1 block w-full py-1 disabled:cursor-not-allowed"
        >
          {meter(true)}
        </button>
      ) : (
        meter(false)
      )}
    </StatTip>
  );
}
