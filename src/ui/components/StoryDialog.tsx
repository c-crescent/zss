import { STORIES, type StoryId } from '@/content';
import { RuinsScene } from '../art/scenes';
import { PopupPanel } from './PopupPanel';

interface StoryDialogProps {
  story: StoryId;
  onContinue: () => void;
}

/**
 * A narrative pop-up: the text of one entry in `src/content/narrative.ts`,
 * its paragraphs landing one after another as captions on a splash page.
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
      art={<RuinsScene />}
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
      {def.paragraphs.map((p) => (
        <p key={p} className="story-caption">
          {p}
        </p>
      ))}
    </PopupPanel>
  );
}
