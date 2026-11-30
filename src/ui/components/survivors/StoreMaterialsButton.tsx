import { canStoreMaterials, type HumanId } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Tip } from '../Tip';

/** Under a survivor's inventory: puts every material they carry into the base's storage. */
export function StoreMaterialsButton({ humanId }: { humanId: HumanId }) {
  const game = useGameStore((s) => s.game);
  const storeMaterials = useGameStore((s) => s.storeMaterials);
  const blocked = canStoreMaterials(game, humanId);

  return (
    <Tip content={blocked ?? 'Move every material they carry into the base’s storage.'}>
      {/* Wrapper keeps the tooltip working while the button is disabled. */}
      <span tabIndex={blocked ? 0 : -1} className="mt-2 inline-flex">
        <button
          type="button"
          disabled={blocked !== null}
          onClick={() => storeMaterials(humanId)}
          className="rounded border border-accent px-2 py-0.5 text-xs text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
        >
          Store all materials at base
        </button>
      </span>
    </Tip>
  );
}
