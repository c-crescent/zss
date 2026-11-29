import { BASE } from '@/content';
import { fullName, humansOnMissions, totalItems } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { FacilitiesSection } from '../base/FacilitiesSection';
import { BaseMoveButton } from '../items/BaseMoveButton';
import { ItemRow } from '../items/ItemRow';
import { Tip } from '../Tip';

/**
 * The base: its properties (survivor slots, fortification), who is home,
 * its facilities, and what's stored here.
 */
export function BaseCard() {
  const game = useGameStore((s) => s.game);
  const away = humansOnMissions(game);
  const home = game.humans.filter((h) => !away.has(h.id));
  const items = game.baseInventory;
  const { survivorSlots, fortification } = game.base;

  return (
    <article
      className="rounded-lg border border-accent/40 bg-panel p-3"
      aria-label={BASE.name}
      data-testid="location-base"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{BASE.name}</h3>
        <dl className="flex gap-3 text-xs" aria-label="Base stats">
          <Tip content="Survivors in your group / how many the base can house.">
            <div tabIndex={0} className="flex cursor-help gap-1">
              <dt className="text-muted">Survivors</dt>
              <dd className="tabular-nums" data-testid="survivor-slots">
                {game.humans.length}/{survivorSlots}
              </dd>
            </div>
          </Tip>
          <Tip content="How well defended the base is.">
            <div tabIndex={0} className="flex cursor-help gap-1">
              <dt className="text-muted">Fortification</dt>
              <dd className="tabular-nums" data-testid="fortification">
                {fortification}
              </dd>
            </div>
          </Tip>
        </dl>
      </header>

      <div className="mt-2 grid gap-3 md:grid-cols-2">
        <div className="space-y-3">
          <section>
            <h4 className="mb-1 text-xs tracking-wide text-muted uppercase">
              Home{' '}
              <span className="normal-case">
                {home.length}
                {away.size > 0 ? ` · ${away.size} away` : ''}
              </span>
            </h4>
            <ul className="flex flex-wrap gap-1" aria-label="At base">
              {home.map((h) => (
                <li key={h.id} className="rounded bg-raised px-1.5 py-0.5 text-xs">
                  {fullName(h)}
                </li>
              ))}
              {home.length === 0 && <li className="text-xs text-faint">Nobody is home.</li>}
            </ul>
          </section>
          <FacilitiesSection />
        </div>

        <section>
          <h4 className="mb-1 flex justify-between text-xs tracking-wide text-muted uppercase">
            Inventory
            <span className="normal-case">{totalItems(items)} items</span>
          </h4>
          {items.length === 0 ? (
            <p className="text-xs text-faint">Nothing stored.</p>
          ) : (
            <div data-scroll className="max-h-48 overflow-y-auto pr-1">
              <ul className="space-y-0.5" aria-label="Base inventory">
                {sortInventory(items).map(({ stack, index: i }) => (
                  <ItemRow
                    key={stackKey(stack, i)}
                    stack={stack}
                    action={<BaseMoveButton stack={stack} stackIndex={i} />}
                  />
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </article>
  );
}
