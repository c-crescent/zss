import {
  ATTRIBUTE_IDS,
  HUMAN_RULES,
  ITEMS,
  itemDef,
  WEAPON_TYPE_IDS,
  WEAPON_TYPES,
  OCCUPATIONS,
  RELATIONSHIP_RULES,
  SKILL_IDS,
} from '@/content';
import { newGame } from '../newGame';
import { createRng } from '../rng';
import {
  carriedWeight,
  encumbranceCapacity,
  maxHealth,
  maxHunger,
  maxStamina,
  maxThirst,
  randomSurvivorLevels,
  skillValue,
} from './formulas';
import {
  fullName,
  generateHuman,
  generateSurvivors,
  recruitCandidates,
  rollAttributes,
  startingGroup,
} from './generate';
import { totalItems } from './inventory';
import { traitMod } from './traits';
import { HumanSchema } from './schema';

const SEEDS = Array.from({ length: 200 }, (_, i) => `TEST-${i}`);

// Generating survivors for every seed is the slow part of this file, so each
// seed's are made once and shared by the tests that only read them (the
// determinism tests below call the generators directly).
const survivorCache = new Map<string, ReturnType<typeof generateSurvivors>>();
const survivorsOf = (seed: string) => {
  let group = survivorCache.get(seed);
  if (!group) survivorCache.set(seed, (group = generateSurvivors(seed)));
  return group;
};
const candidateCache = new Map<string, ReturnType<typeof recruitCandidates>[number]>();
const candidatesOf = (seed: string) => {
  let all = candidateCache.get(seed);
  if (!all) candidateCache.set(seed, (all = recruitCandidates(seed).flat()));
  return all;
};

describe('generateSurvivors', () => {
  it('produces the same survivors for the same seed', () => {
    expect(generateSurvivors('ABCD-EFGH')).toEqual(generateSurvivors('ABCD-EFGH'));
  });

  it('produces different survivors for different seeds', () => {
    const names = (seed: string) => generateSurvivors(seed).map(fullName);
    expect(names('ABCD-EFGH')).not.toEqual(names('ABCD-EFGJ'));
  });

  it('creates the configured number of survivors with unique ids and names', () => {
    for (const seed of SEEDS) {
      const group = generateSurvivors(seed);
      expect(group).toHaveLength(HUMAN_RULES.recruitment.rounds);
      expect(new Set(group.map((h) => h.id)).size).toBe(group.length);
      expect(new Set(group.map(fullName)).size).toBe(group.length);
    }
  });

  it('keeps every value within the limits in HUMAN_RULES', () => {
    for (const seed of SEEDS) {
      for (const human of survivorsOf(seed)) {
        // The save schema encodes all the limits, so it doubles as a checker.
        expect(HumanSchema.safeParse(human).success).toBe(true);
        expect(human.info.age).toBeLessThanOrEqual(HUMAN_RULES.age.max);
      }
    }
  });

  it('spends exactly the starting skill boosts', () => {
    const { skills: s } = HUMAN_RULES;
    const sum = (r: Record<string, number>) => Object.values(r).reduce((x, y) => x + y, 0);
    for (const human of generateSurvivors('ABCD-EFGH')) {
      expect(sum(human.trainedSkills)).toBe(s.startingSpread.reduce((x, y) => x + y, 0));
    }
  });

  it('gives each amount in the starting spread to a different skill', () => {
    const spread = [...HUMAN_RULES.skills.startingSpread].sort((x, y) => y - x);
    for (const seed of ['ABCD-EFGH', 'SPREAD-1', 'SPREAD-2']) {
      for (const human of candidatesOf(seed)) {
        const trained = Object.values(human.trainedSkills)
          .filter((v) => v > 0)
          .sort((x, y) => y - x);
        expect(trained).toEqual(spread);
      }
    }
  });

  it('starts everyone healthy, rested, fed and unstressed at level 1', () => {
    for (const human of generateSurvivors('ABCD-EFGH')) {
      expect(human.stats).toMatchObject({
        health: maxHealth(human),
        level: 1,
        experience: 0,
        stamina: maxStamina(human),
        hunger: maxHunger(human),
        thirst: maxThirst(human),
        stress: 0,
        trauma: 0,
      });
    }
  });

  it('rolls starting relationships between 0 and 29', () => {
    const seen = new Set<number>();
    for (const seed of SEEDS) {
      const group = survivorsOf(seed);
      for (const human of group) {
        for (const [id, points] of Object.entries(human.info.relationships)) {
          // Well Liked and Bad Reputation move what others feel towards them.
          const target = group.find((h) => h.id === id);
          if (target && traitMod(target, 'startingBond') !== 0) continue;
          expect(Number.isInteger(points)).toBe(true);
          expect(points).toBeGreaterThanOrEqual(RELATIONSHIP_RULES.starting.min);
          expect(points).toBeLessThanOrEqual(RELATIONSHIP_RULES.starting.max);
          seen.add(points);
        }
      }
    }
    // Across many runs, every value in the range should come up.
    expect(seen.size).toBe(RELATIONSHIP_RULES.starting.max - RELATIONSHIP_RULES.starting.min + 1);
  });

  it('rolls each direction separately (A → B can differ from B → A)', () => {
    const differs = SEEDS.some((seed) => {
      const [a, b] = generateSurvivors(seed);
      return a && b && a.info.relationships[b.id] !== b.info.relationships[a.id];
    });
    expect(differs).toBe(true);
  });

  it('gives everyone a relationship with every other survivor, but not themselves', () => {
    const group = generateSurvivors('ABCD-EFGH');
    for (const human of group) {
      const others = group.filter((h) => h.id !== human.id).map((h) => h.id);
      expect(Object.keys(human.info.relationships).sort()).toEqual(others.sort());
    }
  });
});

describe('skillValue', () => {
  const human = generateSurvivors('ABCD-EFGH')[0];

  it('adds one point per point of the linked attribute', () => {
    if (!human) throw new Error('no survivor');
    const trained = { ...human.trainedSkills, unarmed: 2 };
    const at = (strength: number) =>
      skillValue(
        { attributes: { ...human.attributes, strength }, trainedSkills: trained, traits: [] },
        'unarmed',
      );
    expect(at(6)).toBe(8);
    expect(at(7)).toBe(9);
  });

  it('stays within the skill limits for every generated survivor', () => {
    for (const seed of SEEDS) {
      for (const h of survivorsOf(seed)) {
        for (const id of SKILL_IDS) {
          expect(skillValue(h, id)).toBeGreaterThanOrEqual(HUMAN_RULES.skills.min);
          expect(skillValue(h, id)).toBeLessThanOrEqual(HUMAN_RULES.skills.max);
        }
      }
    }
  });
});

describe('inventory and encumbrance', () => {
  it('gives each survivor a kit: one weapon (equipped), one medicine and one food', () => {
    for (const seed of SEEDS) {
      for (const h of candidatesOf(seed)) {
        expect(totalItems(h.inventory)).toBe(3);
        const categories = h.inventory.map((s) => ITEMS[s.item].category).sort();
        expect(categories).toEqual(['food', 'medicine', 'weapon']);
        expect(h.inventory.find((s) => s.equipped)?.item).toBe(
          h.inventory.find((s) => ITEMS[s.item].category === 'weapon')?.item,
        );
        expect(carriedWeight(h)).toBeLessThanOrEqual(encumbranceCapacity(h));
      }
    }
  });

  it('matches the weapon to their best weapon skill (not Unarmed)', () => {
    for (const seed of SEEDS) {
      for (const h of candidatesOf(seed)) {
        const weapon = h.inventory.map((s) => itemDef(s.item)).find((d) => d.category === 'weapon');
        if (weapon?.category !== 'weapon') throw new Error('no weapon');
        const best = Math.max(...WEAPON_TYPE_IDS.map((t) => skillValue(h, WEAPON_TYPES[t].skill)));
        expect(skillValue(h, WEAPON_TYPES[weapon.weaponType].skill)).toBe(best);
      }
    }
  });

  it('gives kit weapons of every tier, Tier 1–4 at about 4 : 3 : 2 : 1, Tier 5 rarely', () => {
    const byTier = [0, 0, 0, 0, 0];
    for (const seed of SEEDS) {
      for (const h of candidatesOf(seed)) {
        for (const s of h.inventory) {
          const d = itemDef(s.item);
          if (d.category === 'weapon') byTier[d.tier - 1] = (byTier[d.tier - 1] ?? 0) + 1;
        }
      }
    }
    const all = byTier.reduce((a, b) => a + b, 0);
    expect(byTier.map((n) => Math.round((10 * n) / all))).toEqual([4, 3, 2, 1, 0]);
  });

  it('adds up item weight × quantity', () => {
    expect(carriedWeight({ inventory: [] })).toBe(0);
    expect(
      carriedWeight({
        inventory: [
          { item: 'bandages', quantity: 2 },
          { item: 'painkillers', quantity: 1 },
        ],
      }),
    ).toBe(0.3);
    expect(
      carriedWeight({
        inventory: [
          { item: 'crowbar', quantity: 1 },
          { item: 'waterBottle', quantity: 3 },
        ],
      }),
    ).toBe(5.5);
  });

  it('bases capacity on Strength', () => {
    const h = generateSurvivors('ABCD-EFGH')[0];
    if (!h) throw new Error('no survivor');
    const stronger = { ...h, attributes: { ...h.attributes, strength: h.attributes.strength + 1 } };
    expect(encumbranceCapacity(stronger)).toBeGreaterThan(encumbranceCapacity(h));
  });

  it('starts every survivor within their capacity', () => {
    for (const seed of SEEDS) {
      for (const h of survivorsOf(seed)) {
        expect(carriedWeight(h)).toBeLessThanOrEqual(encumbranceCapacity(h));
      }
    }
  });
});

describe('rollAttributes (occupation changes)', () => {
  const { min, max } = HUMAN_RULES.attributes;

  it.each(Object.entries(OCCUPATIONS))('applies %s within limits, every time', (_, occupation) => {
    for (let i = 0; i < 300; i++) {
      const attrs = rollAttributes(createRng(i), occupation.attributes);
      for (const a of ATTRIBUTE_IDS) {
        expect(attrs[a]).toBeGreaterThanOrEqual(min);
        expect(attrs[a]).toBeLessThanOrEqual(max);
      }
    }
  });

  it('shares out 15, 12, 10, 8 and 5 between the attributes other than Luck', () => {
    const spread = [...HUMAN_RULES.attributes.startingSpread].sort((x, y) => y - x);
    const lucks = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const attrs = rollAttributes(createRng(i), {});
      const others = ATTRIBUTE_IDS.filter((a) => a !== 'luck').map((a) => attrs[a]);
      expect(others.sort((x, y) => y - x)).toEqual(spread);
      expect(attrs.luck).toBeGreaterThanOrEqual(1);
      expect(attrs.luck).toBeLessThanOrEqual(20);
      lucks.add(attrs.luck);
    }
    expect(lucks.size).toBeGreaterThan(15); // Luck really is anywhere from 1 to 20
  });

  it('lets an occupation take an attribute above 8', () => {
    let above = 0;
    for (let i = 0; i < 300; i++) {
      if (rollAttributes(createRng(i), { intelligence: 3 }).intelligence > 8) above++;
    }
    expect(above).toBeGreaterThan(0);
  });

  it('makes the changed attribute higher on average', () => {
    const average = (changes: Parameters<typeof rollAttributes>[1]) => {
      let total = 0;
      for (let i = 0; i < 1000; i++) total += rollAttributes(createRng(i), changes).intelligence;
      return total / 1000;
    };
    expect(average({ intelligence: 3 })).toBeGreaterThan(average({}) + 2);
  });

  it('handles a −1 without dropping below the minimum', () => {
    for (let i = 0; i < 500; i++) {
      expect(
        rollAttributes(createRng(i), OCCUPATIONS.soldier.attributes).luck,
      ).toBeGreaterThanOrEqual(min);
    }
  });
});

describe('HumanSchema', () => {
  it('rejects a statistic above its formula maximum', () => {
    const h = generateSurvivors('ABCD-EFGH')[0];
    if (!h) throw new Error('no survivor');
    expect(HumanSchema.safeParse(h).success).toBe(true);
    const tooStressed = { ...h, stats: { ...h.stats, stress: 99 } };
    expect(HumanSchema.safeParse(tooStressed).success).toBe(false);
  });
});

describe('recruitment', () => {
  const { rounds, choicesPerRound } = HUMAN_RULES.recruitment;

  it('offers 3 rounds of 3 candidates, the same for the same seed', () => {
    const offered = recruitCandidates('RECRUIT');
    expect(offered).toHaveLength(rounds);
    for (const round of offered) expect(round).toHaveLength(choicesPerRound);
    expect(recruitCandidates('RECRUIT')).toEqual(offered);
    expect(recruitCandidates('RECRUIT-2')).not.toEqual(offered);
  });

  it('gives every candidate a different name', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const names = recruitCandidates(seed).flat().map(fullName);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('rolls candidates without relationships; they come once the group is chosen', () => {
    for (const c of recruitCandidates('RECRUIT').flat()) {
      expect(c.info.relationships).toEqual({});
    }
  });

  it('builds the starting group from the picks: ids h1–h3 in pick order, relationships rolled', () => {
    const offered = recruitCandidates('RECRUIT');
    const picks = offered.map((round) => round[2]).filter((h) => h !== undefined);
    const group = startingGroup('RECRUIT', picks);
    expect(group.map((h) => h.id)).toEqual(['h1', 'h2', 'h3']);
    expect(group.map(fullName)).toEqual(picks.map(fullName));
    for (const h of group) {
      expect(Object.keys(h.info.relationships).sort()).toEqual(
        group
          .filter((o) => o.id !== h.id)
          .map((o) => o.id)
          .sort(),
      );
      for (const points of Object.values(h.info.relationships)) {
        expect(points).toBeGreaterThanOrEqual(RELATIONSHIP_RULES.starting.min);
        expect(points).toBeLessThanOrEqual(RELATIONSHIP_RULES.starting.max);
      }
    }
    // The candidates themselves are left untouched.
    expect(picks[0]?.id).toBe('r1c3');
  });

  it('starts the same run from the same seed and picks', () => {
    const picks = recruitCandidates('RECRUIT')
      .map((round) => round[1])
      .filter((h) => h !== undefined);
    expect(newGame('RECRUIT', picks)).toEqual(newGame('RECRUIT', picks));
    expect(newGame('RECRUIT', picks).humans.map(fullName)).toEqual(picks.map(fullName));
  });
});

describe('random survivors by week', () => {
  it('has level ranges that grow the top, then the bottom: 1–2, 1–3, 2–3, 2–4, 3–4', () => {
    const ranges = [1, 2, 3, 4, 5, 6].map((w) => randomSurvivorLevels(w));
    expect(ranges).toEqual([
      { min: 1, max: 2 },
      { min: 1, max: 3 },
      { min: 2, max: 3 },
      { min: 2, max: 4 },
      { min: 3, max: 4 },
      { min: 3, max: 5 },
    ]);
  });

  it('rolls a level in the week’s range, with its skill points already spent', () => {
    for (const week of [1, 2, 3, 6]) {
      const range = randomSurvivorLevels(week);
      const levels = new Set<number>();
      for (let seed = 1; seed <= 80; seed++) {
        const h = generateHuman('npc', createRng(seed), new Set(), 0, week);
        const base = generateHuman('npc', createRng(seed));
        levels.add(h.stats.level);
        expect(h.stats.level).toBeGreaterThanOrEqual(range.min);
        expect(h.stats.level).toBeLessThanOrEqual(range.max);
        expect(h.stats.skillPoints).toBe(0);
        expect(h.stats.experience).toBe(0);
        const sum = (x: typeof h) => SKILL_IDS.reduce((n, id) => n + x.trainedSkills[id], 0);
        const earned = (h.stats.level - 1) * (15 + traitMod(h, 'skillPoints'));
        // Points go into skills with room; a few are lost only if every skill is full.
        expect(sum(h) - sum(base)).toBe(earned);
        expect(HumanSchema.safeParse(h).success).toBe(true);
      }
      // Both ends of the range turn up.
      expect(levels.has(range.min)).toBe(true);
      expect(levels.has(range.max)).toBe(true);
    }
  });

  it('leaves the starting group at level 1 and is repeatable', () => {
    expect(generateHuman('x', createRng(7)).stats.level).toBe(1);
    expect(generateHuman('x', createRng(7), new Set(), 0, 4)).toEqual(
      generateHuman('x', createRng(7), new Set(), 0, 4),
    );
  });
});
