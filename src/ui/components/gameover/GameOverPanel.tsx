import { getClock } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { SLOT_LABEL } from '../../labels';
import { PopupPanel } from '../PopupPanel';
import { RunSummary } from './RunSummary';
import { FallenList } from '../survivors/FallenList';

/**
 * Shown when everyone has died. Closing it leaves the board to look around
 * (every action stays disabled); the header's Game over button reopens it.
 */
export function GameOverPanel() {
  const over = useGameOver();
  const open = useGameStore((s) => s.gameOverOpen && !s.recruit);
  const setOpen = useGameStore((s) => s.setGameOverOpen);
  const beginRecruitment = useGameStore((s) => s.beginRecruitment);
  const game = useGameStore((s) => s.game);
  if (!over) return null;

  const { day, slot } = getClock(game.turnsElapsed);

  return (
    <PopupPanel
      open={open}
      onOpenChange={setOpen}
      title="Game over"
      subtitle={
        <span>
          Everyone has died. Your group held out until Day {day}, {SLOT_LABEL[slot]} (
          {duration(game.turnsElapsed)}). Seed{' '}
          <code className="font-mono text-ink">{game.seed}</code>
        </span>
      }
      footer={
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            beginRecruitment();
          }}
          className="mr-auto rounded bg-accent px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
        >
          Start a new run
        </button>
      }
    >
      <RunSummary />
      <h3 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">The fallen</h3>
      <FallenList />
      <p className="mt-4 text-xs text-faint">
        Close this to look around. Nothing more can be done in this run.
      </p>
    </PopupPanel>
  );
}
