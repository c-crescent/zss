import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { canExileHuman, exileGrief, fullName, type Human } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Tip } from '../Tip';

/**
 * The survivor panel's Exile button: sends them away for good, after a
 * confirm prompt naming who will grieve and by how much. Disabled for the
 * last survivor and once the run is over, with the reason in a tooltip.
 */
export function ExileSurvivor({ human }: { human: Human }) {
  const [open, setOpen] = useState(false);
  const game = useGameStore((s) => s.game);
  const exileHuman = useGameStore((s) => s.exileHuman);
  const closeSurvivor = useGameStore((s) => s.closeSurvivor);
  const blocked = canExileHuman(game, human.id);
  const name = human.info.firstName;
  const grief = open ? exileGrief(game, human.id) : [];

  return (
    <>
      <Tip content={blocked ?? 'Send them away for good. Those close to them grieve.'}>
        <span tabIndex={0} className="inline-block">
          <button
            type="button"
            disabled={blocked !== null}
            onClick={() => setOpen(true)}
            className="rounded border border-danger px-2 py-0.5 text-xs text-danger hover:bg-danger/15 disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
          >
            Exile
          </button>
        </span>
      </Tip>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
          <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-6">
            <Dialog.Title className="text-lg font-semibold">Exile {fullName(human)}?</Dialog.Title>
            <Dialog.Description asChild>
              <div className="mt-2 space-y-2 text-sm text-muted">
                <p>
                  {name} leaves the group for good, and their belongings stay where they are. This
                  can’t be undone.
                </p>
                {grief.length > 0 ? (
                  <p>It will shake {grief.map((g) => `${g.name} (${feltText(g)})`).join(', ')}.</p>
                ) : (
                  <p>Nobody else was close to them.</p>
                )}
              </div>
            </Dialog.Description>
            <div className="mt-6 flex justify-end gap-3">
              <Dialog.Close className="px-3 py-1 text-sm text-muted hover:text-ink">
                Keep them
              </Dialog.Close>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setOpen(false);
                  exileHuman(human.id);
                  closeSurvivor();
                }}
                className="rounded bg-danger px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
              >
                Exile them
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/** "+2 trauma, +1 stress", leaving out whatever isn't felt. */
function feltText(g: { trauma: number; stress: number }): string {
  return [g.trauma > 0 ? `+${g.trauma} trauma` : '', g.stress > 0 ? `+${g.stress} stress` : '']
    .filter(Boolean)
    .join(', ');
}
