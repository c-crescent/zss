import { BASE } from '@/content';
import { humansOnMissions, totalItems } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { BaseMoveButton } from '../items/BaseMoveButton';
import { ItemRow } from '../items/ItemRow';
import { PopupPanel } from '../PopupPanel';
import { FacilitiesSection } from './FacilitiesSection';

interface BasePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The base in detail: its facilities (built and being built, plus Build)
 * and its whole inventory, each as its own scrollable list, so long lists
 * stay off the main board.
 */
export function BasePanel({ open, onOpenChange }: BasePanelProps) {
  const game = useGameStore((s) => s.game);
  const away = humansOnMissions(game);
  const home = game.humans.filter((h) => !away.has(h.id));
  const items = game.baseInventory;

  return (
    <PopupPanel
      open={open}
      onOpenChange={onOpenChange}
      title={BASE.name}
      subtitle={
        <span className="flex flex-wrap gap-x-4">
          <span>
            Survivors{' '}
            <span className="text-ink tabular-nums">
              {game.humans.length}/{game.base.survivorSlots}
            </span>
          </span>
          <span>
            Fortification <span className="text-ink tabular-nums">{game.base.fortification}</span>
          </span>
          <span>Home: {home.length ? home.map((h) => h.info.firstName).join(', ') : 'nobody'}</span>
        </span>
      }
    >
      <div className="grid gap-5 md:grid-cols-2">
        <FacilitiesSection />

        <section aria-label="Base inventory section">
          <h4 className="mb-1 flex justify-between text-xs tracking-wide text-muted uppercase">
            Inventory
            <span className="normal-case">{totalItems(items)} items</span>
          </h4>
          {items.length === 0 ? (
            <p className="text-xs text-faint">Nothing stored.</p>
          ) : (
            <div data-scroll className="max-h-[60vh] overflow-y-auto pr-1">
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
    </PopupPanel>
  );
}
