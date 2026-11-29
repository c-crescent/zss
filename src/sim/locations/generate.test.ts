import { HUMAN_RULES, ITEMS, LOCATION_RULES, LOCATION_TYPES, ZOMBIE_TIERS } from '@/content';
import { generateLocations, hasSignsOfSurvivors, itemCategories } from './generate';
import { LocationSchema } from './schema';

const SEEDS = Array.from({ length: 150 }, (_, i) => `LOC-${i}`);
const allLocations = () =>
  SEEDS.flatMap((seed) => generateLocations(seed, 1, LOCATION_RULES.count));

describe('generateLocations', () => {
  it('is the same for the same seed and day', () => {
    expect(generateLocations('ABCD-EFGH', 3, LOCATION_RULES.count)).toEqual(
      generateLocations('ABCD-EFGH', 3, LOCATION_RULES.count),
    );
  });

  it('differs between days and between seeds', () => {
    const names = (seed: string, week: number) =>
      generateLocations(seed, week, LOCATION_RULES.count).map((l) => l.name);
    expect(names('ABCD-EFGH', 1)).not.toEqual(names('ABCD-EFGH', 2));
    expect(names('ABCD-EFGH', 1)).not.toEqual(names('ABCD-EFGJ', 1));
  });

  it('creates the requested number of locations with unique ids and names', () => {
    for (const seed of SEEDS) {
      const week = generateLocations(seed, 2, LOCATION_RULES.count);
      expect(week).toHaveLength(LOCATION_RULES.count);
      expect(new Set(week.map((l) => l.id)).size).toBe(week.length);
      expect(new Set(week.map((l) => l.name)).size).toBe(week.length);
    }
  });

  it('rolls each slot independently, so fewer slots give the same first locations', () => {
    expect(generateLocations('ABCD-EFGH', 2, 7)).toEqual(
      generateLocations('ABCD-EFGH', 2, 10).slice(0, 7),
    );
  });

  it('produces valid locations that start unscouted', () => {
    for (const location of allLocations()) {
      expect(LocationSchema.safeParse(location).success).toBe(true);
      expect(location.scouted).toBe(false);
      expect(location.distance).toBeGreaterThanOrEqual(1);
      expect(location.distance).toBeLessThanOrEqual(5);
    }
  });

  it('only has items from categories its type can hold', () => {
    for (const location of allLocations()) {
      const allowed: readonly string[] = LOCATION_TYPES[location.type].categories;
      for (const stack of location.hidden.items) {
        expect(allowed).toContain(ITEMS[stack.item].category);
      }
      expect(location.hidden.items.length).toBeGreaterThan(0);
    }
  });

  it('lists public item categories that match the hidden items', () => {
    for (const location of allLocations()) {
      const fromItems = new Set(location.hidden.items.map((s) => ITEMS[s.item].category));
      expect(new Set(itemCategories(location))).toEqual(fromItems);
    }
  });

  it('only places other survivors where there are no or few zombies', () => {
    let npcs = 0;
    for (const location of allLocations()) {
      if (location.hidden.npc) {
        npcs++;
        expect(ZOMBIE_TIERS[location.hidden.zombies].allowsNpc).toBe(true);
        expect(hasSignsOfSurvivors(location)).toBe(true);
      }
    }
    expect(npcs).toBeGreaterThan(0); // they do actually appear
  });

  it('gives other survivors their own starting items, fresh for the week they appear', () => {
    const week = 10; // long after any starting food dated from turn 0 would have spoiled
    const weekStart = (week - 1) * 7 * 4;
    const npcs = SEEDS.flatMap((seed) =>
      generateLocations(seed, week, LOCATION_RULES.count),
    ).flatMap((l) => (l.hidden.npc ? [l.hidden.npc.human] : []));
    expect(npcs.length).toBeGreaterThan(0);
    const { min, max } = HUMAN_RULES.startingItems;
    for (const npc of npcs) {
      const count = npc.inventory.reduce((n, s) => n + s.quantity, 0);
      expect(count).toBeGreaterThanOrEqual(min);
      expect(count).toBeLessThanOrEqual(max);
      for (const stack of npc.inventory) {
        expect(ITEMS[stack.item].startingItem).toBe(true);
        if (stack.expiresAtTurn !== undefined) {
          expect(stack.expiresAtTurn).toBeGreaterThan(weekStart);
        }
      }
    }
  });

  it('rolls every zombie tier and every NPC attitude across many runs', () => {
    const tiers = new Set(allLocations().map((l) => l.hidden.zombies));
    expect(tiers.size).toBe(Object.keys(ZOMBIE_TIERS).length);
    const attitudes = new Set(allLocations().flatMap((l) => l.hidden.npc?.attitude ?? []));
    expect(attitudes.size).toBe(3);
  });
});
