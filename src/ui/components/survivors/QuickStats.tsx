import { statMax, type Human } from '@/sim';
import { barTone, type BarTone } from '../../barTone';
import { STAT_LABEL } from '../../labels';

const STATS = [
  { stat: 'health', short: 'HP' },
  { stat: 'stamina', short: 'STA' },
  { stat: 'hunger', short: 'HUN' },
  { stat: 'thirst', short: 'THI' },
] as const;

// Same colour rules as the full bars: yellow at 50% or less, red at 20% or less.
const TONE: Record<BarTone, string> = {
  ok: 'text-ink',
  warn: 'text-warn',
  danger: 'text-danger',
};

/** Health, stamina, hunger and thirst as numbers, for the condensed survivor row. */
export function QuickStats({ human }: { human: Human }) {
  return (
    <dl className="grid grid-cols-4 gap-1 text-xs" aria-label="Vital stats">
      {STATS.map(({ stat, short }) => {
        const value = human.stats[stat];
        const max = statMax(human, stat);
        return (
          <div
            key={stat}
            className="flex items-baseline gap-1 rounded bg-raised/60 px-1.5 py-0.5"
            title={`${STAT_LABEL[stat]} ${value}/${max}`}
          >
            <dt className="text-[10px] tracking-wide text-muted">{short}</dt>
            <dd
              className={`font-semibold tabular-nums ${TONE[barTone(value, max)]}`}
              aria-label={`${STAT_LABEL[stat]} ${value} of ${max}`}
            >
              {value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
