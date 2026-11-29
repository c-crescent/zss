import { getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SLOT_LABEL } from '../labels';

const TONE = {
  info: 'text-muted',
  success: 'text-success',
  warn: 'text-warn',
  danger: 'text-danger',
} as const;

/** The most recent notable events, newest first. */
export function EventLog({ limit = 10 }: { limit?: number }) {
  const log = useGameStore((s) => s.game.log);
  if (log.length === 0) return null;
  const recent = log.slice(-limit).reverse();

  return (
    <section aria-labelledby="events-heading" className="mt-4">
      <h2
        id="events-heading"
        className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase"
      >
        Recent events
      </h2>
      <ol className="space-y-1 text-xs" aria-label="Recent events">
        {recent.map((e, i) => {
          const clock = getClock(e.turn);
          return (
            <li key={`${e.turn}-${i}`} className={TONE[e.tone]}>
              <span className="mr-1.5 text-faint tabular-nums">
                D{clock.day} {SLOT_LABEL[clock.slot]}
              </span>
              {e.message}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
