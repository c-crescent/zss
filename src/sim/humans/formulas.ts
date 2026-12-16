import {
  ATTRIBUTES,
  HUMAN_RULES,
  ITEMS,
  PROGRESSION_RULES,
  SKILLS,
  type SkillId,
  type TraitMod,
} from '@/content';
import type { Human } from './human';
import { traitMod, traitSkill } from './traits';

/**
 * Formulas for human values that are calculated rather than stored.
 *
 * Each maximum is written once, in MAX_FORMULAS below, together with how to
 * explain it to the player. The explanation and the number come from the
 * same few lines, so they can never disagree.
 *
 * "Strength" and "Mental" below are attributes (1–20). "Endurance" is a
 * skill value (attribute + up to 80 trained points + traits; see skillValue()).
 */

type Skilled = Pick<Human, 'attributes' | 'trainedSkills' | 'traits'>;

/** A calculated value, plus how it was worked out (shown in tooltips). */
export interface Worked {
  /** The formula in words, e.g. "50 + 5 × Strength". */
  formula: string;
  /** The same formula with this survivor's numbers, e.g. "50 + 5 × 6". */
  working: string;
  result: number;
  /** Unit to show after the result, if any. */
  unit?: string;
}

// Player-facing names, taken from content so renames carry through.
const STRENGTH = ATTRIBUTES.strength.name;
const ENDURANCE = SKILLS.endurance.name;
const MENTAL = ATTRIBUTES.mental.name;

/** Rounds to 2 decimal places, avoiding results like 17.600000000000001. */
const round2 = (n: number) => Math.round(n * 100) / 100;

// ── Maximums ────────────────────────────────────────────────
//
// Health, stamina, hunger and thirst count DOWN: max = fine, 0 = dying,
// exhausted, starving or dehydrated. Everyone starts with them full.
// Stress and trauma count UP from 0 to their max (breaking point).

const BASE_MAX = {
  /** 52 at Strength 1, 90 at Strength 20. */
  health: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `50 + 2 × ${STRENGTH}`,
      working: `50 + 2 × ${strength}`,
      result: 50 + 2 * strength,
    };
  },

  /** 51–130. */
  stamina: (h: Skilled): Worked => {
    const endurance = skillValue(h, 'endurance');
    return {
      formula: `50 + ${ENDURANCE}`,
      working: `50 + ${endurance}`,
      result: 50 + endurance,
    };
  },

  /** 60–98. */
  hunger: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `100 − 2 × ${STRENGTH}`,
      working: `100 − 2 × ${strength}`,
      result: 100 - 2 * strength,
    };
  },

  /** 80–99. */
  thirst: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `100 − ${STRENGTH}`,
      working: `100 − ${strength}`,
      result: 100 - strength,
    };
  },

  /** 4–7. Mental 12 gives 3 + ⌈2.4⌉ = 6. */
  stress: (h: Skilled): Worked => {
    const mental = h.attributes.mental;
    return {
      formula: `3 + ${MENTAL} ÷ 5, rounded up`,
      working: `3 + ⌈${mental} ÷ 5⌉`,
      result: 3 + Math.ceil(mental / 5),
    };
  },

  /** 4–11. */
  trauma: (h: Skilled): Worked => {
    const endurance = skillValue(h, 'endurance');
    return {
      formula: `3 + ${ENDURANCE} ÷ 10, rounded up`,
      working: `3 + ⌈${endurance} ÷ 10⌉`,
      result: 3 + Math.ceil(endurance / 10),
    };
  },

  /** Max carry weight, in kg: 6 kg at Strength 1, 25 kg at Strength 20. */
  encumbrance: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `5 + ${STRENGTH}`,
      working: `5 + ${strength}`,
      result: 5 + strength,
      unit: 'kg',
    };
  },
} as const;

/**
 * A maximum with the survivor's traits added (their `mod`, a flat number):
 * the working shows it as one more term, and the result never drops below 1.
 */
const withTraits =
  (stat: keyof typeof BASE_MAX, mod?: TraitMod) =>
  (h: Skilled): Worked => {
    const base = BASE_MAX[stat](h);
    const delta = mod ? Math.max(1 - base.result, traitMod(h, mod)) : 0;
    if (delta === 0) return base;
    return {
      ...base,
      formula: `${base.formula} + traits`,
      working: `${base.working} ${delta > 0 ? '+' : '−'} ${Math.abs(delta)}`,
      result: base.result + delta,
    };
  };

export const MAX_FORMULAS = {
  health: withTraits('health', 'maxHealth'),
  stamina: withTraits('stamina', 'maxStamina'),
  hunger: withTraits('hunger'),
  thirst: withTraits('thirst'),
  stress: withTraits('stress', 'maxStress'),
  trauma: withTraits('trauma', 'maxTrauma'),
  encumbrance: withTraits('encumbrance', 'carry'),
} as const;

export type MaxFormula = keyof typeof MAX_FORMULAS;

/** Statistics stored on a human that have a maximum. */
export type CappedStat = Exclude<MaxFormula, 'encumbrance'>;

export const CAPPED_STATS: readonly CappedStat[] = [
  'health',
  'stamina',
  'hunger',
  'thirst',
  'stress',
  'trauma',
];

/** The maximum of a statistic. */
export function statMax(human: Skilled, stat: MaxFormula): number {
  return MAX_FORMULAS[stat](human).result;
}

/** The maximum of a statistic, with its working (for tooltips). */
export function explainMax(human: Skilled, stat: MaxFormula): Worked {
  return MAX_FORMULAS[stat](human);
}

// Shorthands, for readability at call sites.
export const maxHealth = (h: Skilled) => statMax(h, 'health');
export const maxStamina = (h: Skilled) => statMax(h, 'stamina');
export const maxHunger = (h: Skilled) => statMax(h, 'hunger');
export const maxThirst = (h: Skilled) => statMax(h, 'thirst');
export const maxStress = (h: Skilled) => statMax(h, 'stress');
export const maxTrauma = (h: Skilled) => statMax(h, 'trauma');
/** Max carry weight (kg). */
export const encumbranceCapacity = (h: Skilled) => statMax(h, 'encumbrance');

// ── Other formulas ──────────────────────────────────────────

/**
 * Experience needed to go from `level` to `level + 1`: the same at every
 * level (PROGRESSION_RULES.experiencePerLevel, 100).
 */
export function experienceToNextLevel(_level: number): number {
  return PROGRESSION_RULES.experiencePerLevel;
}

/**
 * A skill's value: its linked attribute plus the ranks trained in it, plus
 * the survivor's traits. At least HUMAN_RULES.skills.min (1). The maximum
 * (100) holds for everything but a trait's bonus, which goes on top of it, so
 * a gifted survivor can pass 100. A trait's penalty counts before the maximum.
 * `weaponBonus` is what an equipped weapon adds (see effectiveSkill).
 */
export function skillValue(human: Skilled, skill: SkillId, weaponBonus = 0): number {
  const { min, max } = HUMAN_RULES.skills;
  const trait = traitSkill(human, skill);
  const capped = Math.min(
    max,
    human.attributes[SKILLS[skill].attribute] +
      human.trainedSkills[skill] +
      weaponBonus +
      Math.min(0, trait),
  );
  return Math.max(min, capped + Math.max(0, trait));
}

/** Most points a skill can have trained: skill max − attribute max (100 − 20 = 80). */
export const MAX_TRAINED_RANKS = HUMAN_RULES.skills.max - HUMAN_RULES.attributes.max;

/** Total weight (kg) of everything in a survivor's inventory. */
export function carriedWeight(human: Pick<Human, 'inventory'>): number {
  return round2(
    human.inventory.reduce((sum, stack) => sum + ITEMS[stack.item].weight * stack.quantity, 0),
  );
}

/**
 * Over-encumbered: carrying more than their capacity. They can't travel
 * (be sent on a mission, leave a location or flee) until they put something
 * down, but can still rest and build at the base.
 */
export function isOverEncumbered(
  human: Pick<Human, 'inventory' | 'attributes' | 'trainedSkills' | 'traits'>,
): boolean {
  return carriedWeight(human) > encumbranceCapacity(human);
}

/** Why a survivor can't travel because of their load, or null if they can. */
export function tooHeavyToTravel(
  human: Pick<Human, 'inventory' | 'attributes' | 'trainedSkills' | 'traits' | 'info'>,
): string | null {
  if (!isOverEncumbered(human)) return null;
  return `${human.info.firstName} is carrying too much to travel (${carriedWeight(human)}/${encumbranceCapacity(human)} kg).`;
}

/**
 * The levels a random survivor met in `week` (1-based) can have, inclusive:
 * the range starts at PROGRESSION_RULES.randomSurvivorLevel in week 1 and
 * grows one level a week, the top first, then the bottom (1–2, 1–3, 2–3, 2–4...).
 */
export function randomSurvivorLevels(week: number): { min: number; max: number } {
  const start = PROGRESSION_RULES.randomSurvivorLevel;
  const w = Math.max(1, Math.floor(week));
  return { min: start.min + Math.floor((w - 1) / 2), max: start.max + Math.floor(w / 2) };
}
