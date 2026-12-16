import { ITEM_CATEGORIES, OCCUPATIONS } from '@/content';
import {
  fullName,
  hasSignsOfSurvivors,
  isSpecial,
  shownCategories,
  traitsOf,
  turnsUntilRefresh,
  type GameState,
  type Location,
} from '@/sim';
import { PlaceArt } from '../../art/PlaceArt';
import { duration } from '../../format';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { ItemRow } from '../items/ItemRow';
import { AssignSlot } from '../locations/AssignSlot';
import { HordeTraitChips } from '../locations/HordeTraitChips';
import { ZombieDensity } from '../locations/ZombieDensity';
import { NpcAttitudeTag } from '../NpcAttitudeTag';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { WhatHappened } from './WhatHappened';

interface LocationOverviewProps {
  location: Location;
  game: GameState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The sheet of a location nobody is visiting: what's known about it (the
 * hidden details only once scouted), what happened there, and sending
 * someone. Taking items happens in `LocationPanel`, once a group is on site.
 */
export function LocationOverview({ location, game, open, onOpenChange }: LocationOverviewProps) {
  const categories = shownCategories(location);
  const { zombies, items, npc } = location.hidden;
  const { scouted } = location;
  const refreshIn = turnsUntilRefresh(game, location);
  const dangerous = scouted && (zombies === 'excessive' || zombies === 'overwhelming');

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      art={
        <PlaceArt type={location.type} zombies={scouted ? zombies : null} big seed={location.id} />
      }
      title={location.name}
      subtitle={`${duration(location.distance)} away`}
      shout={
        !scouted
          ? 'Not scouted yet'
          : items.length === 0
            ? 'Nothing left'
            : hasSignsOfSurvivors(location)
              ? 'Someone is here'
              : undefined
      }
      shoutTone={dangerous ? 'hot' : 'plain'}
      facts={[
        {
          label: 'Zombie density',
          value: scouted ? <ZombieDensity zombies={zombies} /> : 'Unknown',
        },
        {
          label: isSpecial(location) ? 'Special location' : 'Replaced',
          value:
            refreshIn === null
              ? 'Stays for now'
              : refreshIn === 0
                ? 'Next turn'
                : `In ${duration(refreshIn)}`,
        },
      ]}
      footer={
        <div className="flex w-full flex-wrap gap-x-8 gap-y-3">
          <AssignSlot location={location} kind="scout" />
          <AssignSlot location={location} kind="visit" />
        </div>
      }
    >
      <SheetSection title="Resources">
        <ul className="flex flex-wrap gap-1.5">
          {categories ? (
            categories.map((c) => (
              <li key={c} className="tag">
                {ITEM_CATEGORIES[c].name}
              </li>
            ))
          ) : (
            <li className="tag text-muted">Unknown</li>
          )}
        </ul>
      </SheetSection>

      {scouted ? (
        <>
          {traitsOf(location).length > 0 && (
            <SheetSection title="This horde">
              <HordeTraitChips traits={traitsOf(location)} />
            </SheetSection>
          )}
          <SheetSection title="Survivors" label="Survivors here">
            {npc ? (
              <p>
                <span className="font-extrabold">{fullName(npc.human)}</span>, {npc.human.info.age},{' '}
                {OCCUPATIONS[npc.human.info.occupation].name}.{' '}
                <NpcAttitudeTag attitude={npc.attitude} />
              </p>
            ) : (
              <p className="text-muted">
                {hasSignsOfSurvivors(location) ? 'Signs of other survivors' : 'None'}
              </p>
            )}
          </SheetSection>
          <SheetSection title="Items here">
            {items.length === 0 ? (
              <p className="text-muted">Nothing left.</p>
            ) : (
              <ul className="rows" aria-label="Items found">
                {sortInventory(items).map(({ stack, index }) => (
                  <ItemRow key={stackKey(stack, index)} stack={stack} />
                ))}
              </ul>
            )}
          </SheetSection>
        </>
      ) : (
        <p className="mt-5 text-muted">Scout to reveal items and survivors.</p>
      )}
      <WhatHappened game={game} locationId={location.id} />
    </PopupPanel>
  );
}
