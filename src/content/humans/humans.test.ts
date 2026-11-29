import { ATTRIBUTE_IDS, type AttributeId } from './attributes';
import { GENDERS } from './genders';
import { FIRST_NAMES, LAST_NAMES } from './names';
import { OCCUPATIONS } from './occupations';
import { RELATIONSHIP_RULES, RELATIONSHIP_TIERS } from './relationships';
import { HUMAN_RULES } from './rules';
import { SKILLS } from './skills';

// TypeScript already checks that ids line up (e.g. a skill's attribute exists).
// These tests catch the mistakes it can't: impossible numbers and empty lists.

describe('human content', () => {
  it('has ranges where min <= max', () => {
    const { age, attributes, skills } = HUMAN_RULES;
    for (const r of [age, attributes, skills, RELATIONSHIP_RULES])
      expect(r.min).toBeLessThanOrEqual(r.max);
  });

  it('can fit the starting attribute points under the rolled maximum', () => {
    const { min, max, startingPoints, startingMax } = HUMAN_RULES.attributes;
    expect(startingMax).toBeLessThanOrEqual(max);
    expect(startingPoints).toBeLessThanOrEqual((startingMax - min) * ATTRIBUTE_IDS.length);
  });

  it('can fit the starting skill ranks under the maximum', () => {
    const maxRanks = HUMAN_RULES.skills.max - HUMAN_RULES.attributes.max;
    expect(maxRanks).toBeGreaterThanOrEqual(0);
    const { startingSpread } = HUMAN_RULES.skills;
    expect(startingSpread.length).toBeLessThanOrEqual(Object.keys(SKILLS).length);
    for (const amount of startingSpread) {
      expect(amount).toBeGreaterThan(0);
      expect(amount).toBeLessThanOrEqual(maxRanks);
    }
  });

  it('starts everyone with 15 skill points (a 4-3-2-1 spread, repeated)', () => {
    expect(HUMAN_RULES.skills.startingSpread.reduce((a, b) => a + b, 0)).toBe(15);
  });

  it('never lets an untrained skill fall below the skill minimum', () => {
    // An untrained skill's value is just its attribute.
    expect(HUMAN_RULES.attributes.min).toBeGreaterThanOrEqual(HUMAN_RULES.skills.min);
  });

  it('has 5 skills per attribute, and none for Luck', () => {
    // Design rule from skills.ts.
    const expected: Record<AttributeId, number> = {
      strength: 5,
      speed: 5,
      intelligence: 5,
      perception: 5,
      mental: 5,
      luck: 0,
    };
    const counts = Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 0])) as Record<
      AttributeId,
      number
    >;
    for (const skill of Object.values(SKILLS)) counts[skill.attribute] += 1;
    expect(counts).toEqual(expected);
  });

  it.each(Object.entries(OCCUPATIONS))(
    'occupation %s changes attributes by exactly +3 in total',
    (_, occupation) => {
      const changes = Object.values(occupation.attributes) as number[];
      for (const n of changes) {
        expect(Number.isInteger(n) && n !== 0).toBe(true);
      }
      expect(changes.reduce((a, b) => a + b, 0)).toBe(HUMAN_RULES.occupationAttributeTotal);
    },
  );

  it.each(Object.entries(OCCUPATIONS))(
    'occupation %s can always be applied within attribute limits',
    (_, occupation) => {
      const { min, max, startingPoints } = HUMAN_RULES.attributes;
      const changes = Object.values(occupation.attributes) as number[];
      // Negative changes are paid for out of the starting points.
      const penalties = changes.filter((n) => n < 0).reduce((a, b) => a - b, 0);
      expect(penalties).toBeLessThanOrEqual(startingPoints);
      for (const n of changes) expect(Math.abs(n)).toBeLessThanOrEqual(max - min);
    },
  );

  it('has enough unique names for a starting group', () => {
    for (const pool of Object.values(FIRST_NAMES)) expect(pool.length).toBeGreaterThan(0);
    expect(new Set(LAST_NAMES).size).toBe(LAST_NAMES.length);
    const { rounds, choicesPerRound } = HUMAN_RULES.recruitment;
    expect(LAST_NAMES.length).toBeGreaterThanOrEqual(rounds * choicesPerRound);
  });

  it('has at least one occupation and one gender with weight', () => {
    expect(Object.keys(OCCUPATIONS).length).toBeGreaterThan(0);
    expect(Object.values(GENDERS).some((g) => g.weight > 0)).toBe(true);
  });
});

describe('relationship tiers', () => {
  it('gives no teamwork for Distant, and never less for a closer tier', () => {
    expect(RELATIONSHIP_TIERS[0]?.teamwork).toBe(0);
    RELATIONSHIP_TIERS.forEach((tier, i) => {
      const prev = RELATIONSHIP_TIERS[i - 1];
      if (prev) expect(tier.teamwork).toBeGreaterThanOrEqual(prev.teamwork);
    });
  });

  it('has a starting range inside the overall range', () => {
    const { min, max, starting } = RELATIONSHIP_RULES;
    expect(starting.min).toBeGreaterThanOrEqual(min);
    expect(starting.max).toBeLessThanOrEqual(max);
    expect(starting.min).toBeLessThanOrEqual(starting.max);
  });

  it('cover every point from min to max, in order, with no gaps or overlaps', () => {
    let next: number = RELATIONSHIP_RULES.min;
    for (const tier of RELATIONSHIP_TIERS) {
      expect(tier.min).toBe(next);
      expect(tier.max).toBeGreaterThanOrEqual(tier.min);
      next = tier.max + 1;
    }
    expect(next - 1).toBe(RELATIONSHIP_RULES.max);
  });
});
