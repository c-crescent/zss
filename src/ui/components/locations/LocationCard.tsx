import {
  ITEM_CATEGORIES,
  MISSION_KIND_IDS,
  NPC_ATTITUDES,
  OCCUPATIONS,
  ZOMBIE_TIERS,
  type NpcAttitudeId,
  type ZombieTierId,
} from '@/content';
import {
  fullName,
  hasSignsOfSurvivors,
  itemCategories,
  missionProgress,
  type Location,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { AssignSlot } from './AssignSlot';

// Full class names so Tailwind can find them.
const ZOMBIE_TONE: Record<ZombieTierId, string> = {
  none: 'text-accent',
  few: 'text-ink',
  moderate: 'text-warn',
  many: 'text-warn',
  excessive: 'text-danger',
  overwhelming: 'text-danger',
};
const ATTITUDE_TONE: Record<NpcAttitudeId, string> = {
  hostile: 'text-danger',
  neutral: 'text-muted',
  friendly: 'text-accent',
};

/** A location's public details, its hidden details once scouted, and its mission slots. */
export function LocationCard({ location }: { location: Location }) {
  const game = useGameStore((s) => s.game);
  const missions = game.missions.filter((m) => m.locationId === location.id);
  const { zombies, items, npc } = location.hidden;

  return (
    <article
      className="rounded-lg border border-line bg-panel p-3"
      aria-label={location.name}
      data-testid={`location-${location.id}`}
    >
      {/* Public details */}
      <header className="flex items-baseline justify-between gap-2">
        <h3 className={`font-semibold ${location.scouted ? 'text-success' : ''}`}>
          {location.name}
          {location.scouted && <span className="font-normal"> (Scouted)</span>}
        </h3>
        <span className="shrink-0 text-xs text-muted tabular-nums">
          {duration(location.distance)} away
        </span>
      </header>
      <ul className="mt-2 flex flex-wrap gap-1" aria-label="Resources">
        {itemCategories(location).map((c) => (
          <li key={c} className="rounded bg-raised px-1.5 py-0.5 text-xs text-muted">
            {ITEM_CATEGORIES[c].name}
          </li>
        ))}
      </ul>
      {/* Only known once scouted, like the rest of the hidden details. */}
      {location.scouted && hasSignsOfSurvivors(location) && (
        <p className="mt-1.5 text-xs text-accent">Signs of other survivors</p>
      )}

      {/* Hidden details */}
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Zombies</dt>
          <dd className={location.scouted ? ZOMBIE_TONE[zombies] : 'text-faint'}>
            {location.scouted ? ZOMBIE_TIERS[zombies].name : 'Unknown'}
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
                    {fullName(npc.human)}{' '}
                    <span className={ATTITUDE_TONE[npc.attitude]}>
                      ({NPC_ATTITUDES[npc.attitude].name})
                    </span>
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
            {m.kind === 'scout' ? 'Scouting' : 'Mission'}: {names} · back in{' '}
            {duration(progress.turnsLeft)}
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
