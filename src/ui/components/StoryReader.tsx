import { useState } from 'react';
import { STORIES } from '@/content';
import { storiesTold } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { StoryScene } from '../art/storyScenes';
import { PopupPanel } from './PopupPanel';
import { StoryCaptions } from './StoryDialog';

/**
 * The stories told so far this run, to read again: the latest first, with
 * buttons to go between them. Opened from the game menu, which mounts it anew
 * each time, so it always starts at the latest.
 */
export function StoryReader({ onClose }: { onClose: () => void }) {
  const game = useGameStore((s) => s.game);
  const told = storiesTold(game);
  const [index, setIndex] = useState(told.length - 1);
  const story = told[index] ?? 'intro';

  return (
    <PopupPanel
      open
      onOpenChange={(open) => !open && onClose()}
      variant="story"
      art={<StoryScene story={story} />}
      title={STORIES[story].title}
      footer={
        <>
          {told.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous story"
                disabled={index === 0}
                onClick={() => setIndex(index - 1)}
                className="btn text-2xl leading-none"
              >
                ‹
              </button>
              <span
                aria-live="polite"
                className="bg-surface px-2.5 py-1 font-display text-lg text-ink tabular-nums"
              >
                {index + 1} / {told.length}
              </span>
              <button
                type="button"
                aria-label="Next story"
                disabled={index === told.length - 1}
                onClick={() => setIndex(index + 1)}
                className="btn text-2xl leading-none"
              >
                ›
              </button>
            </>
          )}
          <button type="button" onClick={onClose} className="btn btn-red">
            Close
          </button>
        </>
      }
    >
      <StoryCaptions story={story} still />
    </PopupPanel>
  );
}
