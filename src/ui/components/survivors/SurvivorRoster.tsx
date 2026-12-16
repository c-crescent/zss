import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { GravesScene } from '../../art/scenes';
import { useMediaQuery } from '../../useMediaQuery';
import { BaseCard } from '../locations/BaseCard';
import { PopupPanel } from '../PopupPanel';
import { ScrollArea } from '../ScrollArea';
import { FallenList } from './FallenList';
import { SurvivorCard } from './SurvivorCard';

/** Phones, either way up, get smaller cards; held sideways, the strip is a column. */
const COMPACT = '(max-width: 899px), (max-height: 520px)';
const COLUMN = '(max-height: 520px)';

/**
 * The crew strip: the base, then everyone alive, then (once someone has
 * died) the fallen. It scrolls on its own when the crew outgrows it.
 */
export function SurvivorRoster() {
  const humans = useGameStore((s) => s.game.humans);
  const fallen = useGameStore((s) => s.game.fallen.length);
  const compact = useMediaQuery(COMPACT, false);
  const column = useMediaQuery(COLUMN, false);
  const [fallenOpen, setFallenOpen] = useState(false);

  return (
    <section aria-labelledby="survivors-heading" className="crew grid min-h-0">
      <h2 id="survivors-heading" className="sr-only">
        Survivors, {humans.length} alive
      </h2>
      <ScrollArea axis={column ? 'y' : 'x'} className="min-h-0">
        <div className="crew-list">
          <BaseCard />
          <ul className="contents" aria-label="Living survivors">
            {humans.map((h) => (
              <li key={h.id} className="grid min-w-0">
                <SurvivorCard human={h} compact={compact} />
              </li>
            ))}
          </ul>
          {fallen > 0 && (
            <button
              type="button"
              onClick={() => setFallenOpen(true)}
              className="grid min-h-11 content-center justify-items-center border-3 border-emblem px-2 text-center font-display text-base text-muted hover:border-accent hover:text-ink max-[899px]:border-2"
            >
              <Icon name="grave" className="h-6 w-6" />
              Fallen ({fallen})
            </button>
          )}
        </div>
      </ScrollArea>
      <PopupPanel
        open={fallenOpen}
        onOpenChange={setFallenOpen}
        art={<GravesScene count={fallen} />}
        title="Fallen"
        subtitle={`${fallen} lost this run`}
      >
        <FallenList />
      </PopupPanel>
    </section>
  );
}
