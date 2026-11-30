import { canRest, type HumanId } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Tip } from '../Tip';

/**
 * On a survivor's card: orders an idle survivor to rest this turn (a toggle,
 * like any order it's carried out when the turn ends). Hidden while they
 * can't rest (busy, or somewhere unsafe), unless already ordered to.
 */
export function RestButton({ humanId }: { humanId: HumanId }) {
  const game = useGameStore((s) => s.game);
  const resting = useGameStore((s) => s.rests.includes(humanId));
  const setResting = useGameStore((s) => s.setResting);
  if (!resting && canRest(game, humanId)) return null;

  return (
    <Tip
      content={
        resting
          ? 'Resting this turn: regains stamina and eases stress. Click to cancel.'
          : 'Rest this turn to regain stamina and ease stress (idle survivors recover nothing).'
      }
    >
      <button
        type="button"
        aria-pressed={resting}
        onClick={() => setResting(humanId, !resting)}
        className={`rounded border px-2 py-0.5 text-xs ${
          resting
            ? 'border-accent bg-accent text-accent-ink'
            : 'border-accent text-accent hover:bg-accent/15'
        }`}
      >
        {resting ? 'Resting' : 'Rest'}
      </button>
    </Tip>
  );
}
