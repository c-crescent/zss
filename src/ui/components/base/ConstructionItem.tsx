import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { FACILITIES, ITEMS, type ConstructionMaterial } from '@/content';
import {
  builderOf,
  canAssignBuilder,
  constructionTime,
  constructionTurnsLeft,
  demolitionRefund,
  fullName,
  repairStalledBy,
  sortForJob,
  takeOffJobs,
  type Construction,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { Tip } from '../Tip';
import { BusyMark } from '../survivors/BusyMark';
import { SurvivorName } from '../survivors/SurvivorName';

/**
 * One facility being built, upgraded, repaired or demolished: its builder (pick one with +; only one at a
 * time), time left, and a red × to cancel it (with a confirm prompt).
 */
export function ConstructionItem({ construction }: { construction: Construction }) {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const setBuilder = useGameStore((s) => s.setBuilder);
  const cancelBuild = useGameStore((s) => s.cancelBuild);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);

  const def = FACILITIES[construction.facility];
  const repair = construction.repair === true;
  const demolish = construction.demolish === true;
  const upgrade = !repair && !demolish && construction.toLevel > 1;
  const verb = repair ? 'repairing' : demolish ? 'demolishing' : 'building';
  const builder = builderOf(game, construction);
  const left = constructionTurnsLeft(game, construction);
  // A repair with no materials at the base stands still, whoever builds it.
  const stalled = repair ? repairStalledBy(game) : null;
  const time = constructionTime(construction, builder);
  const materialText = (m: Partial<Record<ConstructionMaterial, number>>) =>
    (Object.entries(m) as [ConstructionMaterial, number][])
      .map(([id, n]) => `${n} ${ITEMS[id].name}`)
      .join(', ') || 'nothing';
  const refund = materialText(construction.spent);
  // Anyone who could build it once taken off their other job (a busy one is marked *);
  // free survivors first, then the best Engineering.
  const candidates = sortForJob(
    game,
    orders,
    game.humans.filter(
      (h) =>
        h.id !== builder?.id &&
        canAssignBuilder(takeOffJobs(game, h.id), construction.facility, h.id) === null,
    ),
    'engineering',
    rests,
  );

  return (
    <li
      className="rounded border border-dashed border-accent/60 px-2 py-1 text-xs"
      data-testid="under-construction"
      aria-label={
        repair
          ? `Repairing ${def.name}`
          : demolish
            ? `Demolishing ${def.name}`
            : upgrade
              ? `Upgrading ${def.name} to level ${construction.toLevel}`
              : `Building ${def.name}`
      }
    >
      <div className="flex items-center gap-2">
        <span className="font-medium text-accent">
          {def.name}
          {upgrade && <span className="font-normal"> → level {construction.toLevel}</span>}
          {repair && <span className="font-normal"> · repairing</span>}
          {demolish && (
            <Tip
              content={`Recovers ${materialText(demolitionRefund(game, construction.facility))}.`}
            >
              <span tabIndex={0} className="cursor-help font-normal">
                {' '}
                · demolishing
              </span>
            </Tip>
          )}
        </span>

        {/* Time left (with the Engineering formula on hover) */}
        {left === null ? (
          <span className="text-warn">Paused: needs a builder</span>
        ) : stalled ? (
          <span className="text-warn" data-testid="time-left">
            Waiting: {stalled.replace(/^Needs/, 'needs')}
          </span>
        ) : repair ? (
          <span className="text-muted" data-testid="time-left">
            {duration(left)} left at full pace
          </span>
        ) : (
          <Tip
            content={
              <div className="space-y-0.5 tabular-nums">
                <p className="text-muted">
                  {duration(time.result)} of work with {builder?.info.firstName}
                </p>
                <p className="text-muted">= {time.formula}</p>
                <p>
                  = {time.working} turns = {time.result} turns ({duration(time.result)})
                </p>
              </div>
            }
          >
            <span tabIndex={0} className="cursor-help text-muted" data-testid="time-left">
              {duration(left)} left
            </span>
          </Tip>
        )}

        {/* Cancel */}
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <button
              type="button"
              aria-label={`Cancel ${verb} ${def.name}`}
              disabled={over}
              className="ml-auto rounded px-1 text-danger hover:bg-danger/15 disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
            >
              ×
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim/70" />
            <Dialog.Content className="fixed inset-2 z-50 m-auto h-fit max-h-[calc(100dvh-1rem)] w-auto max-w-sm overflow-y-auto rounded-lg border border-line bg-panel p-4 shadow-xl sm:p-5">
              <Dialog.Title className="text-lg font-semibold">
                Cancel {verb} the {def.name}?
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted">
                {repair
                  ? 'What’s been repaired stays repaired; materials already used are gone.'
                  : demolish
                    ? `The ${def.name} stays standing. Any work done so far is lost.`
                    : `All its materials (${refund}) go back to the base inventory. Any work done so far is lost.`}
              </Dialog.Description>
              <div className="mt-5 flex justify-end gap-3">
                <Dialog.Close asChild>
                  <button type="button" className="px-3 py-1 text-sm text-muted hover:text-ink">
                    Keep {verb}
                  </button>
                </Dialog.Close>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    onClick={() => cancelBuild(construction.facility)}
                    className="rounded bg-danger px-3 py-1 text-sm font-medium text-accent-ink hover:opacity-90"
                  >
                    {repair
                      ? 'Stop repairing'
                      : demolish
                        ? 'Stop demolishing'
                        : 'Cancel construction'}
                  </button>
                </Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* Builder */}
      <div className="mt-1 flex items-center gap-1.5">
        <span className="text-muted">Builder:</span>
        {builder ? (
          <span className="flex items-center gap-1 rounded-full bg-accent/20 py-0.5 pr-1 pl-2 text-ink">
            <SurvivorName human={builder} />
            <button
              type="button"
              disabled={over}
              onClick={() => setBuilder(construction.facility, null)}
              aria-label={`Remove ${fullName(builder)} as builder`}
              className="rounded-full px-1 text-muted hover:text-danger"
            >
              ×
            </button>
          </span>
        ) : (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={`Assign a builder to ${def.name}`}
                disabled={over}
                className="flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-accent leading-none text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:border-line disabled:text-faint disabled:hover:bg-transparent"
              >
                +
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                sideOffset={4}
                align="start"
                className="z-50 min-w-52 rounded border border-line bg-raised p-1 text-sm shadow-lg shadow-scrim/40"
              >
                {candidates.length === 0 ? (
                  <div className="px-2 py-1 text-faint">Nobody available</div>
                ) : (
                  candidates.map(({ human: h, free, resting }) => (
                    <DropdownMenu.Item
                      key={h.id}
                      onSelect={() => setError(setBuilder(construction.facility, h.id))}
                      className="flex cursor-pointer justify-between gap-3 rounded px-2 py-1 outline-none data-highlighted:bg-accent data-highlighted:text-accent-ink"
                    >
                      <span>
                        <SurvivorName human={h} />
                        {!free && <BusyMark resting={resting} />}
                      </span>
                      {!repair && (
                        <span className="opacity-70">
                          {/* Time left with them: work already done carries over to the next builder. */}
                          {duration(
                            Math.max(
                              0,
                              constructionTime(construction, h).result - construction.workDone,
                            ),
                          )}
                        </span>
                      )}
                    </DropdownMenu.Item>
                  ))
                )}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-warn">
          {error}
        </p>
      )}
    </li>
  );
}
