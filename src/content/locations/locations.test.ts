import { ITEM_CATEGORY_IDS, ITEMS } from '../items';
import { LOCATION_TYPES } from './locationTypes';
import { NPC_ATTITUDES } from './npcs';
import { PLACE_NAMES } from './placeNames';
import { LOCATION_RULES } from './rules';
import { ZOMBIE_TIERS } from './zombies';

describe('location content', () => {
  it('has ranges where min <= max', () => {
    const { distance, categories, itemStacks, itemQuantity } = LOCATION_RULES;
    expect(LOCATION_RULES.count).toBeGreaterThan(0);
    for (const r of [distance, categories, itemStacks, itemQuantity]) {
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

  it.each(Object.entries(LOCATION_TYPES))('%s only lists categories that have items', (_, t) => {
    const weights = Object.entries(t.categories);
    expect(weights.length).toBeGreaterThan(0);
    for (const [c, w] of weights) {
      expect(w).toBeGreaterThan(0);
      expect(Object.values(ITEMS).some((i) => i.category === c)).toBe(true);
    }
  });

  it('has at least one item in every category', () => {
    for (const c of ITEM_CATEGORY_IDS) {
      expect(Object.values(ITEMS).some((i) => i.category === c)).toBe(true);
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
