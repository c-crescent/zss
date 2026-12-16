import { getClock, summarizeRun } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { SheetSection } from '../PopupPanel';
import { facilityText } from './summaryText';

/** How the run went: how everyone died, who fell first and lasted longest, and the base's facilities. */
export function RunSummary() {
  const game = useGameStore((s) => s.game);
  const s = summarizeRun(game);

  return (
    <section
      aria-label="Run summary"
      className="mt-6 grid gap-x-8 gap-y-5 min-[1000px]:grid-cols-2"
    >
      <SheetSection title="Their fates">
        {s.causes.length === 0 ? (
          <p className="text-muted">No one fell.</p>
        ) : (
          <ul aria-label="Fates" className="space-y-0.5">
            {s.causes.map((c) => (
              <li key={c.cause}>
                <span className="font-extrabold tabular-nums">{c.count}×</span> {c.cause}
              </li>
            ))}
          </ul>
        )}
        {s.firstToFall && (
          <p className="mt-2 text-muted">
            First to fall: <span className="text-ink">{s.firstToFall.name}</span> (Day{' '}
            {getClock(s.firstToFall.turn).day}). Last:{' '}
            <span className="text-ink">{s.lastToFall?.name}</span>.
          </p>
        )}
        {s.longestLived && (
          <p className="text-muted">
            Longest-lived: <span className="text-ink">{s.longestLived.name}</span> (
            {duration(s.longestLived.survivedTurns)})
          </p>
        )}
        {s.deadliestPlace && s.survivorsLost > 1 && (
          <p className="text-muted">
            Deadliest place: <span className="text-ink">{s.deadliestPlace.place}</span> (
            {s.deadliestPlace.count})
          </p>
        )}
      </SheetSection>
      <SheetSection title={s.baseName} className="mt-0!">
        {s.facilities.length === 0 ? (
          <p className="text-muted">Nothing was built.</p>
        ) : (
          <ul aria-label="Facilities built" className="space-y-0.5">
            {s.facilities.map((f) => (
              <li key={f.id}>{facilityText(f)}</li>
            ))}
          </ul>
        )}
      </SheetSection>
    </section>
  );
}
