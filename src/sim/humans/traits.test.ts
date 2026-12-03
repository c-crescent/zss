import { TRAIT_IDS, TRAIT_RULES, TRAITS, traitDef } from '@/content';
import { createRng } from '../rng';
import { newGame } from '../newGame';
import { generateSurvivors, recruitCandidates } from './generate';
import { maxHealth, maxStress, skillValue, encumbranceCapacity, explainMax } from './formulas';
import type { Human } from './human';
import { rollTraits, traitMod, traitSkill, withPercent, withTraitAttributes } from './traits';

const human = (traits: Human['traits']): Human => {
  const base = generateSurvivors('TRAIT-BASE')[0] as Human;
  return { ...base, traits };
};

describe('rollTraits', () => {
  it('gives the right number, never repeating or pairing excluded traits', () => {
    for (let seed = 1; seed <= 3000; seed++) {
      const traits = rollTraits(createRng(seed));
      expect(traits).toHaveLength(TRAIT_RULES.perSurvivor);
      expect(new Set(traits).size).toBe(traits.length);
      for (const a of traits)
        for (const b of traits) expect(traitDef(a).excludes ?? []).not.toContain(b);
    }
  });

  it('always gives something that helps and something that costs', () => {
    for (let seed = 1; seed <= 3000; seed++) {
      const kinds = rollTraits(createRng(seed)).map((id) => traitDef(id).kind);
      expect(kinds.some((k) => k === 'boon' || k === 'mixed')).toBe(true);
      expect(kinds.some((k) => k === 'flaw' || k === 'mixed')).toBe(true);
      expect(kinds[0]).not.toBe('flaw');
      expect(kinds[1]).not.toBe('boon');
    }
  });

  it('is repeatable for a seed, and can reach every trait', () => {
    expect(rollTraits(createRng(42))).toEqual(rollTraits(createRng(42)));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20000 && seen.size < TRAIT_IDS.length; seed++) {
      for (const t of rollTraits(createRng(seed))) seen.add(t);
    }
    expect([...seen].sort()).toEqual([...TRAIT_IDS].sort());
  });

  it('favours common traits over rare ones', () => {
    const counts: Record<string, number> = { common: 0, uncommon: 0, rare: 0 };
    for (let seed = 1; seed <= 5000; seed++) {
      for (const t of rollTraits(createRng(seed)))
        counts[traitDef(t).rarity] = (counts[traitDef(t).rarity] ?? 0) + 1;
    }
    const perTrait = (r: string) =>
      (counts[r] ?? 0) / TRAIT_IDS.filter((id) => TRAITS[id].rarity === r).length;
    expect(perTrait('common')).toBeGreaterThan(perTrait('uncommon'));
    expect(perTrait('uncommon')).toBeGreaterThan(perTrait('rare'));
  });
});

describe('survivors with traits', () => {
  it('every generated survivor has valid traits, the same every time', () => {
    const a = recruitCandidates('TRAITS-1').flat();
    const b = recruitCandidates('TRAITS-1').flat();
    expect(a.map((h) => h.traits)).toEqual(b.map((h) => h.traits));
    for (const h of a) expect(h.traits).toHaveLength(TRAIT_RULES.perSurvivor);
  });

  it('start with full stats under their maxima', () => {
    for (const seed of ['T-A', 'T-B', 'T-C', 'T-D']) {
      for (const h of newGame(seed).humans) {
        expect(h.stats.health).toBe(maxHealth(h));
        expect(h.stats.stress).toBeLessThanOrEqual(maxStress(h));
      }
    }
  });
});

describe('traitMod and friends', () => {
  it('sums a modifier over every trait, 0 for none', () => {
    expect(
      traitMod(human(['tough', 'frail' as never].slice(0, 1) as Human['traits']), 'maxHealth'),
    ).toBe(10);
    expect(traitMod(human(['camel', 'heartyAppetite']), 'thirstPerTurn')).toBe(-1);
    expect(traitMod(human(['camel', 'heartyAppetite']), 'xpPercent')).toBe(0);
    expect(traitMod(human(['camel', 'heartyAppetite']), 'hungerPerTurn')).toBe(1);
  });

  it('adds skill traits to skill values', () => {
    const base = human([]);
    const gifted = human(['charismatic', 'pushover']);
    expect(traitSkill(gifted, 'charm')).toBe(10);
    expect(skillValue(gifted, 'charm')).toBe(Math.min(100, skillValue(base, 'charm') + 10));
    expect(skillValue(gifted, 'barter')).toBe(Math.max(1, skillValue(base, 'barter') - 10));
  });

  it('adds max-stat traits and shows them in the working', () => {
    const tough = human(['tough', 'heartyAppetite']);
    expect(maxHealth(tough)).toBe(maxHealth(human([])) + 10);
    expect(explainMax(tough, 'health').working).toMatch(/\+ 10$/);
    expect(encumbranceCapacity(human(['packMule', 'heartyAppetite']))).toBe(
      encumbranceCapacity(human([])) + 4,
    );
  });

  it('changes starting attributes by trait, within limits', () => {
    const a = { strength: 5, speed: 5, intelligence: 5, perception: 5, mental: 5, luck: 19 };
    expect(withTraitAttributes(a, ['lucky']).luck).toBe(20);
    expect(withTraitAttributes(a, ['packRat']).speed).toBe(3);
    expect(withTraitAttributes({ ...a, intelligence: 1 }, ['scatterbrained']).intelligence).toBe(1);
  });

  it('rounds percentages to whole numbers', () => {
    expect(withPercent(10, 15)).toBe(12);
    expect(withPercent(10, -50)).toBe(5);
    expect(withPercent(7, 0)).toBe(7);
  });
});
