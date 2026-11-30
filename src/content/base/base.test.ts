import { FINDABLE_ITEM_IDS, ITEMS, type ItemId } from '../items';
import { CONSTRUCTION_MATERIALS, FACILITIES, FACILITY_IDS, type FacilityId } from './facilities';
import { BASE_RULES } from './rules';
import {
  BASE_STARTING_SUPPLIES,
  STARTING_PACKAGE_IDS,
  STARTING_PACKAGE_RULES,
  STARTING_PACKAGES,
} from './starting';

describe('base content', () => {
  it('has the fourteen facilities', () => {
    expect(FACILITY_IDS).toHaveLength(14);
  });

  it.each(FACILITY_IDS)('%s costs some materials and takes some time', (id) => {
    const { cost, buildTurns } = FACILITIES[id];
    const amounts = Object.values(cost);
    expect(amounts.length).toBeGreaterThan(0);
    for (const n of amounts) expect(Number.isInteger(n) && n > 0).toBe(true);
    expect(Number.isInteger(buildTurns) && buildTurns > 0).toBe(true);
  });

  it('makes the Generator well above average to build, with no upgrades', () => {
    const units = (id: FacilityId) =>
      Object.values(FACILITIES[id].cost as Record<string, number>).reduce((a, b) => a + b, 0);
    const others = FACILITY_IDS.filter((id) => id !== 'generator');
    const average = (f: (id: FacilityId) => number) =>
      others.reduce((sum, id) => sum + f(id), 0) / others.length;
    expect(units('generator')).toBeGreaterThan(2 * average(units));
    expect(units('generator')).toBe(Math.max(...FACILITY_IDS.map(units)));
    expect(FACILITIES.generator.buildTurns).toBeGreaterThan(
      average((id) => FACILITIES[id].buildTurns),
    );
    expect('maxLevel' in FACILITIES.generator).toBe(false);
  });

  it('uses construction materials that are real resource items', () => {
    for (const m of CONSTRUCTION_MATERIALS) expect(ITEMS[m].category).toBe('material');
  });

  it('has sensible base rules', () => {
    expect(BASE_RULES.startingSurvivorSlots).toBe(10);
    expect(BASE_RULES.startingParkingSpaces).toBe(3);
    expect(BASE_RULES.facilitySlots).toBe(10);
  });

  it('starts with 60 materials, at least 10 of each, which always fits', () => {
    const { total, minEach } = BASE_STARTING_SUPPLIES.materials;
    expect(total).toBe(60);
    expect(minEach).toBe(10);
    expect(minEach * CONSTRUCTION_MATERIALS.length).toBeLessThanOrEqual(total);
  });

  it('starts every run able to build at least one facility', () => {
    const { minEach } = BASE_STARTING_SUPPLIES.materials;
    const affordable = FACILITY_IDS.filter((id) =>
      Object.values(FACILITIES[id].cost).every((n) => minEach >= (n ?? 0)),
    );
    expect(affordable.length).toBeGreaterThan(0);
  });

  it('offers 3 of the 10 starting packages', () => {
    expect(STARTING_PACKAGE_IDS).toHaveLength(10);
    expect(STARTING_PACKAGE_RULES.offered).toBe(3);
  });

  it.each(STARTING_PACKAGE_IDS)('the %s package has a title case name', (id) => {
    const words = STARTING_PACKAGES[id].name.split(' ').filter((w) => w !== 'of' && w !== 'the');
    for (const w of words) expect(w[0]).toBe(w[0]?.toUpperCase());
  });

  it.each(STARTING_PACKAGE_IDS)('the %s package gives something real', (id) => {
    const def: (typeof STARTING_PACKAGES)[typeof id] & {
      items?: Partial<Record<ItemId, number>>;
    } = STARTING_PACKAGES[id];
    for (const [item, n] of Object.entries(def.items ?? {})) {
      expect(ITEMS[item as ItemId]).toBeDefined();
      expect(Number.isInteger(n) && (n ?? 0) > 0).toBe(true);
    }
    for (const f of 'facilities' in def ? def.facilities : []) expect(FACILITIES[f]).toBeDefined();
    expect(Object.keys(def).length).toBeGreaterThan(2);
    // Random picks only come from findable items, so there must be enough of them.
    expect(FINDABLE_ITEM_IDS.length).toBeGreaterThan(0);
  });
});
