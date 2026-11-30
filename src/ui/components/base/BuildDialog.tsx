import * as Dialog from '@radix-ui/react-dialog';
import {
  BASE_RULES,
  FACILITIES,
  FACILITY_IDS,
  ITEMS,
  type ConstructionMaterial,
  type FacilityId,
} from '@/content';
import { canBuild, facilitySlotsUsed, materialsAtBase } from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';

/** "Build" button and the list of facilities to choose from. */
export function BuildDialog() {
  const game = useGameStore((s) => s.game);
  const build = useGameStore((s) => s.build);
  const over = useGameOver();
  const have = materialsAtBase(game);
  const used = facilitySlotsUsed(game);

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          disabled={over}
          className="rounded border border-accent px-2 py-0.5 text-xs text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
        >
          Build…
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
        <Dialog.Content className="fixed inset-2 z-50 m-auto flex h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-2xl flex-col rounded-lg border border-line bg-panel p-3 shadow-xl sm:p-5">
          <div className="flex items-baseline justify-between gap-4">
            <Dialog.Title className="text-lg font-semibold">Build a facility</Dialog.Title>
            <span className="text-xs text-muted tabular-nums">
              {used}/{BASE_RULES.facilitySlots} slots used
            </span>
          </div>
          <Dialog.Description className="mt-1 text-sm text-muted">
            Materials come from the base inventory and survivors at the base, and are used up when
            building starts. A build needs one survivor assigned to make progress; every{' '}
            {BASE_RULES.engineeringPerTurnSaved} Engineering they have saves {duration(1)}.
          </Dialog.Description>

          {/* What's available */}
          <ul className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Materials at base">
            {(Object.keys(have) as ConstructionMaterial[]).map((m) => (
              <li key={m} className="rounded bg-raised px-2 py-0.5">
                {ITEMS[m].name} <span className="font-semibold tabular-nums">{have[m]}</span>
              </li>
            ))}
          </ul>

          <ul
            className="mt-3 grid gap-2 overflow-y-auto pr-1 sm:grid-cols-2"
            aria-label="Facilities"
          >
            {FACILITY_IDS.map((id) => (
              <FacilityOption
                key={id}
                id={id}
                have={have}
                blocked={canBuild(game, id)}
                onBuild={() => build(id)}
                status={
                  game.base.facilities.includes(id)
                    ? 'built'
                    : game.base.construction.some((c) => c.facility === id)
                      ? 'building'
                      : 'none'
                }
              />
            ))}
          </ul>

          <div className="mt-4 flex justify-end">
            <Dialog.Close asChild>
              <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                Close
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface FacilityOptionProps {
  id: FacilityId;
  have: Record<ConstructionMaterial, number>;
  blocked: string | null;
  status: 'built' | 'building' | 'none';
  onBuild: () => void;
}

function FacilityOption({ id, have, blocked, status, onBuild }: FacilityOptionProps) {
  const def = FACILITIES[id];
  const cost = Object.entries(def.cost) as [ConstructionMaterial, number][];

  return (
    <li className="flex flex-col rounded border border-line bg-raised/40 p-3" aria-label={def.name}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className={`font-medium ${status === 'built' ? 'text-success' : ''}`}>{def.name}</h3>
        <span className="text-xs text-muted">{duration(def.buildTurns)}</span>
      </div>
      <p className="mt-0.5 text-xs text-muted">{def.description}</p>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs" aria-label="Cost">
        {cost.map(([m, needed]) => (
          <li
            key={m}
            className={`tabular-nums ${have[m] >= needed || status !== 'none' ? 'text-ink' : 'text-danger'}`}
          >
            {ITEMS[m].name} {needed}
            {status === 'none' && <span className="text-faint"> ({have[m]})</span>}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-end justify-between gap-2 pt-2">
        {status === 'built' ? (
          <span className="text-xs text-success">Built</span>
        ) : status === 'building' ? (
          <span className="text-xs text-accent">Under construction</span>
        ) : (
          <>
            <span className="text-xs text-warn">{blocked}</span>
            <button
              type="button"
              disabled={blocked !== null}
              onClick={onBuild}
              className="shrink-0 rounded bg-accent px-3 py-1 text-xs font-medium text-accent-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Build
            </button>
          </>
        )}
      </div>
    </li>
  );
}
