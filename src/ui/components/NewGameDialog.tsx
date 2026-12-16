import { useState } from 'react';
import { HUMAN_RULES } from '@/content';
import { getClock, MAX_SEED_LENGTH } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { AskDialog } from './AskDialog';

interface NewGameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Asks for an optional seed, then (unless the run is already over) asks to
 * confirm abandoning the current run, then starts recruitment. Opened from the game
 * menu, which remounts it (new `key`) each time so the seed field starts empty.
 */
export function NewGameDialog({ open, onOpenChange }: NewGameDialogProps) {
  const beginRecruitment = useGameStore((s) => s.beginRecruitment);
  const current = useGameStore((s) => s.game);
  const over = useGameOver();
  const [seed, setSeed] = useState('');
  // Second step: confirm abandoning the current run (skipped once it's over).
  const [confirming, setConfirming] = useState(false);

  const start = () => {
    beginRecruitment(seed);
    onOpenChange(false);
  };

  // Open state is controlled so the dialog only closes AFTER the form has
  // started the new run. (Closing it from the submit button removed the form
  // before the browser submitted it.)
  if (confirming) {
    return (
      <AskDialog
        open={open}
        onOpenChange={onOpenChange}
        danger
        title="Abandon this run?"
        description={
          <>
            Your current run (Day {getClock(current.turnsElapsed).day}, seed{' '}
            <code className="font-sans font-extrabold">{current.seed}</code>) will be lost. This
            can’t be undone.
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn-line" onClick={() => setConfirming(false)}>
              Go back
            </button>
            <button type="button" autoFocus className="btn btn-red" onClick={start}>
              Abandon and start
            </button>
          </>
        }
      />
    );
  }
  return (
    <AskDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Start a new run?"
      description={`You'll pick ${HUMAN_RULES.recruitment.rounds} survivors to start with. Enter a seed to replay a specific run, or leave it blank for a random one.`}
      actions={
        <>
          <button type="button" className="btn btn-line" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button type="submit" form="new-game" className="btn">
            Start run
          </button>
        </>
      }
    >
      <form
        id="new-game"
        onSubmit={(e) => {
          e.preventDefault();
          if (over) start();
          else setConfirming(true);
        }}
      >
        <label className="mt-4 block text-sm">
          <span className="text-muted">Seed (optional)</span>
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder="Random"
            maxLength={MAX_SEED_LENGTH}
            spellCheck={false}
            autoComplete="off"
            className="mt-1 block field w-full uppercase placeholder:text-faint placeholder:normal-case"
          />
        </label>
      </form>
    </AskDialog>
  );
}
