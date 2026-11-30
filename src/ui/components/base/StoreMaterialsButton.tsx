import { canStoreAllMaterials } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Tip } from '../Tip';

/** In the base panel: every survivor at the base puts all their materials into storage. */
export function StoreMaterialsButton() {
  const game = useGameStore((s) => s.game);
  const storeAllMaterials = useGameStore((s) => s.storeAllMaterials);
  const blocked = canStoreAllMaterials(game);

  return (
    <Tip
      content={
        blocked ?? 'Every survivor at the base moves all the materials they carry into storage.'
      }
    >
      {/* Wrapper keeps the tooltip working while the button is disabled. */}
      <span tabIndex={blocked ? 0 : -1} className="inline-flex">
        <button
          type="button"
          disabled={blocked !== null}
          onClick={storeAllMaterials}
          className="rounded border border-accent px-2 py-0.5 text-xs text-accent normal-case hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
        >
          Store all materials
        </button>
      </span>
    </Tip>
  );
}
