import { useState } from 'react';
import {
  BASE_RULES,
  FACILITIES,
  ITEMS,
  type ConstructionMaterial,
  type FacilityId,
} from '@/content';
import { baseBuildTurns, canDemolish, demolitionRefund } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { duration } from '../../format';
import { AskDialog } from '../AskDialog';
import { ButtonTip } from '../ButtonTip';

/**
 * A × on a built facility's picture that starts demolishing it, after a
 * confirm prompt showing the time it takes and the materials recovered.
 * Hidden while the facility has a construction under way (upgrade, repair
 * or demolition).
 */
export function DemolishButton({ facility }: { facility: FacilityId }) {
  const game = useGameStore((s) => s.game);
  const demolish = useGameStore((s) => s.demolish);
  const over = useGameOver();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (game.base.construction.some((c) => c.facility === facility)) return null;

  const name = FACILITIES[facility].name;
  const reason = canDemolish(game, facility);
  const refund =
    (Object.entries(demolitionRefund(game, facility)) as [ConstructionMaterial, number][])
      .map(([m, n]) => `${n} ${ITEMS[m].name}`)
      .join(', ') || 'nothing';

  return (
    <>
      <ButtonTip
        content={reason ?? `Demolish the ${name}`}
        disabled={over || reason !== null}
        className="absolute top-0 right-0 z-2 grid"
      >
        <button
          type="button"
          aria-label={`Demolish ${name}`}
          disabled={over || reason !== null}
          onClick={() => setOpen(true)}
          className="grid h-9 w-9 place-items-center bg-surface text-ink enabled:hover:bg-blood disabled:text-faint pointer-coarse:h-11 pointer-coarse:w-11"
        >
          <Icon name="close" />
        </button>
      </ButtonTip>
      <AskDialog
        open={open}
        onOpenChange={setOpen}
        danger
        title={`Demolish the ${name}?`}
        description={`A builder takes it down in ${duration(baseBuildTurns(facility))} of work (less with Engineering), as long as building it took. It keeps working until then. Recovers ${refund}: ${Math.round(BASE_RULES.demolishRefundShare * 100)}% of what it cost, upgrades included.`}
        actions={
          <>
            <button type="button" className="btn btn-line" onClick={() => setOpen(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn-red"
              onClick={() => {
                setOpen(false);
                setError(demolish(facility));
              }}
            >
              Demolish
            </button>
          </>
        }
      />
      {error && (
        <span
          role="alert"
          className="absolute inset-x-0 bottom-0 z-2 bg-surface px-2 text-sm text-warn"
        >
          {error}
        </span>
      )}
    </>
  );
}
