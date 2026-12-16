import { ENDING_IDS, ENDINGS } from '@/content';
import { isWinStory, VICTORY } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { StoryDialog } from './StoryDialog';

/** The milestone story waiting to be read, if any (GameState.story), over the board. The winning one is answered: take the seats, or stay. */
export function MilestoneStory() {
  const pending = useGameStore((s) => s.game.story.pending);
  const recruiting = useGameStore((s) => s.recruit !== null);
  const dismissStory = useGameStore((s) => s.dismissStory);
  const answer = useGameStore((s) => s.answerRoad);
  if (!pending || pending === VICTORY || recruiting) return null;
  return (
    <StoryDialog
      story={pending}
      onContinue={dismissStory}
      answers={
        isWinStory(pending) ? (
          <div className="story-answers">
            {ENDING_IDS.map((id) => (
              <button key={id} type="button" onClick={() => answer(id)} className="story-choice">
                {ENDINGS[id].label}
                <small>{ENDINGS[id].detail}</small>
              </button>
            ))}
          </div>
        ) : undefined
      }
    />
  );
}
