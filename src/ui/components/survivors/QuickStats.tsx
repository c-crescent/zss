import { canFillNeed, statMax, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon, type IconName } from '../../art/Icon';
import { barTone, type BarTone } from '../../barTone';
import { whole } from '../../format';
import { FILL_LABEL, STAT_LABEL } from '../../labels';
import { ButtonTip } from '../ButtonTip';

const STATS = [
  { stat: 'health', icon: 'heart' },
  { stat: 'stamina', icon: 'stamina' },
  { stat: 'hunger', icon: 'food' },
  { stat: 'thirst', icon: 'water' },
] as const satisfies { stat: string; icon: IconName }[];

// Same colour rules as the full bars: yellow at 50% or less, red at 20% or less.
const TONE: Record<BarTone, string> = {
  ok: 'text-ink',
  warn: 'text-warn',
  danger: 'text-danger',
};
const WORSE: Record<BarTone, number> = { ok: 0, warn: 1, danger: 2 };

/**
 * Health, stamina, hunger and thirst as an icon and a number each. Health,
 * hunger and thirst are buttons: use medicine, eat or drink until full. The
 * card puts this over its own button with clicks off, so these turn clicks
 * back on. Where there's only room for one number (`single`, on a phone) it's
 * the one in the worst shape, health if they're level, and not a button.
 */
export function QuickStats({ human, single = false }: { human: Human; single?: boolean }) {
  const game = useGameStore((s) => s.game);
  const fillNeed = useGameStore((s) => s.fillNeed);
  const stats = STATS.map(({ stat, icon }) => {
    const value = whole(human.stats[stat]);
    const max = statMax(human, stat);
    return { stat, icon, value, max, tone: barTone(value, max) };
  });
  const worst = stats.reduce((a, b) => (WORSE[b.tone] > WORSE[a.tone] ? b : a));
  return (
    <dl
      className={`flex text-sm leading-none font-extrabold tabular-nums ${single ? '' : '-ml-0.5 justify-between'}`}
      aria-label="Vital stats"
    >
      {(single ? [worst] : stats).map(({ stat, icon, value, max, tone }) => {
        const cell = (
          <div
            key={stat}
            className={`flex items-center ${single ? 'gap-1' : 'gap-0.5 px-0.5 py-1.5'}`}
            title={`${STAT_LABEL[stat]} ${value}/${max}`}
          >
            <dt className={tone === 'ok' ? 'text-muted' : TONE[tone]}>
              <Icon name={icon} className="h-4 w-4" />
              <span className="sr-only">{STAT_LABEL[stat]}</span>
            </dt>
            <dd className={TONE[tone]} aria-label={`${STAT_LABEL[stat]} ${value} of ${max}`}>
              {value}
            </dd>
          </div>
        );
        if (single || stat === 'stamina') return cell;
        const blocked = canFillNeed(game, human.id, stat);
        return (
          <ButtonTip
            key={stat}
            content={blocked ?? FILL_LABEL[stat]}
            disabled={blocked !== null}
            className="pointer-events-auto inline-flex"
          >
            <button
              type="button"
              aria-label={FILL_LABEL[stat]}
              disabled={blocked !== null}
              onClick={() => fillNeed(human.id, stat)}
              className="enabled:hover:bg-hover"
            >
              {cell}
            </button>
          </ButtonTip>
        );
      })}
    </dl>
  );
}
