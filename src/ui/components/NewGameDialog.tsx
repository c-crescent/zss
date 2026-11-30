import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { HUMAN_RULES } from '@/content';
import { getClock, MAX_SEED_LENGTH } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';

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

  return (
    // Open state is controlled so the dialog only closes AFTER the form has
    // started the new run. (Wrapping the submit button in Dialog.Close closed
    // and removed the form before the browser submitted it.)
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
        <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-6">
          {confirming ? (
            <>
              <Dialog.Title className="text-lg font-semibold">Abandon this run?</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted">
                Your current run (Day {getClock(current.turnsElapsed).day}, seed{' '}
                <code className="font-mono text-ink">{current.seed}</code>) will be lost. This can’t
                be undone.
              </Dialog.Description>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="px-3 py-1 text-sm text-muted hover:text-ink"
                >
                  Go back
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={start}
                  className="rounded bg-danger px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
                >
                  Abandon and start
                </button>
              </div>
            </>
          ) : (
            <>
              <Dialog.Title className="text-lg font-semibold">Start a new run?</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted">
                You'll pick {HUMAN_RULES.recruitment.rounds} survivors to start with. Enter a seed
                to replay a specific run, or leave it blank for a random one.
              </Dialog.Description>
              <form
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
                    className="mt-1 block w-full rounded border border-line bg-raised px-3 py-2 font-mono text-ink uppercase placeholder:text-faint placeholder:normal-case focus:border-accent focus:outline-none"
                  />
                </label>
                <div className="mt-6 flex justify-end gap-3">
                  <Dialog.Close asChild>
                    <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="submit"
                    className="rounded bg-accent px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
                  >
                    Start run
                  </button>
                </div>
              </form>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
