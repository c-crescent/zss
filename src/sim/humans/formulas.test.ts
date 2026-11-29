import { ATTRIBUTE_IDS, SKILL_IDS } from '@/content';
import {
  CAPPED_STATS,
  encumbranceCapacity,
  explainMax,
  maxHealth,
  maxHunger,
  maxStamina,
  maxStress,
  maxThirst,
  maxTrauma,
  skillValue,
} from './formulas';
import type { Human } from './human';

/**
 * A human with every attribute at `attribute` and no trained skills, then
 * the given overrides. Skill value = attribute + trained ranks.
 */
function makeHuman(
  attribute: number,
  overrides: {
    attributes?: Partial<Human['attributes']>;
    trained?: Partial<Human['trainedSkills']>;
  } = {},
): Pick<Human, 'attributes' | 'trainedSkills'> {
  const attributes = Object.fromEntries(
    ATTRIBUTE_IDS.map((a) => [a, attribute]),
  ) as Human['attributes'];
  const trainedSkills = Object.fromEntries(SKILL_IDS.map((s) => [s, 0])) as Human['trainedSkills'];
  return {
    attributes: { ...attributes, ...overrides.attributes },
    trainedSkills: { ...trainedSkills, ...overrides.trained },
  };
}

describe('stat formulas', () => {
  it('max health = 50 + 5 × strength', () => {
    expect(maxHealth(makeHuman(1))).toBe(55);
    expect(maxHealth(makeHuman(6))).toBe(80);
    expect(maxHealth(makeHuman(10))).toBe(100);
  });

  it('max stamina = 50 + endurance', () => {
    // Strength 6 + 2 trained = endurance 8.
    const h = makeHuman(5, { attributes: { strength: 6 }, trained: { endurance: 2 } });
    expect(skillValue(h, 'endurance')).toBe(8);
    expect(maxStamina(h)).toBe(58);
  });

  it('max hunger = 100 − strength × 2', () => {
    expect(maxHunger(makeHuman(1))).toBe(98);
    expect(maxHunger(makeHuman(7))).toBe(86);
    expect(maxHunger(makeHuman(10))).toBe(80);
  });

  it('max thirst = 100 − strength', () => {
    expect(maxThirst(makeHuman(1))).toBe(99);
    expect(maxThirst(makeHuman(7))).toBe(93);
  });

  it('max carry weight = 10 + strength + 0.2 × carry (kg)', () => {
    // Strength 6 + 2 trained = Carry 8 → 10 + 6 + 1.6.
    const h = makeHuman(5, { attributes: { strength: 6 }, trained: { carry: 2 } });
    expect(encumbranceCapacity(h)).toBe(17.6);
    expect(encumbranceCapacity(makeHuman(1))).toBe(11.2); // Carry 1
    expect(encumbranceCapacity(makeHuman(10, { trained: { carry: 10 } }))).toBe(24); // Carry 20
  });

  it('max stress = 3 + fortitude ÷ 5, rounded up', () => {
    // Fortitude 11 → 3 + ceil(2.2) = 6 (the designer's example).
    const fortitude = (mental: number, trained: number) =>
      makeHuman(5, { attributes: { mental }, trained: { fortitude: trained } });
    expect(skillValue(fortitude(6, 5), 'fortitude')).toBe(11);
    expect(maxStress(fortitude(6, 5))).toBe(6);
    expect(maxStress(fortitude(5, 0))).toBe(4); // fortitude 5 → 3 + 1
    expect(maxStress(fortitude(6, 0))).toBe(5); // fortitude 6 → 3 + 2
    expect(maxStress(fortitude(10, 10))).toBe(7); // fortitude 20 → 3 + 4
  });

  it('max trauma = 3 + endurance ÷ 5, rounded up', () => {
    const endurance = (strength: number, trained: number) =>
      makeHuman(5, { attributes: { strength }, trained: { endurance: trained } });
    expect(maxTrauma(endurance(6, 5))).toBe(6); // endurance 11
    expect(maxTrauma(endurance(1, 0))).toBe(4); // endurance 1
    expect(maxTrauma(endurance(10, 10))).toBe(7); // endurance 20
  });
});

describe('formula explanations', () => {
  // The tooltip text must match the actual number. Evaluate the "working"
  // string (e.g. "3 + ⌈11 ÷ 5⌉") and compare it with the result.
  const evaluate = (working: string): number => {
    const js = working
      .replaceAll('×', '*')
      .replaceAll('÷', '/')
      .replaceAll('−', '-')
      .replaceAll('⌈', 'Math.ceil(')
      .replaceAll('⌉', ')');
    if (!/^[\d\s+\-*/().]+$/.test(js.replaceAll('Math.ceil', '')))
      throw new Error(`Unexpected working: ${working}`);
    return Math.round((new Function(`return ${js}`) as () => number)() * 100) / 100;
  };

  it.each([...CAPPED_STATS, 'encumbrance'] as const)('%s working matches its result', (stat) => {
    for (const attribute of [1, 5, 10]) {
      for (const trained of [0, 4, 10]) {
        const trainedAll = { endurance: trained, fortitude: trained, carry: trained };
        const worked = explainMax(makeHuman(attribute, { trained: trainedAll }), stat);
        expect(evaluate(worked.working)).toBe(worked.result);
      }
    }
  });
});
