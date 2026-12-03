import {
  COMBAT_RULES,
  HORDE_TRAIT_RULES,
  INFECTION_RULES,
  INFECTION_SITES,
  type InfectionSite,
} from '@/content';
import { skillValue, traitMod, withPercent, type Human } from '../humans';
import { addLog } from '../log';
import { createRng } from '../rng';
import { deriveSeed, STREAMS } from '../seed';
import type { GameState } from '../state';
import { HOURS_PER_TURN } from '../time';

/**
 * Bites (docs/infection.md). When a survivor takes damage from the dead, the
 * caller makes one `rollBite` for them right after the damage lands. Only the
 * dead bite: raids and hostile survivors never call this.
 *
 * Bites draw from their own stream (`infection/turn<n>/<id>`), never the
 * turns stream, so adding them changes nothing else in a seed's run.
 */

/** What hurt a survivor, as far as a bite is concerned. */
export interface Wound {
  /** The horde's threat when it hurt them (its tier is threat ÷ COMBAT_RULES.threatPerTier). */
  threat: number;
  /** The health they actually lost (this turn, from the dead). */
  damage: number;
  /** True if they fought bare-handed: up close, so likelier. */
  closeQuarters?: boolean;
  /** True if the horde carried plague: bites 50% more likely (HORDE_TRAIT_RULES.plague). */
  plague?: boolean;
  /** Where it happened, if at a location (for the log). */
  locationId?: string;
}

/**
 * The bite chance in percent, a whole number between the minimum and
 * maximum. Tier points × tier risk, plus a point per damagePerPoint damage,
 * plus close quarters, minus a point per enduranceDivisor of Endurance.
 */
export function biteChance(human: Human, wound: Wound): number {
  const r = INFECTION_RULES.bite;
  const tierPoints = wound.threat / COMBAT_RULES.threatPerTier;
  const raw =
    tierPoints * r.tierRisk +
    Math.floor(wound.damage / r.damagePerPoint) +
    // Keeps Distance: fighting bare-handed adds nothing.
    (wound.closeQuarters && traitMod(human, 'ignoreCloseQuarters') === 0 ? r.closeQuarters : 0) -
    Math.floor(skillValue(human, 'endurance') / r.enduranceDivisor) +
    traitMod(human, 'biteChance'); // Strong and Weak Immune
  const scaled = wound.plague ? raw * HORDE_TRAIT_RULES.plague.biteMultiplier : raw;
  return Math.min(r.maxChance, Math.max(r.minChance, Math.floor(scaled)));
}

/** Incubation in turns for a bite on `site`, from a base roll and the survivor's Endurance. */
export function incubationTurns(
  roll: number,
  endurance: number,
  site: InfectionSite,
  /** The survivor's trait change (Strong and Weak Immune), in percent. */
  percent = 0,
): number {
  const i = INFECTION_RULES.incubation;
  const turns = Math.max(
    1,
    withPercent(roll + Math.floor(endurance / i.enduranceDivisor), percent),
  );
  if (site !== 'body') return turns;
  const kept = Math.floor(Math.round(turns * (1 - i.bodyReduction) * 1e6) / 1e6);
  return Math.max(i.minIncubation, kept);
}

/** "about 3 days", or "about 18 hours" under a day. */
export function timeLeftText(turns: number): string {
  const hours = Math.max(0, turns) * HOURS_PER_TURN;
  if (hours < 24) return `about ${hours} hours`;
  const days = Math.round(hours / 24);
  return `about ${days} ${days === 1 ? 'day' : 'days'}`;
}

/**
 * Rolls a bite for `human` (a draft human in `draft`) after a wound. Does
 * nothing for someone already infected, dead, or who lost no health. On a
 * hit, infects them (site, then incubation, from the same stream) and logs
 * it. Returns whether they were bitten.
 *
 * The stream is per survivor per turn, drawn in this order: the roll, then
 * (on a hit) the site, then the incubation. Callers must make at most one
 * roll per survivor per turn, adding up all that turn's damage first.
 */
export function rollBite(draft: GameState, human: Human, wound: Wound): boolean {
  if (human.infection || human.stats.health <= 0 || wound.damage <= 0) return false;
  const turn = draft.turnsElapsed;
  const rng = createRng(deriveSeed(draft.seed, `${STREAMS.infection}/turn${turn}/${human.id}`));
  const chance = biteChance(human, wound);
  if (rng.int(0, 99) >= chance) return false;

  const site = rng.pickWeighted(INFECTION_SITES, (s) => INFECTION_RULES.siteWeights[s]);
  const i = INFECTION_RULES.incubation;
  const incubation = incubationTurns(
    rng.int(i.min, i.max),
    skillValue(human, 'endurance'),
    site,
    traitMod(human, 'incubationPercent'),
  );
  human.infection = {
    bittenAtTurn: turn,
    incubation,
    site,
    cutAttempted: false,
    cleanAttempted: false,
    suppressedFor: 0,
    suppressedTotal: 0,
  };
  addLog(draft, {
    turn,
    tone: 'danger',
    message: `${human.info.firstName} was bitten ${site === 'body' ? 'in the side' : `on the ${site}`}. ${capitalise(timeLeftText(incubation))}.`,
    ...(wound.locationId ? { locationId: wound.locationId } : {}),
  });
  return true;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
