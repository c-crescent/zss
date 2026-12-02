import { infectionClock, type Human } from '@/sim';
import { duration } from '../../format';

/**
 * The base card's infection line: how many survivors at home are infected,
 * and when the soonest one turns ("1 bitten: 1 day left"). Nothing when no
 * one is.
 */
export function InfectedAtHome({ humans, now }: { humans: readonly Human[]; now: number }) {
  const left = humans
    .map((h) => infectionClock(h, now)?.turnsLeft)
    .filter((turns): turns is number => turns !== undefined);
  if (left.length === 0) return null;
  const soonest = Math.max(0, Math.min(...left));
  return (
    <p className="mt-1 text-xs text-infection" data-testid="infected-home">
      {left.length} bitten: {soonest === 0 ? 'turning now' : `${duration(soonest)} left`}
    </p>
  );
}
