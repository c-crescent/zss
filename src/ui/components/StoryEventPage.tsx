import type { ReactNode } from 'react';
import { storyEventDef } from '@/content';
import { storyAnswer, type ToldStoryEvent } from '@/sim';
import { ScrollArea } from './ScrollArea';

/**
 * The words of a story event on its page (PopupPanel `variant="story"`):
 * captions, then whatever comes after them. Scrolls where a phone is too small
 * for all of it. `reading`: the sheet has its own buttons below.
 */
export function StoryEventPage({
  reading = false,
  children,
}: {
  reading?: boolean;
  children: ReactNode;
}) {
  return (
    <ScrollArea
      className={`story-event ${reading ? 'is-reading' : ''}`}
      viewClassName="story-event-page"
    >
      {children}
    </ScrollArea>
  );
}

/** Captions one under another, landing in turn; all there at once when read again (`still`). */
export function EventCaptions({
  lines,
  still = false,
}: {
  lines: readonly string[];
  still?: boolean;
}) {
  return (
    <div className="story-captions">
      {lines.map((line) => (
        <p key={line} className={`story-caption ${still ? 'is-still' : ''}`}>
          {line}
        </p>
      ))}
    </div>
  );
}

/** An answered event to read again: what happened, what was chosen, and how it went. */
export function StoryEventRecap({ told }: { told: ToldStoryEvent }) {
  const { label, text } = storyAnswer(told);
  return (
    <>
      <EventCaptions lines={storyEventDef(told.id).paragraphs} still />
      <div className="story-captions">
        <p className="story-result">You chose: {label}</p>
        <p className="story-caption is-still">{text}</p>
      </div>
    </>
  );
}
