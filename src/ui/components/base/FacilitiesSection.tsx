import type { CSSProperties } from 'react';
import { BASE_RULES, FACILITIES } from '@/content';
import {
  facilityLevel,
  facilitySlotsUsed,
  gardenCropsPerDay,
  gardenFirstHarvestTurn,
  hasElectricity,
  maxLevel,
  type GameState,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { FacilityArt } from '../../art/FacilityArt';
import { duration } from '../../format';
import { SheetSection } from '../PopupPanel';
import { Tip } from '../Tip';
import { BuildDialog } from './BuildDialog';
import { ConstructionItem } from './ConstructionItem';
import { DemolishButton } from './DemolishButton';
import { GeneratorControls } from './GeneratorControls';
import { UpgradeButton } from './UpgradeButton';

/** "First harvest in 2 days", or "Harvesting: about 0.8 vegetables a day". */
function gardenStatus(game: GameState): string | null {
  const first = gardenFirstHarvestTurn(game);
  if (first === null) return null;
  // The harvest comes at the end of turn `first`, i.e. in (first − now + 1) turns.
  const left = first - game.turnsElapsed;
  return left >= 0
    ? `First harvest in ${duration(left + 1)}.`
    : `Harvesting: about ${gardenCropsPerDay(facilityLevel(game, 'garden'))} vegetables a day.`;
}

/** The base's rooms: what's built, what's under construction, and the free spaces, which open the Build sheet. */
export function FacilitiesSection() {
  const game = useGameStore((s) => s.game);
  const { facilities, construction } = game.base;
  const used = facilitySlotsUsed(game);
  const free = BASE_RULES.facilitySlots - used;
  const powered = hasElectricity(game);

  return (
    <SheetSection
      title="Rooms"
      label="Facilities"
      meta={<span className="tabular-nums">{`${used}/${BASE_RULES.facilitySlots}`}</span>}
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-3">
        {facilities.length > 0 && (
          <ul className="contents" aria-label="Built facilities">
            {facilities.map((id) => {
              const status = id === 'garden' ? gardenStatus(game) : null;
              const style: Record<`--${string}`, string> =
                id === 'generator'
                  ? powered
                    ? { '--room-sky': 'var(--color-home)' }
                    : { '--room-glow': 'var(--color-line)' }
                  : {};
              return (
                <li key={id} className="flex flex-col border-3 border-accent bg-panel">
                  <div className="relative h-24 overflow-hidden" style={style as CSSProperties}>
                    <FacilityArt id={id} wide />
                    <Tip
                      content={
                        <>
                          {FACILITIES[id].description}
                          {status && <span className="mt-1 block text-warn">{status}</span>}
                        </>
                      }
                    >
                      <h4
                        tabIndex={0}
                        className="absolute top-0 left-0 z-2 max-w-[calc(100%-2.75rem)] cursor-help px-2.5 pt-0.5 pb-1 text-lg caption"
                        data-testid={`facility-${id}`}
                      >
                        {FACILITIES[id].name}
                      </h4>
                    </Tip>
                    <DemolishButton facility={id} />
                  </div>
                  <div className="flex min-h-12 flex-1 flex-wrap items-center gap-1.5 px-2.5 py-1.5">
                    <UpgradeButton facility={id} />
                    {id === 'generator' && <GeneratorControls />}
                    {status && <p className="w-full text-sm text-muted">{status}</p>}
                    {maxLevel(id) <= 1 && id !== 'generator' && !status && (
                      <p className="text-sm text-muted">Built</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {construction.length > 0 && (
          <ul className="contents" aria-label="Under construction">
            {construction.map((c) => (
              <ConstructionItem key={c.facility} construction={c} />
            ))}
          </ul>
        )}
        {free > 0 && (
          <div className="flex">
            <BuildDialog freeSlots={free} />
          </div>
        )}
      </div>
    </SheetSection>
  );
}
