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
import { FacilityArt } from '../../art/FacilityArt';
import { Icon } from '../../art/Icon';
import { duration } from '../../format';
import { AskDialog } from '../AskDialog';
import { Tip } from '../Tip';
import { BusyMark } from '../survivors/BusyMark';
import { SurvivorName } from '../survivors/SurvivorName';

/**
 * One facility being built, upgraded, repaired or demolished, as a room under
 * amber tape: its time left, its builder (only one at a time) and a × to
 * cancel it (with a confirm prompt).
 */
export function ConstructionItem({ construction }: { construction: Construction }) {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const setBuilder = useGameStore((s) => s.setBuilder);
  const cancelBuild = useGameStore((s) => s.cancelBuild);
  const over = useGameOver();
  const [asking, setAsking] = useState(false);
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
      className="flex flex-col border-3 border-home bg-panel"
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
      <div className="hazard relative h-24 overflow-hidden">
        <FacilityArt id={construction.facility} wide />
        <div className="absolute top-0 left-0 z-2 max-w-[calc(100%-2.75rem)] px-2.5 pt-0.5 pb-1 caption">
          <h4 className="text-lg">{def.name}</h4>
          {upgrade && (
            <p className="text-sm leading-tight font-bold">to level {construction.toLevel}</p>
          )}
          {repair && <p className="text-sm leading-tight font-bold">repairing</p>}
          {demolish && (
            <Tip
              content={`Recovers ${materialText(demolitionRefund(game, construction.facility))}.`}
            >
              <p tabIndex={0} className="cursor-help text-sm leading-tight font-bold">
                demolishing
              </p>
            </Tip>
          )}
        </div>
        <button
          type="button"
          aria-label={`Cancel ${verb} ${def.name}`}
          disabled={over}
          onClick={() => setAsking(true)}
          className="absolute top-0 right-0 z-2 grid h-9 w-9 place-items-center bg-surface text-ink enabled:hover:bg-blood disabled:text-faint pointer-coarse:h-11 pointer-coarse:w-11"
        >
          <Icon name="close" />
        </button>
      </div>

      <div className="px-2.5 pt-1.5 text-sm">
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
      </div>

      {/* Builder */}
      <div className="mt-auto flex items-center gap-2 px-2.5 pt-1 pb-2">
        {builder ? (
          <span className="flex min-w-0 flex-1 items-stretch bg-warn font-bold text-accent-ink pointer-coarse:min-h-11">
            <span className="flex-1 self-center truncate px-2.5 py-1.5">
              <span className="sr-only">Builder: </span>
              <SurvivorName human={builder} />
            </span>
            <button
              type="button"
              disabled={over}
              onClick={() => setBuilder(construction.facility, null)}
              aria-label={`Remove ${fullName(builder)} as builder`}
              className="grid w-9 shrink-0 place-items-center hover:bg-accent pointer-coarse:w-11"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
          </span>
        ) : (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={`Assign a builder to ${def.name}`}
                disabled={over}
                className="btn btn-sm flex-1"
              >
                <Icon name="plus" />
                Pick a builder
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                sideOffset={4}
                collisionPadding={8}
                align="start"
                className="menu max-h-(--radix-dropdown-menu-content-available-height) min-w-64"
              >
                {candidates.length === 0 ? (
                  <div className="px-3 py-3 text-muted">Nobody available</div>
                ) : (
                  candidates.map(({ human: h, free, resting }) => (
                    <DropdownMenu.Item
                      key={h.id}
                      onSelect={() => setError(setBuilder(construction.facility, h.id))}
                      className="menu-item"
                    >
                      <span className="flex-1">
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
        <p role="alert" className="px-2.5 pb-2 text-sm text-warn">
          {error}
        </p>
      )}

      <AskDialog
        open={asking}
        onOpenChange={setAsking}
        danger
        title={`Cancel ${verb} the ${def.name}?`}
        description={
          repair
            ? 'What’s been repaired stays repaired; materials already used are gone.'
            : demolish
              ? `The ${def.name} stays standing. Any work done so far is lost.`
              : `All its materials (${refund}) go back to the base inventory. Any work done so far is lost.`
        }
        actions={
          <>
            <button type="button" className="btn btn-line" onClick={() => setAsking(false)}>
              Keep {verb}
            </button>
            <button
              type="button"
              className="btn btn-red"
              onClick={() => cancelBuild(construction.facility)}
            >
              {repair ? 'Stop repairing' : demolish ? 'Stop demolishing' : 'Cancel construction'}
            </button>
          </>
        }
      />
    </li>
  );
}
