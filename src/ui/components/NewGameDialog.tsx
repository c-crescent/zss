import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { HUMAN_RULES } from '@/content';
import { useGameStore } from '@/store/gameStore';

export function NewGameDialog() {
  const beginRecruitment = useGameStore((s) => s.beginRecruitment);
  const [open, setOpen] = useState(false);
  const [seed, setSeed] = useState('');

  const changeOpen = (next: boolean) => {
    if (next) setSeed('');
    setOpen(next);
  };

  return (
    // Open state is controlled here so the dialog only closes AFTER the form
    // has started the new run. (Wrapping the submit button in Dialog.Close
    // closed and removed the form before the browser submitted it.)
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="text-sm text-muted hover:text-ink">
          New game
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-scrim/70" />
        <Dialog.Content className="fixed top-1/2 left-1/2 w-96 -translate-1/2 rounded-lg border border-line bg-panel p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold">Start a new run?</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">
            Your current run will be replaced: you'll pick {HUMAN_RULES.recruitment.rounds}{' '}
            survivors to start with. Enter a seed to replay a specific run, or leave it blank for a
            random one.
          </Dialog.Description>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              beginRecruitment(seed);
              setOpen(false);
            }}
          >
            <label className="mt-4 block text-sm">
              <span className="text-muted">Seed (optional)</span>
              <input
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="Random"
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
