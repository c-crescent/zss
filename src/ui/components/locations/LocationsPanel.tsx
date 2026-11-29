import { DAYS_PER_WEEK, getClock } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { BaseCard } from './BaseCard';
import { LocationCard } from './LocationCard';

/** The main game area: the base plus this week's locations. */
export function LocationsPanel() {
  const game = useGameStore((s) => s.game);
  const { week, dayOfWeek } = getClock(game.turnsElapsed);
  const daysLeft = DAYS_PER_WEEK - dayOfWeek + 1;

  return (
    <section aria-labelledby="locations-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="locations-heading"
          className="text-sm font-semibold tracking-wide text-muted uppercase"
        >
          Locations · Week {week}
        </h2>
        <p className="text-xs text-faint" data-testid="reroll-countdown">
          New locations {daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`}. Click + on a location
          to send a survivor.
        </p>
      </div>
      <BaseCard />
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {game.locations.map((l) => (
          <LocationCard key={l.id} location={l} />
        ))}
      </div>
    </section>
  );
}
