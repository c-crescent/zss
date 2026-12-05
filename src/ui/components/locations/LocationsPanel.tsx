import { getClock, isDepleted, type Location } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { BaseCard } from './BaseCard';
import { LocationCard } from './LocationCard';

/**
 * Display order (stored order is untouched): active locations first (a
 * mission is going to, at or coming back from them), then those with
 * something left before those picked clean (empty, and nobody there any more),
 * then closest first, then by name.
 */
function sortLocations(locations: readonly Location[], active: ReadonlySet<string>): Location[] {
  return [...locations].sort(
    (a, b) =>
      Number(active.has(b.id)) - Number(active.has(a.id)) ||
      Number(isDepleted(a)) - Number(isDepleted(b)) ||
      a.distance - b.distance ||
      a.name.localeCompare(b.name),
  );
}

/**
 * The main game area: the base on top (permanent, always there), then the
 * locations, each replaced on its own timer (see refreshLocations).
 */
export function LocationsPanel() {
  const game = useGameStore((s) => s.game);
  const { week } = getClock(game.turnsElapsed);
  const active = new Set(game.missions.map((m) => m.locationId));

  return (
    // Wide screens: the base card and the title stay put; only the list under the title scrolls.
    <div className="space-y-5 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:gap-5 lg:space-y-0">
      <section aria-labelledby="base-heading" className="space-y-3 lg:shrink-0">
        <h2 id="base-heading" className="text-sm font-semibold tracking-wide text-muted uppercase">
          Base
        </h2>
        <BaseCard />
      </section>
      <section
        aria-labelledby="locations-heading"
        className="space-y-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-3 lg:space-y-0"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 lg:shrink-0">
          <h2
            id="locations-heading"
            className="text-sm font-semibold tracking-wide text-muted uppercase"
          >
            Locations · Week {week}
          </h2>
          <p className="text-xs text-faint">
            A location nobody goes to is replaced after a while, an empty one once the group is
            home. Click + on a location to send a survivor.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:content-start lg:overflow-y-auto lg:pr-1 2xl:grid-cols-3">
          {sortLocations(game.locations, active).map((l) => (
            <LocationCard key={l.id} location={l} />
          ))}
        </div>
      </section>
    </div>
  );
}
