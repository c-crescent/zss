import { ATTRIBUTES, HUMAN_RULES, ITEMS, PROGRESSION_RULES, SKILLS, type SkillId } from '@/content';
import type { Human } from './human';

/**
 * Formulas for human values that are calculated rather than stored.
 *
 * Each maximum is written once, in MAX_FORMULAS below, together with how to
 * explain it to the player. The explanation and the number come from the
 * same few lines, so they can never disagree.
 *
 * "Strength" below is the attribute (1–10). "Endurance", "Fortitude" and
 * "Carry" are skill values (1–30: attribute + trained ranks; see skillValue()).
 */

type Skilled = Pick<Human, 'attributes' | 'trainedSkills'>;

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
const FORTITUDE = SKILLS.fortitude.name;
const CARRY = SKILLS.carry.name;

/** Rounds to 2 decimal places, avoiding results like 17.600000000000001. */
const round2 = (n: number) => Math.round(n * 100) / 100;

// ── Maximums ────────────────────────────────────────────────
//
// Health, stamina, hunger and thirst count DOWN: max = fine, 0 = dying,
// exhausted, starving or dehydrated. Everyone starts with them full.
// Stress and trauma count UP from 0 to their max (breaking point).

export const MAX_FORMULAS = {
  /** 55 at Strength 1, 100 at Strength 10. */
  health: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `50 + 5 × ${STRENGTH}`,
      working: `50 + 5 × ${strength}`,
      result: 50 + 5 * strength,
    };
  },

  /** 51–80. */
  stamina: (h: Skilled): Worked => {
    const endurance = skillValue(h, 'endurance');
    return {
      formula: `50 + ${ENDURANCE}`,
      working: `50 + ${endurance}`,
      result: 50 + endurance,
    };
  },

  /** 80–98. */
  hunger: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `100 − ${STRENGTH} × 2`,
      working: `100 − ${strength} × 2`,
      result: 100 - strength * 2,
    };
  },

  /** 90–99. */
  thirst: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    return {
      formula: `100 − ${STRENGTH}`,
      working: `100 − ${strength}`,
      result: 100 - strength,
    };
  },

  /** 4–9. Fortitude 11 gives 3 + ⌈2.2⌉ = 6. */
  stress: (h: Skilled): Worked => {
    const fortitude = skillValue(h, 'fortitude');
    return {
      formula: `3 + ${FORTITUDE} ÷ 5, rounded up`,
      working: `3 + ⌈${fortitude} ÷ 5⌉`,
      result: 3 + Math.ceil(fortitude / 5),
    };
  },

  /** 4–9. */
  trauma: (h: Skilled): Worked => {
    const endurance = skillValue(h, 'endurance');
    return {
      formula: `3 + ${ENDURANCE} ÷ 5, rounded up`,
      working: `3 + ⌈${endurance} ÷ 5⌉`,
      result: 3 + Math.ceil(endurance / 5),
    };
  },

  /** Max carry weight, in kg. 11.2 kg at Strength 1 / Carry 1, 26 kg at 10 / 30. */
  encumbrance: (h: Skilled): Worked => {
    const strength = h.attributes.strength;
    const carry = skillValue(h, 'carry');
    return {
      formula: `10 + ${STRENGTH} + 0.2 × ${CARRY}`,
      working: `10 + ${strength} + 0.2 × ${carry}`,
      result: round2(10 + strength + 0.2 * carry),
      unit: 'kg',
    };
  },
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
 * A skill's value: its linked attribute plus the ranks trained in it,
 * kept within HUMAN_RULES.skills min–max (1–30).
 */
export function skillValue(human: Skilled, skill: SkillId): number {
  const { min, max } = HUMAN_RULES.skills;
  const value = human.attributes[SKILLS[skill].attribute] + human.trainedSkills[skill];
  return Math.min(max, Math.max(min, value));
}

/** Most ranks a skill can have trained: skill max − attribute max (30 − 10 = 20). */
export const MAX_TRAINED_RANKS = HUMAN_RULES.skills.max - HUMAN_RULES.attributes.max;

/** Total weight (kg) of everything in a survivor's inventory. */
export function carriedWeight(human: Pick<Human, 'inventory'>): number {
  return round2(
    human.inventory.reduce((sum, stack) => sum + ITEMS[stack.item].weight * stack.quantity, 0),
  );
}
