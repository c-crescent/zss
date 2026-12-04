import { useState } from 'react';
import { FACILITIES, FACILITY_EFFECTS } from '@/content';
import {
  attributeChance,
  canTrain,
  experienceToNextLevel,
  facilityLevel,
  fullName,
  humansAtBase,
  sortForJob,
  takeOffJobs,
  trainsAttributes,
} from '@/sim';
import { useGameOver, useGameStore } from '@/store/gameStore';
import { busyTitle } from '../survivors/BusyMark';
import { SurvivorName } from '../survivors/SurvivorName';
import { whole, wholeXp } from '../../format';

const SELECT =
  'rounded border border-line bg-raised px-1.5 py-0.5 text-xs text-ink disabled:cursor-not-allowed disabled:text-faint';

/**
 * In the base panel: the Training Area, once built. One survivor at the base
 * trains at a time (a standing job): 3× the stamina a turn for twice the
 * experience per point; at level 2, a chance each turn to raise an attribute.
 */
export function TrainingSection() {
  const game = useGameStore((s) => s.game);
  const orders = useGameStore((s) => s.orders);
  const rests = useGameStore((s) => s.rests);
  const assign = useGameStore((s) => s.setTrainee);
  const over = useGameOver();
  const [error, setError] = useState<string | null>(null);
  const fx = FACILITY_EFFECTS.trainingArea;
  const heading = (
    <h4 className="mb-1 flex justify-between text-xs tracking-wide text-muted uppercase">
      Training
      <span className="normal-case">
        {fx.staminaMultiplier}× stamina, {fx.staminaMultiplier * fx.experienceMultiplier}×
        experience
      </span>
    </h4>
  );

  if (facilityLevel(game, 'trainingArea') === 0) {
    return (
      <section aria-label="Training">
        {heading}
        <p className="text-xs text-faint">Build a {FACILITIES.trainingArea.name} to train.</p>
      </section>
    );
  }

  const trainee = game.humans.find((h) => h.id === game.base.traineeId);
  if (trainee) {
    const chance = trainsAttributes(game) ? attributeChance(trainee) : null;
    return (
      <section aria-label="Training">
        {heading}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <SurvivorName human={trainee} />
          <span className="text-muted">
            is training
            {chance &&
              ` · ${whole(chance.result)}% chance of +1 attribute a turn (${chance.formula})`}
          </span>
          <button
            type="button"
            disabled={over}
            onClick={() => setError(assign(null))}
            aria-label={`Stop ${fullName(trainee)} training`}
            className="rounded px-1.5 text-muted hover:text-danger disabled:cursor-not-allowed"
          >
            Stop
          </button>
        </div>
      </section>
    );
  }

  // Each option shows level and experience at a glance. Free survivors first; a busy one (marked *) can be picked and is taken off their job.
  const candidates = sortForJob(
    game,
    orders,
    humansAtBase(game).filter((h) => canTrain(takeOffJobs(game, h.id), h.id) === null),
    undefined,
    rests,
  );
  return (
    <section aria-label="Training">
      {heading}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <label className="flex items-center gap-1.5">
          <span className="text-muted">Trainee</span>
          <select
            className={SELECT}
            disabled={over || candidates.length === 0}
            value=""
            onChange={(e) => setError(assign(e.target.value))}
          >
            <option value="">{candidates.length === 0 ? 'Nobody free' : 'Pick a survivor…'}</option>
            {candidates.map(({ human: h, free, resting }) => (
              <option key={h.id} value={h.id} title={busyTitle({ free, resting })}>
                {fullName(h)} · Lv {h.stats.level} · {wholeXp(h.stats.experience)}/
                {experienceToNextLevel(h.stats.level)} XP
                {free ? '' : ' *'}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-warn">
          {error}
        </p>
      )}
    </section>
  );
}
