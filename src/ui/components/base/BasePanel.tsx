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
  upcomingEvents,
  vehiclesAtBase,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { BaseScene } from '../../art/scenes';
import { whole } from '../../format';
import { stackKey } from '../../itemLabels';
import { sortInventory } from '../../sortItems';
import { BaseMoveButton } from '../items/BaseMoveButton';
import { ItemRow } from '../items/ItemRow';
import { PopupPanel, SheetColumn, SheetSection } from '../PopupPanel';
import { baseNews } from './baseNews';
import { BaseEvents } from './BaseEvents';
import { BuildDialog } from './BuildDialog';
import { FacilitiesSection } from './FacilitiesSection';
import { effectiveView, type InventoryView } from '../../inventoryView';
import { InventoryFilter } from './InventoryFilter';
import { FortificationTip } from './FortificationTip';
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
 * The base's sheet: who or what is at the gate, the jobs to do and its rooms
 * in one column, and everything in storage in a wider one, each scrolling by
 * itself; on a phone, one part at a time.
 */
export function BasePanel({ open, onOpenChange }: BasePanelProps) {
  const game = useGameStore((s) => s.game);
  const away = humansOnMissions(game);
  const home = game.humans.filter((h) => !away.has(h.id));
  const items = game.baseInventory;
  const [renaming, setRenaming] = useState(false);
  const [view, setView] = useState<InventoryView>('all');
  const shown = effectiveView(view, items);

  const { text, alert } = baseNews(game);
  const powered = hasElectricity(game);
  const gate =
    game.radioRecruit !== null || game.caravan !== null || upcomingEvents(game).length > 0;

  return (
    <PopupPanel
      open={open}
      onOpenChange={(next) => {
        if (!next) setRenaming(false);
        onOpenChange(next);
      }}
      variant="band"
      tall
      art={<BaseScene hordeComing={alert} />}
      title={game.base.name}
      subtitle={
        <>
          <span className="tabular-nums">
            {game.humans.length}/{game.base.survivorSlots}
          </span>{' '}
          survivors. Home: {home.length ? home.map((h) => h.info.firstName).join(', ') : 'nobody'}
        </>
      }
      shout={text}
      shoutTone={alert ? 'hot' : 'plain'}
      facts={[
        {
          label: 'Power',
          value: <span className={powered ? 'text-success' : ''}>{powered ? 'On' : 'Off'}</span>,
          testId: 'base-panel-power',
        },
        {
          label: 'Storage',
          value: `${storedWeight(game)}/${storageCapacity(game)} kg`,
          testId: 'base-panel-storage',
        },
        {
          label: 'Parking',
          value: `${vehiclesAtBase(game)}/${parkingCapacity(game)}`,
          testId: 'base-panel-parking',
        },
        {
          label: 'Fortification',
          value: (
            <Tip content={<FortificationTip />}>
              <span
                tabIndex={0}
                className="cursor-help underline decoration-dotted underline-offset-3"
              >
                {whole(totalFortification(game).result)}
              </span>
            </Tip>
          ),
          testId: 'fortification',
        },
      ]}
      tabs={[
        { id: 'rooms', label: 'Rooms' },
        { id: 'jobs', label: 'Jobs' },
        { id: 'storage', label: 'Storage' },
      ]}
      footer={
        renaming ? (
          <RenameBase editing onEditingChange={setRenaming} />
        ) : (
          <>
            <div className="mr-auto">
              <MaterialCounts />
            </div>
            <RenameBase editing={false} onEditingChange={setRenaming} />
            <StoreItemsButton />
            <BuildDialog />
          </>
        )
      }
    >
      {(shows, columns) => (
        <div className={columns ? 'base-columns' : ''}>
          {(shows('rooms') || shows('jobs')) && (
            <SheetColumn scrolls={columns}>
              {shows('rooms') && gate && (
                <section aria-label="At the gate" className="mb-5 space-y-2">
                  <BaseEvents />
                  <RadioRecruitOffer />
                </section>
              )}
              {shows('jobs') && (
                <SheetSection title="Jobs">
                  <CookingSection />
                  <WorkshopSection />
                  <TrainingSection />
                </SheetSection>
              )}
              {shows('rooms') && <FacilitiesSection />}
            </SheetColumn>
          )}
          {shows('storage') && (
            <SheetColumn scrolls={columns}>
              <SheetSection
                title="Storage"
                label="Base inventory section"
                meta={`${totalItems(items)} items`}
              >
                {items.length === 0 ? (
                  <p className="py-2 text-muted">Nothing stored.</p>
                ) : (
                  <>
                    <InventoryFilter items={items} view={view} onChange={setView} />
                    <ul className="base-items rows" aria-label="Base inventory">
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
                  </>
                )}
              </SheetSection>
            </SheetColumn>
          )}
        </div>
      )}
    </PopupPanel>
  );
}
