import { useState } from 'react';
import { ITEM_CATEGORIES, MISSION_KIND_IDS, OCCUPATIONS } from '@/content';
import {
  activeVisitAt,
  fullName,
  hasSignsOfSurvivors,
  isDepleted,
  isSpecial,
  shownCategories,
  traitsOf,
  missionProgress,
  turnsUntilRefresh,
  type Location,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { NpcAttitudeTag } from '../NpcAttitudeTag';
import { LocationOverview } from '../visit/LocationOverview';
import { LocationPanel } from '../visit/LocationPanel';
import { AssignSlot } from './AssignSlot';
import { HordeTraitChips } from './HordeTraitChips';
import { ZombieDensity } from './ZombieDensity';

// Full class names so Tailwind can find them.
/**
 * Card border: matches the heading's label, except violet for a special
 * location, blue while a group is visiting, red while a horde is alerted.
 */
const BORDER = {
  unscouted: 'border-line',
  scouted: 'border-success',
  empty: 'border-warn',
  visiting: 'border-accent',
  // A horde is alerted here.
  alert: 'border-blood shadow-[0_0_14px] shadow-blood/40',
  // A special location (a big cache), before and after scouting.
  special: 'border-special',
} as const;
const HEADING_TONE = { unscouted: '', scouted: 'text-success', empty: 'text-warn' } as const;

/** A location's public details, its hidden details once scouted, and its mission slots. */
export function LocationCard({ location }: { location: Location }) {
  const game = useGameStore((s) => s.game);
  const missions = game.missions.filter((m) => m.locationId === location.id);
  const { zombies, items, npc } = location.hidden;
  const visit = activeVisitAt(game, location.id);
  const status = !location.scouted ? 'unscouted' : isDepleted(location) ? 'empty' : 'scouted';
  const refreshIn = turnsUntilRefresh(game, location);
  const [panelOpen, setPanelOpen] = useState(false);
  const border = visit?.mission.encounter
    ? 'alert'
    : missions.some((m) => m.kind === 'visit')
      ? 'visiting'
      : isSpecial(location)
        ? 'special'
        : status;
  const categories = shownCategories(location);

  return (
    <article
      className={`worn relative rounded-lg border bg-panel p-3 ${BORDER[border]} cursor-pointer hover:bg-raised/40`}
      aria-label={location.name}
      data-testid={`location-${location.id}`}
      // Like a survivor card: click anywhere on it to open its pop-up (the visit panel
      // while a group is there, else an overview). Clicks on the controls inside
      // (buttons, tooltips) are theirs. Enter opens it from the keyboard.
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) setPanelOpen(true);
      }}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        // React events bubble through portals (menus, dialogs opened from inside the card): only real clicks on the card count.
        if (!e.currentTarget.contains(target)) return;
        if (target.closest('button, a, input, [data-radix-popper-content-wrapper]')) return;
        setPanelOpen(true);
      }}
    >
      {/* Public details */}
      <header className="flex items-baseline justify-between gap-2">
        {/* Scouted: green "(Scouted)", or yellow "(Empty)" once nothing is left. Only
            known once scouted, so an unscouted location never shows either. */}
        <h3 className={`font-semibold ${HEADING_TONE[status]}`}>
          {location.name}
          {status !== 'unscouted' && (
            <span className="font-normal"> ({status === 'empty' ? 'Empty' : 'Scouted'})</span>
          )}
        </h3>
        <span className="shrink-0 text-xs text-muted tabular-nums">
          {duration(location.distance)} away
        </span>
      </header>
      {/* Its own timer: paused while a mission is going there, there or coming back. */}
      {refreshIn !== null && (
        <p className="text-xs text-faint" data-testid="refresh-countdown">
          {refreshIn === 0
            ? 'Gone at the next turn'
            : `Gone in ${duration(refreshIn)} if nobody goes`}
        </p>
      )}
      {/* The alert stays as a message (no button: the whole card opens the pop-up). */}
      {visit?.mission.encounter && (
        <p className="mt-2 text-sm font-medium text-danger" role="alert">
          {visit.mission.encounter.hostile ? 'Under attack!' : 'Horde alerted!'}
        </p>
      )}
      {visit ? (
        <LocationPanel visit={visit} open={panelOpen} onOpenChange={setPanelOpen} />
      ) : (
        <LocationOverview
          location={location}
          game={game}
          open={panelOpen}
          onOpenChange={setPanelOpen}
        />
      )}
      <ul className="mt-2 flex flex-wrap gap-1" aria-label="Resources">
        {categories ? (
          categories.map((c) => (
            <li key={c} className="rounded bg-raised px-1.5 py-0.5 text-xs text-muted">
              {ITEM_CATEGORIES[c].name}
            </li>
          ))
        ) : (
          // A special location keeps what it holds to itself until scouted.
          <li className="rounded bg-raised px-1.5 py-0.5 text-xs text-faint">Unknown</li>
        )}
      </ul>
      {/* Only known once scouted, like the rest of the hidden details. */}
      {location.scouted && hasSignsOfSurvivors(location) && (
        <p className="mt-1.5 text-xs text-accent">Signs of other survivors</p>
      )}

      {/* Hidden details */}
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Zombie density</dt>
          <dd className={location.scouted ? '' : 'text-faint'}>
            {location.scouted ? (
              <>
                <ZombieDensity zombies={zombies} /> <HordeTraitChips traits={traitsOf(location)} />
              </>
            ) : (
              'Unknown'
            )}
          </dd>
        </div>
        {location.scouted ? (
          <>
            <div>
              <dt className="text-muted">Items</dt>
              <dd data-scroll className="mt-0.5 max-h-28 overflow-y-auto pr-1">
                <ul className="space-y-0.5" aria-label="Items found">
                  {sortInventory(items).map(({ stack, index: i }) => (
                    <ItemRow key={stackKey(stack, i)} stack={stack} compact />
                  ))}
                </ul>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Survivors</dt>
              <dd className="text-right">
                {npc ? (
                  <>
                    {fullName(npc.human)} <NpcAttitudeTag attitude={npc.attitude} parens />
                    <div className="text-xs text-muted">
                      {npc.human.info.age} · {OCCUPATIONS[npc.human.info.occupation].name}
                    </div>
                  </>
                ) : (
                  <span className="text-faint">None</span>
                )}
              </dd>
            </div>
          </>
        ) : (
          <p className="text-xs text-faint">Scout to reveal items and survivors.</p>
        )}
      </dl>

      {/* Missions under way */}
      {missions.map((m) => {
        const progress = missionProgress(m, location.distance, game.turnsElapsed);
        const names = m.humanIds
          .map((id) => game.humans.find((h) => h.id === id)?.info.firstName)
          .filter(Boolean)
          .join(', ');
        return (
          <p key={m.id} className="mt-2 text-xs text-accent">
            {m.kind === 'scout' ? 'Scouting' : 'Visiting'}: {names} ·{' '}
            {progress.phase === 'outbound'
              ? `arrives in ${duration(progress.turnsLeftInPhase ?? 0)}`
              : progress.turnsLeft === null
                ? m.encounter
                  ? m.encounter.hostile
                    ? 'fighting a hostile survivor!'
                    : 'fighting a horde!'
                  : 'on site'
                : `back in ${duration(progress.turnsLeft)}`}
          </p>
        );
      })}

      {/* Mission slots */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {MISSION_KIND_IDS.map((kind) => (
          <AssignSlot key={kind} location={location} kind={kind} />
        ))}
      </div>
    </article>
  );
}
