import { useState } from 'react';
import { getClock, summarizeRun } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { facilityText, summaryText } from './summaryText';

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-line bg-raised/40 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** How the run went: headline numbers, how everyone died, the base's facilities, and a copy button. */
export function RunSummary() {
  const game = useGameStore((s) => s.game);
  const [copied, setCopied] = useState(false);
  const s = summarizeRun(game);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(s));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); the summary is still shown.
    }
  };

  return (
    <section aria-label="Run summary" className="mb-5">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Reached" value={`Day ${s.clock.day}`} />
        <Tile label="Time survived" value={duration(s.turns)} />
        <Tile label="Survivors lost" value={String(s.survivorsLost)} />
        <Tile label="Facilities built" value={String(s.facilities.length)} />
      </dl>

      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <h3 className="mb-1 text-sm font-semibold tracking-wide text-muted uppercase">
            How they fell
          </h3>
          {s.causes.length === 0 ? (
            <p className="text-faint">No one fell.</p>
          ) : (
            <ul aria-label="Causes of death" className="space-y-0.5">
              {s.causes.map((c) => (
                <li key={c.cause}>
                  <span className="tabular-nums">{c.count}×</span> {c.cause}
                </li>
              ))}
            </ul>
          )}
          {s.firstToFall && (
            <p className="mt-2 text-xs text-muted">
              First to fall: <span className="text-ink">{s.firstToFall.name}</span> (Day{' '}
              {getClock(s.firstToFall.turn).day}). Last:{' '}
              <span className="text-ink">{s.lastToFall?.name}</span>.
            </p>
          )}
          {s.longestLived && (
            <p className="text-xs text-muted">
              Longest-lived: <span className="text-ink">{s.longestLived.name}</span> (
              {duration(s.longestLived.survivedTurns)})
            </p>
          )}
          {s.deadliestPlace && s.survivorsLost > 1 && (
            <p className="text-xs text-muted">
              Deadliest place: <span className="text-ink">{s.deadliestPlace.place}</span> (
              {s.deadliestPlace.count})
            </p>
          )}
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold tracking-wide text-muted uppercase">
            {s.baseName}
          </h3>
          {s.facilities.length === 0 ? (
            <p className="text-faint">Nothing was built.</p>
          ) : (
            <ul aria-label="Facilities built" className="space-y-0.5">
              {s.facilities.map((f) => (
                <li key={f.id}>{facilityText(f)}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void copy()}
        className="mt-3 rounded border border-line px-3 py-1 text-xs text-muted hover:bg-raised hover:text-ink"
      >
        {copied ? 'Copied!' : 'Copy summary'}
      </button>
    </section>
  );
}
