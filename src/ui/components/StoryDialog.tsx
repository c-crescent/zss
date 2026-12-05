import { STORIES, type StoryId } from '@/content';
import { PopupPanel } from './PopupPanel';

interface StoryDialogProps {
  story: StoryId;
  onContinue: () => void;
}

/**
 * A narrative pop-up: the text of one entry in `src/content/narrative.ts`.
 * It can only be dismissed with its button, so the story isn't skipped by accident.
 */
export function StoryDialog({ story, onContinue }: StoryDialogProps) {
  const def = STORIES[story];
  return (
    <PopupPanel
      open
      onOpenChange={() => {}}
      closable={false}
      title={def.title}
      footer={
        <button
          type="button"
          autoFocus
          onClick={onContinue}
          className="rounded bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90"
        >
          {def.button}
        </button>
      }
    >
      <div className="mx-auto max-w-prose space-y-3 leading-relaxed">
        {def.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </PopupPanel>
  );
}
