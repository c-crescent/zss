import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { idleThisTurn } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';

/**
 * End turn, in the header. Green once every survivor has something to do
 * this turn (a job, a mission, an order to rest); yellow while anyone would
 * be left idle, and then it asks before ending the turn, since idling
 * survivors recover nothing (unless Auto-Rest is on: then they rest, and
 * it doesn't ask; the button stays yellow).
 */
export function EndTurnButton() {
  const endTurn = useGameStore((s) => s.endTurn);
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const autoRest = useGameStore((s) => s.autoRest);
  const over = useGameOver();
  const [confirming, setConfirming] = useState(false);

  const idle = idleThisTurn(game, orders, rests);
  const names = idle.map((id) => game.humans.find((h) => h.id === id)?.info.firstName ?? id);
  const ready = idle.length === 0;

  return (
    <>
      <button
        type="button"
        disabled={over}
        className={`rounded px-2.5 py-1 text-sm font-medium whitespace-nowrap text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 sm:py-2 sm:text-base ${
          ready ? 'bg-success' : 'bg-warn'
        }`}
        aria-label="End turn"
        data-testid="end-turn"
        data-ready={ready}
        // With Auto-Rest on, idle survivors rest instead: no need to ask.
        onClick={() => (ready || autoRest ? endTurn() : setConfirming(true))}
      >
        {/* Short on a phone to save room: "End ⏳"; the full words from `sm` up. */}
        <span aria-hidden className="sm:hidden">
          End ⏳
        </span>
        <span aria-hidden className="max-sm:hidden">
          End Turn
        </span>
      </button>
      <Dialog.Root open={confirming} onOpenChange={setConfirming}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
          <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-6">
            <Dialog.Title className="text-lg font-semibold">Let survivors idle?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">
              {names.length === 1 ? `${names[0]} has` : `${names.join(', ')} have`} nothing to do
              this turn. Idle survivors recover no stamina and no stress; order them to rest
              instead.
            </Dialog.Description>
            <div className="mt-6 flex justify-end gap-3">
              <Dialog.Close className="px-3 py-1 text-sm text-muted hover:text-ink">
                Go back
              </Dialog.Close>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setConfirming(false);
                  endTurn();
                }}
                className="rounded bg-warn px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
              >
                Let them idle
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
