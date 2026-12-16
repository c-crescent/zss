import { VICTORY } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { StoryDialog } from './StoryDialog';

/** The milestone story waiting to be read, if any (GameState.story), over the board. */
export function MilestoneStory() {
  const pending = useGameStore((s) => s.game.story.pending);
  const recruiting = useGameStore((s) => s.recruit !== null);
  const dismissStory = useGameStore((s) => s.dismissStory);
  if (!pending || pending === VICTORY || recruiting) return null;
  return <StoryDialog story={pending} onContinue={dismissStory} />;
}
