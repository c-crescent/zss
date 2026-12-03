import { GRIEF_RULES, RELATIONSHIP_TIERS } from './humans';
import { INFECTION_RULES, INFECTION_SITES } from './infection';

describe('INFECTION_RULES', () => {
  const r = INFECTION_RULES;

  it('keeps the bite chance clamps in order and positive', () => {
    expect(r.bite.minChance).toBeGreaterThan(0);
    expect(r.bite.minChance).toBeLessThan(r.bite.maxChance);
    expect(r.bite.maxChance).toBeLessThanOrEqual(100);
    expect(r.bite.damagePerPoint).toBeGreaterThan(0);
    expect(r.bite.enduranceDivisor).toBeGreaterThan(0);
  });

  it('has a weight for every site, all positive', () => {
    expect(Object.keys(r.siteWeights).sort()).toEqual([...INFECTION_SITES].sort());
    for (const w of Object.values(r.siteWeights)) expect(w).toBeGreaterThan(0);
    expect(Object.keys(r.amputation.price).sort()).toEqual([...INFECTION_SITES].sort());
  });

  it('has an incubation range that leaves each stage at least a turn', () => {
    const i = r.incubation;
    expect(i.min).toBeLessThanOrEqual(i.max);
    expect(i.minIncubation).toBeGreaterThanOrEqual(3);
    expect(i.bodyReduction).toBeGreaterThan(0);
    expect(i.bodyReduction).toBeLessThan(1);
  });

  it('keeps chances capped below certainty, and shares between 0 and 1', () => {
    expect(r.clean.max).toBeLessThan(100);
    expect(r.amputation.improvised.max).toBeLessThan(100);
    expect(r.amputation.botched.healthShare).toBeGreaterThan(0);
    expect(r.amputation.botched.healthShare).toBeLessThanOrEqual(1);
    for (const p of Object.values(r.amputation.price)) {
      expect(p.healthShare).toBeGreaterThan(0);
      expect(p.healthShare).toBeLessThan(1);
    }
  });

  it('lets one dose pause no more than the total cap, and the cap fit whole doses', () => {
    const a = r.antibiotics;
    expect(a.suppressTurns).toBeLessThanOrEqual(a.maxSuppressedTotal);
    expect(a.maxSuppressedTotal % a.suppressTurns).toBe(0);
  });

  it('weakens Feverish survivors without erasing them', () => {
    expect(r.stages.feverishFightMultiplier).toBeGreaterThan(0);
    expect(r.stages.feverishFightMultiplier).toBeLessThan(1);
    expect(r.stages.feverishRestMultiplier).toBeLessThan(1);
  });

  it('only names real relationship tiers in put-down and grief', () => {
    const names: string[] = RELATIONSHIP_TIERS.map((t) => t.name);
    for (const key of [...Object.keys(GRIEF_RULES.loss), ...Object.keys(r.putDown)]) {
      expect(names).toContain(key);
    }
  });
});
