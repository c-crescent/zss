import { INFECTION_RULES } from '@/content';
import { removeSurvivor } from '../deaths';
import { maxStress, maxTrauma, relationshipTier, type Human } from '../humans';
import { addLog } from '../log';
import type { GameState } from '../state';
import { timeLeftText } from './bite';
import { infectionClock, stageForElapsed } from './clock';

/**
 * Turn phase `advanceInfections` (docs/infection.md), once a turn for every
 * infected survivor wherever they are:
 *   1. an antibiotic's pause uses up a turn (the clock does not move);
 *   2. otherwise the countdown runs: a new stage is logged, and Friends or
 *      better at the same place are shaken when the fever starts;
 *   3. someone about to be Critical is taken off their job at the base (a
 *      Critical survivor can't work);
 *   4. at the end of the countdown they turn: they are exiled (never an
 *      attack), and those at the same place who were close grieve.
 * The bite turn itself is elapsed 0, so nobody turns or changes stage on it.
 */

/** The cause written to `fallen` for an exile. */
export const EXILED_CAUSE = 'Exiled after a bite';

/** Where a survivor is, for "at the same place": their mission's group, or the base. */
export const placeOf = (draft: GameState, id: string) =>
  draft.missions.find((m) => m.humanIds.includes(id))?.id ?? 'base';

export function advanceInfections(draft: GameState): void {
  const now = draft.turnsElapsed;
  for (const id of draft.humans.filter((h) => h.infection).map((h) => h.id)) {
    const human = draft.humans.find((h) => h.id === id);
    const infection = human?.infection;
    if (!human || !infection) continue;
    const name = human.info.firstName;

    const paused = infection.suppressedFor > 0;
    if (paused) {
      infection.suppressedFor -= 1;
      infection.suppressedTotal += 1;
    }
    const clock = infectionClock(human, now);
    if (!clock) continue;

    // A new stage (not while paused, and never on the bite turn).
    if (!paused && clock.elapsed > 0 && clock.turnsLeft > 0) {
      const stage = stageForElapsed(clock.elapsed, infection.incubation);
      if (stage !== stageForElapsed(clock.elapsed - 1, infection.incubation)) {
        const left = capitalise(timeLeftText(clock.turnsLeft));
        if (stage === 'feverish') {
          addLog(draft, {
            turn: now,
            tone: 'warn',
            message: `${name} has a fever. ${left} left.`,
          });
          shakeFriends(draft, human);
        } else {
          addLog(draft, {
            turn: now,
            tone: 'danger',
            message: `${name} is critical and can no longer work. ${left} left.`,
          });
        }
      }
    }

    if (clock.turnsLeft <= 0) {
      turn(draft, human);
      continue;
    }

    // Next turn's stage: a Critical survivor can't keep a job at the base.
    const nextElapsed = clock.elapsed + (infection.suppressedFor > 0 ? 0 : 1);
    if (stageForElapsed(nextElapsed, infection.incubation) === 'critical') {
      relieveOfJobs(draft, human.id);
    }
  }
}

/** Friends or better at the same place as `sick`: +stress once, when the fever starts. */
function shakeFriends(draft: GameState, sick: Human): void {
  const stress = INFECTION_RULES.stages.feverishStressForFriends;
  for (const other of draft.humans) {
    if (other.id === sick.id || placeOf(draft, other.id) !== placeOf(draft, sick.id)) continue;
    if (!isCloseTo(other, sick.id)) continue;
    other.stats.stress = Math.min(maxStress(other), other.stats.stress + stress);
  }
}

/** True if `human` feels Friend or better towards `towards`. */
function isCloseTo(human: Human, towards: string): boolean {
  const tier = relationshipTier(human.info.relationships[towards] ?? 0).name;
  return tier in INFECTION_RULES.grief;
}

/** Takes a survivor off the builder, cook, crafter and trainee jobs at the base. */
function relieveOfJobs(draft: GameState, id: string): void {
  for (const c of draft.base.construction) if (c.builderId === id) c.builderId = null;
  if (draft.base.cooking?.cookId === id) draft.base.cooking = null;
  if (draft.base.crafting?.crafterId === id) draft.base.crafting.crafterId = null;
  if (draft.base.traineeId === id) draft.base.traineeId = null;
}

/**
 * The countdown has run out: they turn. Those at the same place grieve by how
 * close they were (INFECTION_RULES.grief), then the survivor is exiled: gone
 * for good, belongings left behind, recorded in `fallen`.
 */
function turn(draft: GameState, sick: Human): void {
  const grief = INFECTION_RULES.grief;
  for (const other of draft.humans) {
    if (other.id === sick.id || placeOf(draft, other.id) !== placeOf(draft, sick.id)) continue;
    const tier = relationshipTier(other.info.relationships[sick.id] ?? 0).name;
    if (!(tier in grief)) continue;
    const felt = grief[tier as keyof typeof grief];
    other.stats.trauma = Math.min(maxTrauma(other), other.stats.trauma + felt.trauma);
    other.stats.stress = Math.min(maxStress(other), other.stats.stress + felt.stress);
  }
  removeSurvivor(
    draft,
    sick,
    EXILED_CAUSE,
    (name, place) => `${name} was bitten, and has been exiled from ${place}.`,
  );
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
