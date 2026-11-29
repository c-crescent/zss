import { BASE_RULES, FACILITIES } from '@/content';
import { facilitySlotsUsed } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Tip } from '../Tip';
import { BuildDialog } from './BuildDialog';
import { ConstructionItem } from './ConstructionItem';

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
          {facilities.map((id) => (
            <li key={id}>
              <Tip content={FACILITIES[id].description}>
                <span
                  tabIndex={0}
                  className="cursor-help rounded bg-success/15 px-1.5 py-0.5 text-xs text-success"
                >
                  {FACILITIES[id].name}
                </span>
              </Tip>
            </li>
          ))}
        </ul>
      )}
      {construction.length > 0 && (
        <ul
          data-scroll
          className="mt-1.5 max-h-[45vh] space-y-1 overflow-y-auto pr-1"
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
