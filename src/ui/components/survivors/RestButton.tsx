import { canRest, type HumanId } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Tip } from '../Tip';

/**
 * On a survivor's card (`small`) and sheet: orders an idle survivor to rest this turn (a toggle,
 * like any order it's carried out when the turn ends). Hidden while they
 * can't rest (busy, or somewhere unsafe), unless already ordered to.
 */
export function RestButton({ humanId, small = false }: { humanId: HumanId; small?: boolean }) {
  const game = useGameStore((s) => s.game);
  const resting = useGameStore((s) => s.rests.includes(humanId));
  const setResting = useGameStore((s) => s.setResting);
  if (!resting && canRest(game, humanId)) return null;

  return (
    <Tip
      content={
        resting
          ? 'Resting this turn: regains stamina (and a Sleeping Area or Latrine at the base eases stress). Press again to cancel.'
          : 'Rest this turn to regain stamina; a level 2 Sleeping Area or a Latrine & Showers at the base also eases stress (idle survivors recover nothing).'
      }
    >
      <button
        type="button"
        aria-pressed={resting}
        onClick={() => setResting(humanId, !resting)}
        className={`pointer-events-auto btn btn-sm ${small ? 'min-h-7.5 px-2.5 pointer-coarse:min-h-9' : ''} ${resting ? '' : 'btn-line'}`}
      >
        {resting ? 'Resting' : 'Rest'}
      </button>
    </Tip>
  );
}
