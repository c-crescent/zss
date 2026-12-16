import { getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';

/** Survivors who have died this run: who, how, where and when. */
export function FallenList() {
  const fallen = useGameStore((s) => s.game.fallen);
  if (fallen.length === 0) return <p className="py-3 text-faint">No one has fallen yet.</p>;

  return (
    <ul className="rows" aria-label="Fallen survivors">
      {fallen.map((f, i) => (
        <li key={`${f.name}-${i}`} className="flex items-center gap-3">
          <Icon name="grave" className="h-6 w-6 text-faint" />
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">{f.name}</span>
            <span className="block text-sm text-muted">
              {f.cause} · {f.place} · Day {getClock(f.turn).day}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
