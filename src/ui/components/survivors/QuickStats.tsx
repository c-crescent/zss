import { canFillNeed, statMax, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { barTone, type BarTone } from '../../barTone';
import { STAT_LABEL } from '../../labels';
import { whole } from '../../format';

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

const FILL_LABEL = { hunger: 'Eat until full', thirst: 'Drink until full' } as const;

/**
 * Health, stamina, hunger and thirst as numbers, for the condensed survivor
 * row. Hunger and thirst are buttons: eat or drink until full. The card puts
 * this over its own button with clicks off, so these turn clicks back on.
 */
export function QuickStats({ human }: { human: Human }) {
  const game = useGameStore((s) => s.game);
  const fillNeed = useGameStore((s) => s.fillNeed);
  return (
    <dl className="grid grid-cols-4 gap-1 text-xs" aria-label="Vital stats">
      {STATS.map(({ stat, short }) => {
        const value = whole(human.stats[stat]);
        const max = statMax(human, stat);
        const fillable = stat === 'hunger' || stat === 'thirst';
        const blocked = fillable ? canFillNeed(game, human.id, stat) : null;
        const cell = (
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
        if (!fillable) return cell;
        return (
          <button
            key={stat}
            type="button"
            aria-label={FILL_LABEL[stat]}
            title={blocked ?? `${FILL_LABEL[stat]}: click`}
            disabled={blocked !== null}
            onClick={() => fillNeed(human.id, stat)}
            className="pointer-events-auto rounded text-left enabled:hover:ring-1 enabled:hover:ring-accent"
          >
            {cell}
          </button>
        );
      })}
    </dl>
  );
}
