import { INFECTION_RULES } from '@/content';
import {
  infectionClock,
  infectionProgress,
  infectionStage,
  isSuppressed,
  type Human,
  type InfectionStage,
} from '@/sim';
import { duration } from './format';
import { BITE_SITE_PHRASE, INFECTION_STAGE_LABEL } from './labels';

/**
 * Wording for an infection (docs/infection.md): the numbers all come from
 * the sim's clock; this only turns them into text for the bar, chip and tips.
 */

export interface InfectionSummary {
  stage: InfectionStage;
  stageLabel: string;
  /** 0 to 1, what the bar shows. */
  progress: number;
  paused: boolean;
  /** "Bitten on the leg" */
  site: string;
  /** "about 2 days left", or what to say once it is down to the last turn. */
  timeLeft: string;
  /** Screen-reader text for the bar: "Infection: Feverish, about 2 days left". */
  label: string;
  /** The working shown in the tooltip. */
  working: string;
}

/** The infection of `human` at turn `now`, as text; null if they aren't infected. */
export function infectionSummary(human: Human, now: number): InfectionSummary | null {
  const clock = infectionClock(human, now);
  const stage = infectionStage(human, now);
  const progress = infectionProgress(human, now);
  const infection = human.infection;
  if (!clock || !stage || progress === null || !infection) return null;

  const paused = isSuppressed(human);
  const stageLabel = INFECTION_STAGE_LABEL[stage];
  const turnsLeft = Math.max(0, clock.turnsLeft);
  const timeLeft =
    turnsLeft === 0 ? 'turns when this turn ends' : `about ${duration(turnsLeft)} left`;
  const percent = Math.round(progress * 100);
  const cap = INFECTION_RULES.antibiotics.maxSuppressedTotal;
  return {
    stage,
    stageLabel,
    progress,
    paused,
    site: `Bitten ${BITE_SITE_PHRASE[infection.site]}`,
    timeLeft,
    label: `Infection: ${stageLabel}${paused ? ', paused' : ''}, ${timeLeft}`,
    working:
      `${clock.elapsed} of ${infection.incubation} turns elapsed (${percent}%), ${stageLabel}; ` +
      `${turnsLeft} turns, ${duration(turnsLeft)} left; ` +
      `paused ${infection.suppressedTotal} of ${cap}`,
  };
}
