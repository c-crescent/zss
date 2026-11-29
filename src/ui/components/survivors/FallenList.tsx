import { getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';

/** Survivors who have died this run (the roster's Fallen tab). */
export function FallenList() {
  const fallen = useGameStore((s) => s.game.fallen);
  if (fallen.length === 0) return <p className="text-sm text-faint">No one has fallen yet.</p>;

  return (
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
  );
}
