import { OCCUPATIONS } from '@/content';
import {
  fullName,
  hasSignsOfSurvivors,
  shownCategories,
  traitsOf,
  type GameState,
  type Location,
} from '@/sim';
import { ITEM_CATEGORIES } from '@/content';
import { duration } from '../../format';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { ZombieDensity } from '../locations/ZombieDensity';
import { NpcAttitudeTag } from '../NpcAttitudeTag';
import { PopupPanel } from '../PopupPanel';

interface LocationOverviewProps {
  location: Location;
  game: GameState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TONE = {
  info: 'text-muted',
  success: 'text-success',
  warn: 'text-warn',
  danger: 'text-danger',
} as const;

/**
 * The pop-up for a location nobody is visiting: what's known about it (the
 * hidden details only once scouted) and what happened there. Taking items
 * happens in `LocationPanel`, once a group is on site.
 */
export function LocationOverview({ location, game, open, onOpenChange }: LocationOverviewProps) {
  const categories = shownCategories(location);
  const { zombies, items, npc } = location.hidden;
  const events = game.log
    .filter((e) => e.locationId === location.id)
    .slice(-8)
    .reverse();

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      title={location.name}
      subtitle={
        <span className="flex flex-wrap gap-x-4">
          <span>{duration(location.distance)} away</span>
          <span>
            Zombie density:{' '}
            {location.scouted ? (
              <>
                <ZombieDensity zombies={zombies} /> <HordeTraitChips traits={traitsOf(location)} />
              </>
            ) : (
              'Unknown'
            )}
          </span>
        </span>
      }
    >
      <div className="space-y-4">
        <section aria-label="Resources">
          <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">Resources</h3>
          <ul className="flex flex-wrap gap-1">
            {categories ? (
              categories.map((c) => (
                <li key={c} className="rounded bg-raised px-1.5 py-0.5 text-xs text-muted">
                  {ITEM_CATEGORIES[c].name}
                </li>
              ))
            ) : (
              <li className="rounded bg-raised px-1.5 py-0.5 text-xs text-faint">Unknown</li>
            )}
          </ul>
        </section>

        {location.scouted ? (
          <div className="grid gap-4 md:grid-cols-2">
            <section aria-label="Items here">
              <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">Items here</h3>
              {items.length === 0 ? (
                <p className="text-sm text-faint">Nothing left.</p>
              ) : (
                <ul className="space-y-1" aria-label="Items found">
                  {sortInventory(items).map(({ stack, index }) => (
                    <ItemRow key={stackKey(stack, index)} stack={stack} />
                  ))}
                </ul>
              )}
            </section>
            <section aria-label="Survivors here">
              <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">Survivors</h3>
              {npc ? (
                <p className="text-sm">
                  {fullName(npc.human)} <NpcAttitudeTag attitude={npc.attitude} parens />
                  <span className="block text-xs text-muted">
                    {npc.human.info.age} · {OCCUPATIONS[npc.human.info.occupation].name}
                  </span>
                </p>
              ) : (
                <p className="text-sm text-faint">None</p>
              )}
              {hasSignsOfSurvivors(location) && (
                <p className="mt-1 text-xs text-accent">Signs of other survivors</p>
              )}
            </section>
          </div>
        ) : (
          <p className="text-sm text-faint">Scout to reveal items and survivors.</p>
        )}

        {events.length > 0 && (
          <section aria-label="What happened here">
            <h3 className="mb-1 text-xs tracking-wide text-muted uppercase">What happened here</h3>
            <ul className="space-y-0.5 text-sm">
              {events.map((e, i) => (
                <li key={`${e.turn}-${i}`} className={TONE[e.tone]}>
                  {e.message}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PopupPanel>
  );
}
