import { useState } from 'react';
import { WIN_DAY } from '@/content';
import { summarizeRun, VICTORY } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { RoadNorthScene } from '../../art/storyScenes';
import { duration } from '../../format';
import { FallenList } from '../survivors/FallenList';
import { NewGameDialog } from '../NewGameDialog';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { CopySummaryButton } from './CopySummaryButton';
import { RunSummary } from './RunSummary';

/**
 * Shown once the winning story has been read: how the run went, and whether to
 * play on. The run is still going, so starting another asks first, as the game
 * menu does (NewGameDialog). Closing it in any way keeps going;
 * until then it is saved (GameState.story), so a reload brings it back.
 */
export function VictoryPanel() {
  const open = useGameStore((s) => s.game.story.pending === VICTORY && !s.recruit);
  const close = useGameStore((s) => s.dismissStory);
  const game = useGameStore((s) => s.game);
  const [newGameOpen, setNewGameOpen] = useState(false);
  if (!open) return null;

  const run = summarizeRun(game);

  return (
    <>
      <PopupPanel
        open
        onOpenChange={(next) => !next && close()}
        tall
        art={<RoadNorthScene />}
        title="You made it"
        subtitle="The road north is open"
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
        lead="This run is won. It can go on for as long as anyone is alive."
        footer={
          <>
            <CopySummaryButton />
            <button type="button" onClick={() => setNewGameOpen(true)} className="btn btn-line">
              Start a new run
            </button>
            <button type="button" onClick={close} className="btn btn-red">
              Keep going
            </button>
          </>
        }
      >
        <SheetSection title="The fallen">
          <FallenList />
        </SheetSection>
        <RunSummary />
      </PopupPanel>
      {newGameOpen && <NewGameDialog open onOpenChange={setNewGameOpen} />}
    </>
  );
}
