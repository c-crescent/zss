import { useGameStore } from '@/store/gameStore';
import { EventLog } from '../EventLog';
import { FallenList } from './FallenList';
import { SurvivorCard } from './SurvivorCard';

/** The side list of survivors: condensed rows that expand into full cards. */
export function SurvivorRoster() {
  const humans = useGameStore((s) => s.game.humans);

  return (
    <section aria-labelledby="survivors-heading">
      <h2
        id="survivors-heading"
        className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase"
      >
        Survivors ({humans.length})
      </h2>
      <ul className="space-y-2">
        {humans.map((h) => (
          <li key={h.id}>
            <SurvivorCard human={h} />
          </li>
        ))}
      </ul>
      <FallenList />
      <EventLog />
    </section>
  );
}
