import { useState, type CSSProperties } from 'react';
import { ITEM_CATEGORIES, ZOMBIE_TIERS } from '@/content';
import {
  activeVisitAt,
  hasSignsOfSurvivors,
  isDepleted,
  isSpecial,
  missionProgress,
  shownCategories,
  turnsUntilRefresh,
  type Location,
  type Mission,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { PlaceArt } from '../../art/PlaceArt';
import { duration } from '../../format';
import { LocationOverview } from '../visit/LocationOverview';
import { LocationPanel } from '../visit/LocationPanel';
import { AssignAct } from './AssignAct';
import { AssignedList } from './AssignedList';
import { useAssignment } from './useAssignment';

/**
 * The panel's frame: bone, except red (see .is-alert) while a horde is loose,
 * amber while a group is out there, violet for a special location and dull
 * once nothing is left.
 */
const BORDER = {
  plain: 'border-accent',
  empty: 'border-line',
  away: 'border-home',
  alert: 'is-alert',
  special: 'border-special',
} as const;

/** A location says it's about to be replaced from this many turns left (a day). */
const SOON = 4;

/** "Lane, Noor: arrive in 6 hours". */
function tripText(mission: Mission, names: string, distance: number, now: number): string {
  const p = missionProgress(mission, distance, now);
  const what = mission.kind === 'scout' ? 'Scouting' : 'Visiting';
  if (p.phase === 'outbound') {
    return `${what}: ${names}, arrives in ${duration(p.turnsLeftInPhase ?? 0)}`;
  }
  if (p.turnsLeft !== null) return `${what}: ${names}, back in ${duration(p.turnsLeft)}`;
  if (!mission.encounter) return `${what}: ${names}, on site`;
  return `${names}: fighting ${mission.encounter.hostile ? 'a hostile survivor' : 'a horde'}`;
}

/**
 * A location on the board: a panel of the comic showing what is known about
 * it, one line about what matters now, and Scout and Visit along its foot.
 * Click it for its sheet, with everything else.
 */
export function LocationCard({
  location,
  big = false,
  span,
}: {
  location: Location;
  /** The large panel, for the place that needs looking at most. */
  big?: boolean;
  /** How many columns it takes when the board has five, four or two. */
  span?: { five: number; four: number; two: number };
}) {
  const game = useGameStore((s) => s.game);
  const [open, setOpen] = useState(false);
  const scout = useAssignment(location, 'scout');
  const visiting = useAssignment(location, 'visit');
  const missions = game.missions.filter((m) => m.locationId === location.id);
  const visit = activeVisitAt(game, location.id);
  const encounter = visit?.mission.encounter;
  const empty = location.scouted && isDepleted(location);
  const refreshIn = turnsUntilRefresh(game, location);
  const categories = shownCategories(location);
  const special = isSpecial(location);
  const set = scout.assigned.length + visiting.assigned.length > 0;

  const border = encounter
    ? 'alert'
    : missions.length > 0
      ? 'away'
      : special
        ? 'special'
        : empty
          ? 'empty'
          : 'plain';
  const names = (m: Mission) =>
    m.humanIds
      .map((id) => game.humans.find((h) => h.id === id)?.info.firstName)
      .filter(Boolean)
      .join(', ');

  const style: Record<`--${string}`, number> = span
    ? { '--span-5': span.five, '--span-4': span.four, '--span-2': span.two }
    : {};

  return (
    <article
      className={`place ${big ? 'is-big' : ''} ${set ? 'is-set' : ''} ${BORDER[border]}`}
      style={style as CSSProperties}
      aria-label={location.name}
      data-testid={`location-${location.id}`}
      // Click anywhere on it to open its sheet (the visit while a group is there, else
      // what's known). Clicks on the controls inside are theirs. Enter opens it from
      // the keyboard.
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) setOpen(true);
      }}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        // React events bubble through portals (menus, dialogs opened from inside the card): only real clicks on the card count.
        if (!e.currentTarget.contains(target)) return;
        if (target.closest('button, a, input, [data-radix-popper-content-wrapper]')) return;
        setOpen(true);
      }}
    >
      <PlaceArt
        type={location.type}
        zombies={location.scouted ? location.hidden.zombies : null}
        alerted={!!encounter}
        big={big}
        seed={location.id}
      />
      {encounter && (
        <span aria-hidden className={`roar ${big ? '' : 'text-4xl'}`}>
          {encounter.hostile ? 'BLAM' : 'RRRGH'}
        </span>
      )}

      <header className="place-caption caption">
        <h3>{location.name}</h3>
        <p>
          {duration(location.distance)} away
          {refreshIn !== null && refreshIn <= SOON && (
            <span data-testid="refresh-countdown">
              {refreshIn === 0 ? ', gone next turn' : `, gone in ${duration(refreshIn)}`}
            </span>
          )}
        </p>
      </header>

      <div className="place-foot">
        {encounter ? (
          <p className="place-say is-hot" role="alert">
            {encounter.hostile ? 'Under attack!' : 'Horde alerted!'}
          </p>
        ) : missions.length > 0 ? (
          missions.map((m) => (
            <p key={m.id} className="place-say text-warn">
              {tripText(m, names(m), location.distance, game.turnsElapsed)}
            </p>
          ))
        ) : location.scouted ? (
          <p className={`place-say ${empty ? 'text-muted' : ''}`}>
            {empty
              ? 'Nothing left'
              : `Zombies: ${ZOMBIE_TIERS[location.hidden.zombies].name.toLowerCase()}`}
            {hasSignsOfSurvivors(location) && (
              <span className="block text-warn">Signs of other survivors</span>
            )}
          </p>
        ) : categories ? (
          <ul className="place-say text-muted" aria-label="Resources">
            {categories.map((c, i) => (
              <li key={c} className="inline">
                {ITEM_CATEGORIES[c].name}
                {i < categories.length - 1 && ', '}
              </li>
            ))}
          </ul>
        ) : (
          // A special location keeps what it holds to itself until scouted.
          <p className="place-say text-special">Nobody knows what’s inside</p>
        )}
        {[scout, visiting].map(
          (slot) =>
            slot.assigned.length > 0 && (
              <div key={slot.def.name} className="mx-2 mb-2">
                <AssignedList assignment={slot} />
              </div>
            ),
        )}
        {encounter ? (
          <button
            type="button"
            className="act w-full border-t-3 border-accent"
            onClick={() => setOpen(true)}
          >
            <b>Fight or flee</b>
            <small>Choose before you end the turn</small>
          </button>
        ) : (
          <div className="place-acts">
            <AssignAct location={location} kind="scout" assignment={scout} />
            <AssignAct location={location} kind="visit" assignment={visiting} />
          </div>
        )}
      </div>

      {visit ? (
        <LocationPanel visit={visit} open={open} onOpenChange={setOpen} />
      ) : (
        <LocationOverview location={location} game={game} open={open} onOpenChange={setOpen} />
      )}
    </article>
  );
}
