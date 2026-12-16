import { activeVisitAt, getClock, isDepleted, type GameState, type Location } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { useMediaQuery } from '../../useMediaQuery';
import { ScrollArea } from '../ScrollArea';
import { LocationCard } from './LocationCard';
import { panelSpan } from './panelSpan';

/** A phone on its side: the board is a strip pushed sideways. */
const STRIP = '(max-height: 520px)';

/**
 * Display order (stored order is untouched): a place with a fight on first,
 * then active ones (a mission is going to, at or coming back from them), then
 * those with something left before those picked clean (empty, and nobody there
 * any more), then closest first, then by name.
 */
function sortLocations(game: GameState): Location[] {
  const active = new Set(game.missions.map((m) => m.locationId));
  const fight = (l: Location) => Number(!!activeVisitAt(game, l.id)?.mission.encounter);
  return [...game.locations].sort(
    (a, b) =>
      fight(b) - fight(a) ||
      Number(active.has(b.id)) - Number(active.has(a.id)) ||
      Number(isDepleted(a)) - Number(isDepleted(b)) ||
      a.distance - b.distance ||
      a.name.localeCompare(b.name),
  );
}

/** The board: every location as a panel of one comic page. The first, the most pressing, is the large one. */
export function LocationsPanel() {
  const game = useGameStore((s) => s.game);
  const strip = useMediaQuery(STRIP, false);
  const { week } = getClock(game.turnsElapsed);
  const places = sortLocations(game);

  return (
    <section aria-labelledby="locations-heading" className="grid h-full min-h-0">
      <h2 id="locations-heading" className="sr-only">
        Locations · Week {week}
      </h2>
      <ScrollArea axis={strip ? 'x' : 'y'} className="min-h-0">
        <div className="board-grid">
          {places.map((l, i) => (
            <LocationCard
              key={l.id}
              location={l}
              big={i === 0}
              span={{
                five: panelSpan(i, places.length, 5),
                four: panelSpan(i, places.length, 4),
                two: panelSpan(i, places.length, 2),
              }}
            />
          ))}
        </div>
      </ScrollArea>
    </section>
  );
}
