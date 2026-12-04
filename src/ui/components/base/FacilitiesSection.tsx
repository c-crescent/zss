import { BASE_RULES, FACILITIES } from '@/content';
import {
  facilityLevel,
  facilitySlotsUsed,
  gardenCropsPerDay,
  gardenFirstHarvestTurn,
  type GameState,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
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

/** Built facilities, ones under construction (each its own scrollable list), and the Build button. Shown in the base panel. */
export function FacilitiesSection() {
  const game = useGameStore((s) => s.game);
  const { facilities, construction } = game.base;

  return (
    <section aria-label="Facilities">
      <h4 className="mb-1 flex items-center justify-between text-xs tracking-wide text-muted uppercase">
        <span>
          Facilities{' '}
          <span className="normal-case tabular-nums">
            {facilitySlotsUsed(game)}/{BASE_RULES.facilitySlots}
          </span>
        </span>
        <BuildDialog />
      </h4>
      {facilities.length === 0 && construction.length === 0 && (
        <p className="text-xs text-faint">Nothing built yet.</p>
      )}
      {facilities.length > 0 && (
        <ul
          data-scroll
          className="flex max-h-32 flex-wrap gap-1 overflow-y-auto pr-1"
          aria-label="Built facilities"
        >
          {facilities.map((id) => {
            const status = id === 'garden' ? gardenStatus(game) : null;
            return (
              <li key={id} className="flex items-center gap-1">
                <Tip
                  content={
                    <>
                      {FACILITIES[id].description}
                      {status && <span className="mt-1 block text-ink">{status}</span>}
                    </>
                  }
                >
                  <span
                    tabIndex={0}
                    className="cursor-help rounded bg-success/15 px-1.5 py-0.5 text-xs text-success"
                    data-testid={`facility-${id}`}
                  >
                    {FACILITIES[id].name}
                  </span>
                </Tip>
                <UpgradeButton facility={id} />
                {id === 'generator' && <GeneratorControls />}
                <DemolishButton facility={id} />
              </li>
            );
          })}
        </ul>
      )}
      {construction.length > 0 && (
        <ul
          data-scroll
          className="mt-1.5 max-h-[45dvh] space-y-1 overflow-y-auto pr-1"
          aria-label="Under construction"
        >
          {construction.map((c) => (
            <ConstructionItem key={c.facility} construction={c} />
          ))}
        </ul>
      )}
    </section>
  );
}
