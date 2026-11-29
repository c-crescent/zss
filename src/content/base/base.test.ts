import { ITEMS } from '../items';
import { CONSTRUCTION_MATERIALS, FACILITIES, FACILITY_IDS } from './facilities';
import { BASE_RULES } from './rules';

describe('base content', () => {
  it('has the twelve facilities', () => {
    expect(FACILITY_IDS).toHaveLength(12);
  });

  it.each(FACILITY_IDS)('%s costs some materials and takes some time', (id) => {
    const { cost, buildTurns } = FACILITIES[id];
    const amounts = Object.values(cost);
    expect(amounts.length).toBeGreaterThan(0);
    for (const n of amounts) expect(Number.isInteger(n) && n > 0).toBe(true);
    expect(Number.isInteger(buildTurns) && buildTurns > 0).toBe(true);
  });

  it('uses construction materials that are real resource items', () => {
    for (const m of CONSTRUCTION_MATERIALS) expect(ITEMS[m].category).toBe('resource');
  });

  it('has sensible base rules', () => {
    expect(BASE_RULES.startingSurvivorSlots).toBe(10);
    expect(BASE_RULES.startingFortification).toBe(0);
    expect(BASE_RULES.facilitySlots).toBe(10);
    for (const r of Object.values(BASE_RULES.startingMaterials)) {
      expect(r.min).toBeGreaterThanOrEqual(0);
      expect(r.min).toBeLessThanOrEqual(r.max);
    }
  });

  it('starts every run able to build at least one facility', () => {
    const min = BASE_RULES.startingMaterials;
    const affordable = FACILITY_IDS.filter((id) =>
      Object.entries(FACILITIES[id].cost).every(
        ([m, n]) => min[m as keyof typeof min].min >= (n ?? 0),
      ),
    );
    expect(affordable.length).toBeGreaterThan(0);
  });
});
