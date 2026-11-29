import { getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';

/** Survivors who have died this run. */
export function FallenList() {
  const fallen = useGameStore((s) => s.game.fallen);
  if (fallen.length === 0) return null;

  return (
    <section aria-labelledby="fallen-heading" className="mt-4">
      <h2
        id="fallen-heading"
        className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase"
      >
        Fallen ({fallen.length})
      </h2>
      <ul className="space-y-1" aria-label="Fallen survivors">
        {fallen.map((f, i) => (
          <li key={`${f.name}-${i}`} className="rounded border border-line px-3 py-1.5 text-sm">
            <span className="font-medium text-faint line-through">{f.name}</span>
            <span className="block text-xs text-muted">
              {f.cause} · {f.place} · Day {getClock(f.turn).day}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
