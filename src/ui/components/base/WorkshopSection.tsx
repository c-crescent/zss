import { useState } from 'react';
import { FACILITIES, ITEMS, WORKSHOP_RULES } from '@/content';
import {
  canAssignCrafter,
  craftingTurnsLeft,
  crafterOf,
  fullName,
  hasWorkshop,
  humansAtBase,
  recipeFor,
  workshopLevel,
  sortForJob,
  takeOffJobs,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { duration } from '../../format';
import { busyTitle } from '../survivors/BusyMark';
import { SurvivorName } from '../survivors/SurvivorName';
import { WorkshopDialog } from './WorkshopDialog';

const SELECT =
  'rounded border border-line bg-raised px-1.5 py-0.5 text-xs text-ink disabled:cursor-not-allowed disabled:text-faint';

/**
 * In the base panel: the Workshop, once built. Shows what's being crafted
 * (who, time left, Cancel; a crafter picker if theirs is gone), or a
 * "Craft…" button that opens the crafting panel (WorkshopDialog).
 */
export function WorkshopSection() {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const cancel = useGameStore((s) => s.cancelCrafting);
  const assign = useGameStore((s) => s.assignCrafter);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);
  const job = game.base.crafting;
  const heading = (
    <h4 className="mb-1 flex items-center justify-between text-xs tracking-wide text-muted uppercase">
      Workshop
      {hasWorkshop(game) && !job && <WorkshopDialog />}
    </h4>
  );

  if (!hasWorkshop(game)) {
    return (
      <section aria-label="Workshop">
        {heading}
        <p className="text-xs text-faint">
          Build a {FACILITIES[WORKSHOP_RULES.facility].name} to craft weapons and ammo.
        </p>
      </section>
    );
  }

  if (!job) {
    return (
      <section aria-label="Workshop">
        {heading}
        <p className="text-xs text-faint">Nothing being crafted.</p>
      </section>
    );
  }

  const crafter = crafterOf(game);
  const left = craftingTurnsLeft(game);
  const makes = recipeFor(job.item, workshopLevel(game))?.makes ?? 1;
  const what = `${ITEMS[job.item].name}${makes > 1 ? ` ×${makes}` : ''}`;
  const candidates = crafter
    ? []
    : sortForJob(
        game,
        orders,
        humansAtBase(game).filter((h) => canAssignCrafter(takeOffJobs(game, h.id), h.id) === null),
        'engineering',
        rests,
      );

  return (
    <section aria-label="Workshop">
      {heading}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {crafter ? (
          <>
            <SurvivorName human={crafter} />
            <span className="text-muted">
              is crafting {what}
              {left !== null && ` · ${duration(left)} left`}
            </span>
          </>
        ) : (
          <>
            <span className="text-muted">{what} · waiting for a crafter</span>
            <select
              aria-label="Crafter"
              className={SELECT}
              disabled={over || candidates.length === 0}
              value=""
              onChange={(e) => setError(assign(e.target.value))}
            >
              <option value="">
                {candidates.length === 0 ? 'Nobody free' : 'Pick a crafter…'}
              </option>
              {candidates.map(({ human: h, free, resting }) => (
                <option key={h.id} value={h.id} title={busyTitle({ free, resting })}>
                  {fullName(h)}
                  {free ? '' : ' *'}
                </option>
              ))}
            </select>
          </>
        )}
        <button
          type="button"
          disabled={over}
          onClick={cancel}
          title="Stop crafting; the materials go back to base storage"
          className="rounded px-1.5 text-muted hover:text-danger disabled:cursor-not-allowed"
        >
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-warn">
          {error}
        </p>
      )}
    </section>
  );
}
