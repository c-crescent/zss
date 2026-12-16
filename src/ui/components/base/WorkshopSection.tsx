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
import { Icon } from '../../art/Icon';
import { busyTitle, busyWord } from '../survivors/busy';
import { SurvivorName } from '../survivors/SurvivorName';
import { WorkshopDialog } from './WorkshopDialog';
import { ButtonTip } from '../ButtonTip';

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
    <h3 className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-muted">
      <span className="flex items-center gap-2 text-xl text-ink">
        <Icon name="weapon" />
        Workshop
      </span>
      {hasWorkshop(game) && !job && <WorkshopDialog />}
    </h3>
  );

  if (!hasWorkshop(game)) {
    return (
      <section aria-label="Workshop" className="border-t border-hair pt-1 pb-3 first:border-t-0">
        {heading}
        <p className="text-muted">
          Build a {FACILITIES[WORKSHOP_RULES.facility].name} to craft weapons and ammo.
        </p>
      </section>
    );
  }

  if (!job) {
    return (
      <section aria-label="Workshop" className="border-t border-hair pt-1 pb-3 first:border-t-0">
        {heading}
        <p className="text-muted">Nothing being crafted.</p>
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
    <section aria-label="Workshop" className="border-t border-hair pt-1 pb-3 first:border-t-0">
      {heading}
      <div className="flex flex-wrap items-center gap-2">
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
              className="field min-w-0 flex-1"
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
                  {busyWord({ free, resting })}
                </option>
              ))}
            </select>
          </>
        )}
        <ButtonTip
          content={'Stop crafting; the materials go back to base storage'}
          disabled={over}
          className="ml-auto inline-flex"
        >
          <button type="button" disabled={over} onClick={cancel} className="btn btn-sm btn-line">
            Cancel
          </button>
        </ButtonTip>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-warn">
          {error}
        </p>
      )}
    </section>
  );
}
