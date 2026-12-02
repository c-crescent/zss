import * as Dialog from '@radix-ui/react-dialog';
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
import { duration } from '../../format';

/**
 * A small × beside a built facility that starts demolishing it, after a
 * confirm prompt showing the time it takes and the materials recovered.
 * Hidden while the facility has a construction under way (upgrade, repair
 * or demolition).
 */
export function DemolishButton({ facility }: { facility: FacilityId }) {
  const game = useGameStore((s) => s.game);
  const demolish = useGameStore((s) => s.demolish);
  const over = useGameOver();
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
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-label={`Demolish ${name}`}
            title={reason ?? `Demolish the ${name}`}
            disabled={over || reason !== null}
            className="rounded px-1 text-xs text-faint hover:bg-danger/15 hover:text-danger disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-faint"
          >
            ×
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
          <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-5">
            <Dialog.Title className="text-lg font-semibold">Demolish the {name}?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">
              A builder takes it down in {duration(baseBuildTurns(facility))} of work (less with
              Engineering), as long as building it took. It keeps working until then. Recovers{' '}
              {refund}: {Math.round(BASE_RULES.demolishRefundShare * 100)}% of what it cost,
              upgrades included.
            </Dialog.Description>
            <div className="mt-5 flex justify-end gap-3">
              <Dialog.Close asChild>
                <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                  Keep it
                </button>
              </Dialog.Close>
              <Dialog.Close asChild>
                <button
                  type="button"
                  onClick={() => setError(demolish(facility))}
                  className="rounded bg-danger px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
                >
                  Demolish
                </button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {error && (
        <span role="alert" className="text-xs text-warn">
          {error}
        </span>
      )}
    </>
  );
}
