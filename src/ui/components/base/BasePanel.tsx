import { useState } from 'react';
import { itemDef } from '@/content';
import {
  hasElectricity,
  humansOnMissions,
  parkingCapacity,
  storageCapacity,
  storedWeight,
  totalFortification,
  totalItems,
  vehiclesAtBase,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { BaseMoveButton } from '../items/BaseMoveButton';
import { ItemRow } from '../items/ItemRow';
import { PopupPanel } from '../PopupPanel';
import { BaseEvents } from './BaseEvents';
import { FacilitiesSection } from './FacilitiesSection';
import { effectiveView, type InventoryView } from '../../inventoryView';
import { InventoryFilter } from './InventoryFilter';
import { FortificationTip } from './FortificationTip';
import { LightBulbIcon } from './LightBulbIcon';
import { RadioRecruitOffer } from './RadioRecruitOffer';
import { CookingSection } from './CookingSection';
import { Tip } from '../Tip';
import { MaterialCounts } from './MaterialCounts';
import { RenameBase } from './RenameBase';
import { StoreItemsButton } from './StoreItemsButton';
import { TrainingSection } from './TrainingSection';
import { WorkshopSection } from './WorkshopSection';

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
  const [renaming, setRenaming] = useState(false);
  const [view, setView] = useState<InventoryView>('all');
  const shown = effectiveView(view, items);

  return (
    <PopupPanel
      minHeight
      open={open}
      onOpenChange={(next) => {
        if (!next) setRenaming(false);
        onOpenChange(next);
      }}
      // While renaming, the form stands in for the name; the title stays for screen readers.
      title={renaming ? <span className="sr-only">{game.base.name}</span> : game.base.name}
      titleAction={<RenameBase editing={renaming} onEditingChange={setRenaming} />}
      subtitle={
        <span className="flex flex-wrap gap-x-4">
          <span>
            Survivors{' '}
            <span className="text-ink tabular-nums">
              {game.humans.length}/{game.base.survivorSlots}
            </span>
          </span>
          <span>
            Power{' '}
            <span
              className={`inline-flex items-center gap-0.5 ${hasElectricity(game) ? 'text-success' : 'text-faint'}`}
              data-testid="base-panel-power"
            >
              {hasElectricity(game) && <LightBulbIcon />}
              {hasElectricity(game) ? 'On' : 'Off'}
            </span>
          </span>
          <span>
            Storage{' '}
            <span className="text-ink tabular-nums" data-testid="base-panel-storage">
              {storedWeight(game)}/{storageCapacity(game)} kg
            </span>
          </span>
          <span>
            Parking{' '}
            <span className="text-ink tabular-nums" data-testid="base-panel-parking">
              {vehiclesAtBase(game)}/{parkingCapacity(game)}
            </span>
          </span>
          <span>
            <Tip content={<FortificationTip />}>
              <span tabIndex={0} className="cursor-help underline decoration-dotted">
                Fortification{' '}
                <span className="text-ink tabular-nums">{totalFortification(game).result}</span>
              </span>
            </Tip>
          </span>
          <span>Home: {home.length ? home.map((h) => h.info.firstName).join(', ') : 'nobody'}</span>
          <MaterialCounts />
        </span>
      }
    >
      <div className="mb-4">
        <BaseEvents />
      </div>
      <div className="mb-4 empty:hidden">
        <RadioRecruitOffer />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <FacilitiesSection />
          <CookingSection />
          <WorkshopSection />
          <TrainingSection />
        </div>

        <section aria-label="Base inventory section">
          <h4 className="mb-1 flex items-center justify-between gap-2 text-xs tracking-wide text-muted uppercase">
            Inventory
            <span className="flex items-center gap-2">
              <StoreItemsButton />
              <span className="normal-case">{totalItems(items)} items</span>
            </span>
          </h4>
          {items.length === 0 ? (
            <p className="text-xs text-faint">Nothing stored.</p>
          ) : (
            <>
              <InventoryFilter items={items} view={view} onChange={setView} />
              <div data-scroll className="max-h-[60dvh] overflow-y-auto pr-1">
                <ul className="space-y-0.5" aria-label="Base inventory">
                  {sortInventory(items)
                    .filter(
                      ({ stack }) => shown === 'all' || itemDef(stack.item).category === shown,
                    )
                    .map(({ stack, index: i }) => (
                      <ItemRow
                        key={stackKey(stack, i)}
                        stack={stack}
                        action={<BaseMoveButton stack={stack} stackIndex={i} />}
                      />
                    ))}
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </PopupPanel>
  );
}
