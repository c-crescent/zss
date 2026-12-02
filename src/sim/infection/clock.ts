import type { Human } from '../humans';

/**
 * The infection countdown, derived from the bite (docs/infection.md). Only
 * `bittenAtTurn`, `incubation` and the paused turns are stored; elapsed time,
 * stage and progress are worked out here so they can never drift apart.
 */

export type InfectionStage = 'bitten' | 'feverish' | 'critical';

export interface InfectionClock {
  /** Turns the countdown has actually run: time since the bite, less the paused turns. */
  elapsed: number;
  /** Turns until they turn (0 or less: now). */
  turnsLeft: number;
}

/** True if the survivor has a bite working in them. */
export const isInfected = (human: Pick<Human, 'infection'>): boolean => human.infection !== null;

/** The countdown at turn `now` (GameState.turnsElapsed), or null if not infected. */
export function infectionClock(
  human: Pick<Human, 'infection'>,
  now: number,
): InfectionClock | null {
  const i = human.infection;
  if (!i) return null;
  const elapsed = Math.max(0, now - i.bittenAtTurn - i.suppressedTotal);
  return { elapsed, turnsLeft: i.incubation - elapsed };
}

/**
 * The stage after `elapsed` of `incubation` turns: Bitten (under a third gone),
 * Feverish (a third up to two thirds) or Critical (two thirds or more).
 */
export function stageForElapsed(elapsed: number, incubation: number): InfectionStage {
  if (elapsed * 3 < incubation) return 'bitten';
  if (elapsed * 3 < incubation * 2) return 'feverish';
  return 'critical';
}

/** The stage at turn `now`; null if not infected. */
export function infectionStage(
  human: Pick<Human, 'infection'>,
  now: number,
): InfectionStage | null {
  const clock = infectionClock(human, now);
  const i = human.infection;
  if (!clock || !i) return null;
  return stageForElapsed(clock.elapsed, i.incubation);
}

/** How much of the countdown has run, 0 to 1: what the infection bar shows. Null if not infected. */
export function infectionProgress(human: Pick<Human, 'infection'>, now: number): number | null {
  const clock = infectionClock(human, now);
  const i = human.infection;
  if (!clock || !i) return null;
  return Math.min(1, clock.elapsed / i.incubation);
}

/** True while an antibiotic has the countdown paused. */
export const isSuppressed = (human: Pick<Human, 'infection'>): boolean =>
  (human.infection?.suppressedFor ?? 0) > 0;

/** True once the infection is Critical: too sick to fight, work, or be sent out. */
export const isTooSick = (human: Pick<Human, 'infection'>, now: number): boolean =>
  infectionStage(human, now) === 'critical';

/** Why a Critical survivor can't take a job, or null. */
export function tooSickReason(
  human: Pick<Human, 'infection' | 'info'>,
  now: number,
): string | null {
  return isTooSick(human, now) ? `${human.info.firstName} is too sick.` : null;
}
