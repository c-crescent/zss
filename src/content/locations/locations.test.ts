import { LOCATION_TYPES } from './locationTypes';
import { NPC_ATTITUDES } from './npcs';
import { PLACE_NAMES } from './placeNames';
import { LOCATION_RULES } from './rules';
import { ZOMBIE_TIER_IDS, ZOMBIE_TIERS } from './zombies';

describe('location content', () => {
  it('has ranges where min <= max', () => {
    const { distance, categories } = LOCATION_RULES;
    expect(LOCATION_RULES.count).toBeGreaterThan(0);
    for (const r of [distance, categories]) {
      expect(r.min).toBeLessThanOrEqual(r.max);
    }
    expect(LOCATION_RULES.distance.min).toBeGreaterThanOrEqual(1);
  });

  it('has enough place names for unique location names', () => {
    expect(new Set(PLACE_NAMES).size).toBe(PLACE_NAMES.length);
    // Names are "<place> <type>"; there must be far more combinations than locations.
    const combinations = PLACE_NAMES.length * Object.keys(LOCATION_TYPES).length;
    expect(combinations).toBeGreaterThanOrEqual(LOCATION_RULES.count * 5);
  });

  it('gives every location type some categories, each with a weight above 0', () => {
    for (const [id, t] of Object.entries(LOCATION_TYPES)) {
      const weights = Object.values(t.categories);
      expect(weights.length, id).toBeGreaterThan(0);
      for (const w of weights) expect(w, id).toBeGreaterThan(0);
    }
  });

  it('has positive weights for zombie tiers and attitudes', () => {
    expect(Object.values(ZOMBIE_TIERS).some((z) => z.weight > 0)).toBe(true);
    expect(Object.values(ZOMBIE_TIERS).some((z) => z.allowsNpc)).toBe(true);
    expect(Object.values(NPC_ATTITUDES).every((a) => a.weight > 0)).toBe(true);
  });

  it('has a valid NPC chance', () => {
    expect(LOCATION_RULES.npcChance).toBeGreaterThanOrEqual(0);
    expect(LOCATION_RULES.npcChance).toBeLessThanOrEqual(1);
  });
});

describe('zombie tiers: minimum alert chance', () => {
  it('is 0 for none, and rises with every tier', () => {
    const mins = ZOMBIE_TIER_IDS.map((id) => ZOMBIE_TIERS[id].minAlertChance);
    expect(mins[0]).toBe(0);
    for (let i = 1; i < mins.length; i++) expect(mins[i]).toBeGreaterThan(mins[i - 1] as number);
  });
});
