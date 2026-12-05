import { canFillNeed, carriedWeight, encumbranceCapacity, statMax, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { barTone, loadTone, type BarTone } from '../../barTone';
import { STAT_LABEL } from '../../labels';
import { formatKg, whole } from '../../format';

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

// The load bar fills as things get worse (yellow from 80% full, red once over capacity).
const LOAD_FILL: Record<BarTone, string> = {
  ok: 'bg-accent',
  warn: 'bg-warn',
  danger: 'bg-danger',
};

const FILL_LABEL = {
  health: 'Heal until full',
  hunger: 'Eat until full',
  thirst: 'Drink until full',
} as const;

/**
 * Health, stamina, hunger and thirst as numbers, with a thin encumbrance bar
 * under them, for the condensed survivor row. Health, hunger and thirst are buttons: use medicine, eat or drink until full. The card puts
 * this over its own button with clicks off, so these turn clicks back on.
 */
export function QuickStats({ human }: { human: Human }) {
  const game = useGameStore((s) => s.game);
  const fillNeed = useGameStore((s) => s.fillNeed);
  const load = carriedWeight(human);
  const capacity = encumbranceCapacity(human);
  const loadPct = capacity > 0 ? Math.min(100, Math.max(0, (load / capacity) * 100)) : 0;
  const loadToneNow = loadTone(load, capacity);
  return (
    <div className="space-y-1">
      <dl className="grid grid-cols-4 gap-1 text-xs" aria-label="Vital stats">
        {STATS.map(({ stat, short }) => {
          const value = whole(human.stats[stat]);
          const max = statMax(human, stat);
          const fillable = stat === 'health' || stat === 'hunger' || stat === 'thirst';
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
      <div
        className="flex items-center gap-1.5 text-[10px]"
        title={`${STAT_LABEL.encumbrance} ${formatKg(load)}/${formatKg(capacity)}`}
      >
        <span className="tracking-wide text-muted">LOAD</span>
        <div
          className="h-1.5 flex-1 rounded-full bg-raised"
          role="meter"
          aria-label={STAT_LABEL.encumbrance}
          aria-valuenow={load}
          aria-valuemin={0}
          aria-valuemax={capacity}
          data-tone={loadToneNow}
        >
          <div
            className={`h-full rounded-full ${LOAD_FILL[loadToneNow]}`}
            style={{ width: `${loadPct}%` }}
          />
        </div>
        <span className={`tabular-nums ${TONE[loadToneNow]}`}>
          {formatKg(load)}/{formatKg(capacity)}
        </span>
      </div>
    </div>
  );
}
