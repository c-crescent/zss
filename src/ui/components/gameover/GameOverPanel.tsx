import { WIN_DAY } from '@/content';
import { getClock, hasLeft, summarizeRun } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { GravesScene } from '../../art/scenes';
import { duration } from '../../format';
import { SLOT_LABEL } from '../../labels';
import { PopupPanel, SheetSection } from '../PopupPanel';
import { CopySummaryButton } from './CopySummaryButton';
import { RunSummary } from './RunSummary';
import { FallenList } from '../survivors/FallenList';

/**
 * Shown when everyone has died. Closing it leaves the board to look around
 * (every action stays disabled); the header's Game over button reopens it.
 */
export function GameOverPanel() {
  // A group that left on the trucks has the victory screen instead.
  const left = useGameStore((s) => hasLeft(s.game));
  const over = useGameOver() && !left;
  const open = useGameStore((s) => s.gameOverOpen && !s.recruit);
  const setOpen = useGameStore((s) => s.setGameOverOpen);
  const beginRecruitment = useGameStore((s) => s.beginRecruitment);
  const game = useGameStore((s) => s.game);
  if (!over) return null;

  const { day, slot } = getClock(game.turnsElapsed);

  const run = summarizeRun(game);

  return (
    <PopupPanel
      open={open}
      onOpenChange={setOpen}
      tall
      art={<GravesScene count={run.survivorsLost} />}
      title="Game over"
      subtitle={run.won ? `Won on Day ${WIN_DAY}. Everyone has since died` : 'Everyone has died'}
      shout={`You held out until Day ${day}, ${SLOT_LABEL[slot]}`}
      shoutTone="hot"
      facts={[
        { label: 'Time survived', value: duration(run.turns) },
        { label: 'Survivors lost', value: run.survivorsLost },
        { label: 'Facilities built', value: run.facilities.length },
        { label: 'Seed', value: <code className="font-mono break-all">{game.seed}</code> },
      ]}
      footer={
        <>
          <p>Close this to look around. Nothing more can be done in this run.</p>
          <CopySummaryButton />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              beginRecruitment();
            }}
            className="btn"
          >
            Start a new run
          </button>
        </>
      }
    >
      <SheetSection title="The fallen">
        <FallenList />
      </SheetSection>
      <RunSummary />
    </PopupPanel>
  );
}
