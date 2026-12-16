import { useState } from 'react';
import { ENDINGS, WIN_DAY } from '@/content';
import { endingText, fullName, hasLeft, summarizeRun, VICTORY } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { RoadNorthScene } from '../../art/storyScenes';
import { duration } from '../../format';
import { FallenList } from '../survivors/FallenList';
import { NewGameDialog } from '../NewGameDialog';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { CopySummaryButton } from './CopySummaryButton';
import { RunSummary } from './RunSummary';

/**
 * Shown once the winning story has been answered: the ending, and how the run
 * went. After staying, the run is still going: closing this in any way plays
 * on, and starting another asks first, as the game menu does (NewGameDialog).
 * After taking the seats it is over, as after a game over: closing this leaves
 * the board to look around, and the header's The end button reopens it.
 * Until it's closed it is saved (GameState.story), so a reload brings it back.
 */
export function VictoryPanel() {
  const game = useGameStore((s) => s.game);
  const left = hasLeft(game);
  const open = useGameStore(
    (s) => !s.recruit && (left ? s.gameOverOpen : s.game.story.pending === VICTORY),
  );
  const dismissStory = useGameStore((s) => s.dismissStory);
  const setGameOverOpen = useGameStore((s) => s.setGameOverOpen);
  const beginRecruitment = useGameStore((s) => s.beginRecruitment);
  const [newGameOpen, setNewGameOpen] = useState(false);
  if (!open) return null;

  const run = summarizeRun(game);
  const { ending } = game.story;
  const close = () => {
    dismissStory();
    if (left) setGameOverOpen(false);
  };

  return (
    <>
      <PopupPanel
        open
        onOpenChange={(next) => !next && close()}
        tall
        art={<RoadNorthScene />}
        title="You made it"
        subtitle={ending ? ENDINGS[ending].title : 'The road north is open'}
        shout={`${run.baseName} held out until Day ${WIN_DAY}`}
        shoutTone="up"
        facts={[
          { label: 'Time survived', value: duration(run.turns) },
          { label: 'Survivors alive', value: run.alive },
          { label: 'Survivors lost', value: run.survivorsLost },
          { label: 'Facilities built', value: run.facilities.length },
          { label: 'Seed', value: <code className="font-mono break-all">{game.seed}</code> },
        ]}
        // Not in the footer: three buttons leave no room for it on a phone held sideways.
        lead={
          left
            ? 'This run is won, and over. Close this to look around.'
            : 'This run is won. It can go on for as long as anyone is alive.'
        }
        footer={
          <>
            <CopySummaryButton />
            <button
              type="button"
              onClick={() => (left ? beginRecruitment() : setNewGameOpen(true))}
              className="btn btn-line"
            >
              Start a new run
            </button>
            <button type="button" onClick={close} className="btn btn-red">
              {left ? 'Look around' : 'Keep going'}
            </button>
          </>
        }
      >
        {ending && (
          <SheetSection title="The road north">
            <div className="space-y-2.5" data-testid="ending">
              {endingText(game).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </SheetSection>
        )}
        {left && (
          <SheetSection title="On the trucks">
            <p>{game.humans.map(fullName).join(', ')}</p>
          </SheetSection>
        )}
        <SheetSection title="The fallen">
          <FallenList />
        </SheetSection>
        <RunSummary />
      </PopupPanel>
      {newGameOpen && <NewGameDialog open onOpenChange={setNewGameOpen} />}
    </>
  );
}
