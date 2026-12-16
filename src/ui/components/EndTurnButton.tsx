import { useState } from 'react';
import { idleThisTurn } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { AskDialog } from './AskDialog';

/**
 * End turn, in the header: always red, since nothing it starts can be undone.
 * While anyone would be left idle it says how many, and asks before ending the
 * turn, since idling survivors recover nothing (unless Auto-Rest is on: then
 * they rest, and it doesn't ask).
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
        className="btn min-h-11.5 px-3.5 text-[1.3rem] btn-red sm:px-6"
        aria-label="End turn"
        data-testid="end-turn"
        data-ready={ready}
        // With Auto-Rest on, idle survivors rest instead: no need to ask.
        onClick={() => (ready || autoRest ? endTurn() : setConfirming(true))}
      >
        <span aria-hidden className="grid justify-items-center leading-none">
          End turn
          {!ready && !over && (
            <span className="font-sans text-xs leading-tight font-bold" data-testid="idle-count">
              {idle.length} idle
            </span>
          )}
        </span>
      </button>
      <AskDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Let survivors idle?"
        description={`${names.length === 1 ? `${names[0]} has` : `${names.join(', ')} have`} nothing to do this turn. Idle survivors recover no stamina and no stress; order them to rest instead.`}
        actions={
          <>
            <button type="button" className="btn btn-line" onClick={() => setConfirming(false)}>
              Go back
            </button>
            <button
              type="button"
              autoFocus
              className="btn btn-red"
              onClick={() => {
                setConfirming(false);
                endTurn();
              }}
            >
              Let them idle
            </button>
          </>
        }
      />
    </>
  );
}
