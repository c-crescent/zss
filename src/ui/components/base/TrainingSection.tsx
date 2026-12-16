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
import { Icon } from '../../art/Icon';
import { busyTitle, busyWord } from '../survivors/busy';
import { SurvivorName } from '../survivors/SurvivorName';
import { whole, wholeXp } from '../../format';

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
    <h3 className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-muted">
      <span className="flex items-center gap-2 text-xl text-ink">
        <Icon name="fight" />
        Training
      </span>
      <span className="font-sans text-sm font-semibold">
        {fx.staminaMultiplier}× stamina, {fx.staminaMultiplier * fx.experienceMultiplier}×
        experience
      </span>
    </h3>
  );

  if (facilityLevel(game, 'trainingArea') === 0) {
    return (
      <section aria-label="Training" className="border-t border-hair pt-1 pb-3 first:border-t-0">
        {heading}
        <p className="text-muted">Build a {FACILITIES.trainingArea.name} to train.</p>
      </section>
    );
  }

  const trainee = game.humans.find((h) => h.id === game.base.traineeId);
  if (trainee) {
    const chance = trainsAttributes(game) ? attributeChance(trainee) : null;
    return (
      <section aria-label="Training" className="border-t border-hair pt-1 pb-3 first:border-t-0">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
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
            className="ml-auto btn btn-sm btn-line"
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
    <section aria-label="Training" className="border-t border-hair pt-1 pb-3 first:border-t-0">
      {heading}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex w-full items-center gap-2">
          <span className="text-muted">Trainee</span>
          <select
            className="field min-w-0 flex-1"
            disabled={over || candidates.length === 0}
            value=""
            onChange={(e) => setError(assign(e.target.value))}
          >
            <option value="">{candidates.length === 0 ? 'Nobody free' : 'Pick a survivor…'}</option>
            {candidates.map(({ human: h, free, resting }) => (
              <option key={h.id} value={h.id} title={busyTitle({ free, resting })}>
                {fullName(h)} · Lv {h.stats.level} · {wholeXp(h.stats.experience)}/
                {experienceToNextLevel(h.stats.level)} XP
                {busyWord({ free, resting })}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-warn">
          {error}
        </p>
      )}
    </section>
  );
}
