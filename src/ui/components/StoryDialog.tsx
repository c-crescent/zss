import { STORIES, type StoryId } from '@/content';
import { StoryScene } from '../art/storyScenes';
import { PopupPanel } from './PopupPanel';

interface StoryDialogProps {
  story: StoryId;
  onContinue: () => void;
}

/** A story's captions, landing one after another; all there at once when it's read again (`still`). */
export function StoryCaptions({ story, still = false }: { story: StoryId; still?: boolean }) {
  return STORIES[story].paragraphs.map((p) => (
    <p key={p} className={`story-caption ${still ? 'is-still' : ''}`}>
      {p}
    </p>
  ));
}

/**
 * A narrative pop-up: the text of one entry in `src/content/narrative.ts`
 * as captions on a splash page with its own picture (storyScenes.tsx).
 * It can only be dismissed with its button, so the story isn't skipped by accident.
 */
export function StoryDialog({ story, onContinue }: StoryDialogProps) {
  const def = STORIES[story];
  return (
    <PopupPanel
      open
      onOpenChange={() => {}}
      closable={false}
      variant="story"
      art={<StoryScene story={story} />}
      title={def.title}
      footer={
        <button
          type="button"
          autoFocus
          onClick={onContinue}
          className="btn min-h-14 px-8 text-2xl btn-red"
        >
          {def.button}
        </button>
      }
    >
      <StoryCaptions story={story} />
    </PopupPanel>
  );
}
